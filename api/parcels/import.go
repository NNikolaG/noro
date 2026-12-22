package parcels

import (
	"archive/zip"
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"encoding/xml"
	"errors"
	"io"
	"strconv"
	"strings"
	"unicode/utf8"

	"go.laravel.com/db"

	"app/platform/geo"
)

// Pravila za datoteku iz ugovora (previewParcelImport).
const (
	MaxImportFileKB = 5 * 1024
	MaxImported     = 200
	maxNameLength   = 100
	// KMZ i shapefile su zip: ograničenje raspakovanog sadržaja čuva server od zip bombe.
	maxUnzippedBytes = 50 << 20
)

// Poruke za polje file; klijent ih prikazuje ispod izbora datoteke.
const (
	msgUnknownFormat = "Datoteka nije KML, KMZ, GeoJSON ni zipovan shapefile."
	msgBroken        = "Datoteka je oštećena ili nije ispravan KML, KMZ, GeoJSON ili shapefile."
	msgUnknownCRS    = "Ne prepoznajemo koordinatni sistem iz .prj datoteke. Izvezi shapefile u WGS84 (EPSG:4326)."
	msgNotWGS84      = "Koordinate u datoteci nisu geografska dužina i širina (WGS84). Izvezi je ponovo u WGS84 (EPSG:4326)."
	msgNothing       = "U datoteci nema nijedne granice parcele (poligona)."
)

var msgTooMany = "Datoteka ima više od " + strconv.Itoa(MaxImported) + " granica. Podeli je na manje datoteke."

// Imported je granica pročitana iz datoteke (ugovor: ImportedParcel). Ne čuva se.
type Imported struct {
	Name     *string          `json:"name"`
	Geometry geo.MultiPolygon `json:"geometry"`
	AreaHa   float64          `json:"area_ha"`
	Problem  *string          `json:"problem"`
}

// ImportPreview je odgovor previewParcelImport.
type ImportPreview struct {
	Data         []Imported `json:"data"`
	SkippedCount int        `json:"skipped_count"`
}

type found struct {
	name     string
	polygons []geo.Polygon
	crs      string // .prj iz shapefile-a; prazno je WGS84
}

// ReadImport čita KML, KMZ, GeoJSON ili zipovan shapefile i vraća granice onakve kakve bi baza sačuvala, sa
// površinom i porukom kad granica ne može da se sačuva. Format se prepoznaje po sadržaju.
func ReadImport(ctx context.Context, f io.ReaderAt, size int64) (*ImportPreview, error) {
	items, skipped, err := parseFile(f, size)
	if err != nil {
		return nil, err
	}
	if len(items) == 0 {
		return nil, fieldError("file", msgNothing)
	}
	if len(items) > MaxImported {
		return nil, fieldError("file", msgTooMany)
	}

	area, err := CoverageOf(ctx)
	if err != nil {
		return nil, err
	}
	out := &ImportPreview{Data: make([]Imported, 0, len(items)), SkippedCount: skipped}
	checked := map[string]bool{}
	for _, it := range items {
		g := geo.MultiPolygon(it.polygons)
		if it.crs != "" {
			if g, err = toWGS84(ctx, g, it.crs, checked[it.crs]); err != nil {
				return nil, err
			}
			checked[it.crs] = true
		}
		if !inLonLatRange(g) {
			return nil, fieldError("file", msgNotWGS84)
		}
		imp, err := preview(ctx, it.name, g, area)
		if err != nil {
			return nil, err
		}
		out.Data = append(out.Data, imp)
	}

	return out, nil
}

// toWGS84 preračunava granicu iz koordinatnog sistema shapefile-a (.prj, i ESRI WKT) u
// WGS84; to radi PROJ u bazi. Greška pri prvom preračunavanju za neki .prj znači da ga PROJ
// ne razume.
func toWGS84(ctx context.Context, g geo.MultiPolygon, crs string, checked bool) (geo.MultiPolygon, error) {
	out, err := db.SelectOne[geo.MultiPolygon](ctx,
		"select st_asgeojson(st_transform(st_geomfromtext(?, 0), ?, 4326))", g.WKT(), crs)
	if err != nil && !checked {
		return nil, fieldError("file", msgUnknownCRS)
	}

	return out, err
}

// preview proverava granicu istim pravilima kao createParcel i čisti je istom funkcijom kao
// okidač tabele, pa klijent vidi granicu i površinu kakve će dobiti posle čuvanja. Površina
// se meri i za granicu sa problemom.
func preview(ctx context.Context, name string, g geo.MultiPolygon, area Coverage) (Imported, error) {
	imp := Imported{Geometry: g}
	if name != "" {
		imp.Name = &name
	}
	type cleaned struct {
		Geometry *geo.MultiPolygon
		AreaHa   float64
	}
	c, err := db.SelectOne[cleaned](ctx, `
		select case when st_isempty(g) then null else st_asgeojson(g) end as geometry,
		       round((st_area(g::geography) / 10000)::numeric, 2)::float8 as area_ha
		from (select parcels_clean_geometry(?::geometry) as g) as c`, g)
	if err != nil {
		return imp, err
	}
	msg := boundaryProblem(g, area)
	if c.Geometry == nil {
		if msg == "" {
			msg = "Granica nema površinu."
		}
	} else {
		imp.Geometry, imp.AreaHa = *c.Geometry, c.AreaHa
	}
	if msg == "" {
		msg = areaProblem(c.AreaHa)
	}
	if msg != "" {
		imp.Problem = &msg
	}

	return imp, nil
}

func parseFile(f io.ReaderAt, size int64) ([]found, int, error) {
	head := make([]byte, 512)
	n, err := f.ReadAt(head, 0)
	if err != nil && !errors.Is(err, io.EOF) {
		return nil, 0, err
	}
	head = head[:n]

	if bytes.HasPrefix(head, []byte("PK\x03\x04")) {
		z, err := zip.NewReader(f, size)
		if err != nil {
			return nil, 0, fieldError("file", msgBroken)
		}
		if kml := kmzDocument(z); kml != nil {
			r, err := kml.Open()
			if err != nil {
				return nil, 0, fieldError("file", msgBroken)
			}
			defer r.Close()

			return parseKML(io.LimitReader(r, maxUnzippedBytes))
		}

		return readShapefiles(z)
	}

	body := io.NewSectionReader(f, 0, size)
	switch firstByte(head) {
	case '{':
		return parseGeoJSON(body)
	case '<':
		return parseKML(body)
	default:
		return nil, 0, fieldError("file", msgUnknownFormat)
	}
}

// firstByte je prvi znak posle UTF-8 BOM-a i praznina.
func firstByte(b []byte) byte {
	b = bytes.TrimLeft(bytes.TrimPrefix(b, []byte("\xef\xbb\xbf")), " \t\r\n")
	if len(b) == 0 {
		return 0
	}

	return b[0]
}

// kmzDocument je KML iz KMZ-a: doc.kml ako postoji, inače prvi .kml; nil kad zip nema KML.
func kmzDocument(z *zip.Reader) *zip.File {
	var doc *zip.File
	for _, zf := range z.File {
		if !strings.EqualFold(zf.Name[max(0, len(zf.Name)-4):], ".kml") {
			continue
		}
		if doc == nil || strings.EqualFold(zf.Name, "doc.kml") {
			doc = zf
		}
	}
	return doc
}

// parseKML čita Placemark-e redom. Placemark sa bar jednim poligonom (i u MultiGeometry)
// je jedna granica; ostali (tačke, linije) se preskaču.
func parseKML(r io.Reader) ([]found, int, error) {
	dec := xml.NewDecoder(bufio.NewReader(r))
	dec.Strict = false

	var (
		items    []found
		skipped  int
		stack    []string
		mark     *found
		poly     geo.Polygon
		inPoly   bool
		boundary string
		text     strings.Builder
		sawRoot  bool
	)
	for {
		tok, err := dec.Token()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, 0, fieldError("file", msgBroken)
		}
		switch t := tok.(type) {
		case xml.StartElement:
			name := t.Name.Local
			if len(stack) == 0 {
				if name != "kml" {
					return nil, 0, fieldError("file", msgUnknownFormat)
				}
				sawRoot = true
			}
			stack = append(stack, name)
			text.Reset()
			switch {
			case name == "Placemark":
				mark = &found{}
			case name == "Polygon" && mark != nil:
				inPoly, poly = true, nil
			case (name == "outerBoundaryIs" || name == "innerBoundaryIs") && inPoly:
				boundary = name
			}
		case xml.CharData:
			text.Write(t)
		case xml.EndElement:
			name := t.Name.Local
			if len(stack) > 0 {
				stack = stack[:len(stack)-1]
			}
			switch {
			case name == "name" && mark != nil && len(stack) > 0 && stack[len(stack)-1] == "Placemark":
				mark.name = cleanName(text.String())
			case name == "coordinates" && inPoly && boundary != "":
				ring, err := kmlRing(text.String())
				if err != nil {
					return nil, 0, err
				}
				switch {
				case ring == nil:
				case boundary == "outerBoundaryIs" && len(poly) == 0:
					poly = geo.Polygon{ring}
				case boundary == "innerBoundaryIs" && len(poly) > 0:
					poly = append(poly, ring)
				}
			case name == "outerBoundaryIs" || name == "innerBoundaryIs":
				boundary = ""
			case name == "Polygon" && inPoly:
				if len(poly) > 0 {
					mark.polygons = append(mark.polygons, poly)
				}
				inPoly, poly = false, nil
			case name == "Placemark" && mark != nil:
				if len(mark.polygons) > 0 {
					items = append(items, *mark)
				} else {
					skipped++
				}
				mark = nil
			}
			text.Reset()
		}
	}
	if !sawRoot {
		return nil, 0, fieldError("file", msgUnknownFormat)
	}

	return items, skipped, nil
}

// kmlRing čita "dužina,širina[,visina]" razdvojene prazninama. Nezatvoren prsten zatvara,
// a prsten sa manje od tri različite tačke odbacuje (nil).
func kmlRing(s string) (geo.Ring, error) {
	var ring geo.Ring
	for _, tuple := range strings.Fields(s) {
		parts := strings.Split(tuple, ",")
		if len(parts) < 2 {
			return nil, fieldError("file", msgBroken)
		}
		lon, err1 := strconv.ParseFloat(parts[0], 64)
		lat, err2 := strconv.ParseFloat(parts[1], 64)
		if err1 != nil || err2 != nil {
			return nil, fieldError("file", msgBroken)
		}
		ring = append(ring, geo.Point{lon, lat})
	}

	return closeRing(ring), nil
}

func closeRing(r geo.Ring) geo.Ring {
	if len(r) > 0 && r[0] != r[len(r)-1] {
		r = append(r, r[0])
	}
	if len(r) < 4 {
		return nil
	}

	return r
}

// geoJSONObject pokriva sve vrste GeoJSON objekata; koje polje važi zavisi od Type.
type geoJSONObject struct {
	Type        string          `json:"type"`
	Features    []geoJSONObject `json:"features"`
	Geometry    *geoJSONObject  `json:"geometry"`
	Geometries  []geoJSONObject `json:"geometries"`
	Properties  map[string]any  `json:"properties"`
	Coordinates json.RawMessage `json:"coordinates"`
}

// parseGeoJSON prima FeatureCollection, Feature ili samu geometriju. Feature sa bar jednim
// poligonom je jedna granica, a ime mu je svojstvo name ili naziv.
func parseGeoJSON(r io.Reader) ([]found, int, error) {
	var root geoJSONObject
	if err := json.NewDecoder(r).Decode(&root); err != nil {
		return nil, 0, fieldError("file", msgBroken)
	}

	var features []geoJSONObject
	switch root.Type {
	case "FeatureCollection":
		features = root.Features
	case "Feature":
		features = []geoJSONObject{root}
	case "Polygon", "MultiPolygon", "GeometryCollection", "Point", "MultiPoint", "LineString", "MultiLineString":
		features = []geoJSONObject{{Type: "Feature", Geometry: &root}}
	default:
		return nil, 0, fieldError("file", msgUnknownFormat)
	}

	var (
		items   []found
		skipped int
	)
	for _, f := range features {
		var polygons []geo.Polygon
		if f.Geometry != nil {
			var err error
			if polygons, err = geoJSONPolygons(*f.Geometry); err != nil {
				return nil, 0, err
			}
		}
		if len(polygons) == 0 {
			skipped++
			continue
		}
		items = append(items, found{name: propertyName(f.Properties), polygons: polygons})
	}

	return items, skipped, nil
}

func geoJSONPolygons(g geoJSONObject) ([]geo.Polygon, error) {
	switch g.Type {
	case "Polygon":
		var p [][][]float64
		if err := json.Unmarshal(g.Coordinates, &p); err != nil {
			return nil, fieldError("file", msgBroken)
		}
		poly, err := geoJSONPolygon(p)
		if err != nil || poly == nil {
			return nil, err
		}
		return []geo.Polygon{poly}, nil
	case "MultiPolygon":
		var ps [][][][]float64
		if err := json.Unmarshal(g.Coordinates, &ps); err != nil {
			return nil, fieldError("file", msgBroken)
		}
		var out []geo.Polygon
		for _, p := range ps {
			poly, err := geoJSONPolygon(p)
			if err != nil {
				return nil, err
			}
			if poly != nil {
				out = append(out, poly)
			}
		}
		return out, nil
	case "GeometryCollection":
		var out []geo.Polygon
		for _, child := range g.Geometries {
			ps, err := geoJSONPolygons(child)
			if err != nil {
				return nil, err
			}
			out = append(out, ps...)
		}
		return out, nil
	default:
		return nil, nil
	}
}

// geoJSONPolygon pravi poligon od prstenova; bez upotrebljivog spoljnog prstena je nil.
func geoJSONPolygon(rings [][][]float64) (geo.Polygon, error) {
	var poly geo.Polygon
	for i, positions := range rings {
		var ring geo.Ring
		for _, pos := range positions {
			if len(pos) < 2 {
				return nil, fieldError("file", msgBroken)
			}
			ring = append(ring, geo.Point{pos[0], pos[1]})
		}
		ring = closeRing(ring)
		if ring == nil {
			if i == 0 {
				return nil, nil
			}
			continue
		}
		poly = append(poly, ring)
	}

	return poly, nil
}

// propertyName je svojstvo name, a bez njega naziv, bez obzira na velika slova.
func propertyName(props map[string]any) string {
	for _, want := range []string{"name", "naziv"} {
		for k, v := range props {
			if s, ok := v.(string); ok && strings.EqualFold(k, want) {
				if name := cleanName(s); name != "" {
					return name
				}
			}
		}
	}

	return ""
}

// cleanName skraćuje ime na najviše maxNameLength znakova, bez praznina na krajevima.
func cleanName(s string) string {
	s = strings.Join(strings.Fields(s), " ")
	if utf8.RuneCountInString(s) <= maxNameLength {
		return s
	}

	return strings.TrimSpace(string([]rune(s)[:maxNameLength]))
}
