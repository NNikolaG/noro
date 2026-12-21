package commands

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/httpclient"
)

// overpassURL je javni Overpass API; za drugi server ili lokalnu kopiju postoji --url.
const (
	overpassURL    = "https://overpass-api.de/api/interpreter"
	overpassMirror = "https://overpass.kumi.systems/api/interpreter"
)

// municipalitiesQuery traži gradove (admin_level 7) i opštine (8) Srbije sa geometrijom puteva.
const municipalitiesQuery = `[out:json][timeout:300];
area["ISO3166-1"="RS"][admin_level=2]->.rs;
rel(area.rs)[boundary=administrative][admin_level~"^(7|8)$"];
out geom;`

// ImportMunicipalities puni tabelu municipalities granicama opština iz OpenStreetMap-a i
// osvežava mesto postojećih parcela. Pokreće se pri postavljanju okruženja i povremeno, kad
// se granice u OSM-u promene (odluka docs/odluke/0011-opstine-iz-osm.md).
type ImportMunicipalities struct {
	url  string
	file string
}

func (*ImportMunicipalities) Name() string { return "municipalities:import" }
func (*ImportMunicipalities) Description() string {
	return "Uvezi granice opština Srbije iz OpenStreetMap-a i osveži mesto parcela"
}

func (c *ImportMunicipalities) Flags(flags *flag.FlagSet) {
	flags.StringVar(&c.url, "url", overpassURL, "Overpass API")
	flags.StringVar(&c.file, "file", "", "Odgovor Overpass-a (JSON) sa diska, umesto preuzimanja")
}

type overpassResponse struct {
	Elements []struct {
		Type    string            `json:"type"`
		ID      int64             `json:"id"`
		Tags    map[string]string `json:"tags"`
		Members []struct {
			Type     string `json:"type"`
			Role     string `json:"role"`
			Geometry []struct {
				Lat float64 `json:"lat"`
				Lon float64 `json:"lon"`
			} `json:"geometry"`
		} `json:"members"`
	} `json:"elements"`
}

func (c *ImportMunicipalities) Run(ctx context.Context, out *console.Console) error {
	body, err := overpass(ctx, c.url, c.file, municipalitiesQuery)
	if err != nil {
		return err
	}
	var res overpassResponse
	if err := json.Unmarshal(body, &res); err != nil {
		return fmt.Errorf("odgovor Overpass-a nije JSON: %w", err)
	}

	type municipality struct {
		osmID int64
		name  string
		level int
		lines string
	}
	var all []municipality
	for _, e := range res.Elements {
		level, _ := strconv.Atoi(e.Tags["admin_level"])
		name := municipalityName(e.Tags)
		var lines []string
		for _, m := range e.Members {
			if m.Type != "way" || (m.Role != "outer" && m.Role != "inner" && m.Role != "") || len(m.Geometry) < 2 {
				continue
			}
			points := make([]string, len(m.Geometry))
			for i, p := range m.Geometry {
				points[i] = strconv.FormatFloat(p.Lon, 'f', -1, 64) + " " + strconv.FormatFloat(p.Lat, 'f', -1, 64)
			}
			lines = append(lines, "("+strings.Join(points, ",")+")")
		}
		if e.Type != "relation" || level == 0 || name == "" || len(lines) == 0 {
			continue
		}
		all = append(all, municipality{e.ID, name, level, "MULTILINESTRING(" + strings.Join(lines, ",") + ")"})
	}
	if len(all) == 0 {
		return errors.New("Overpass nije vratio nijednu opštinu; tabela ostaje kakva je bila")
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		saved := 0
		for _, m := range all {
			res, err := db.Exec(ctx, `
				insert into municipalities (osm_id, name, admin_level, geometry)
				select ?, ?, ?, g from (select municipalities_area(st_geomfromtext(?, 4326)) as g) as a
				where not st_isempty(g)
				on conflict (osm_id) do update
				set name = excluded.name, admin_level = excluded.admin_level, geometry = excluded.geometry, updated_at = now()`,
				m.osmID, m.name, m.level, m.lines)
			if err != nil {
				return fmt.Errorf("opština %s (OSM %d): %w", m.name, m.osmID, err)
			}
			n, err := res.RowsAffected()
			if err != nil {
				return err
			}
			if n == 0 {
				out.Warn(fmt.Sprintf("Opština %s (OSM %d) nema zatvorenu granicu; preskočena.", m.name, m.osmID))
			}
			saved += int(n)
		}
		// Sve što je ostalo od ranijeg uvoza, a sada ga nema u OSM-u (u transakciji je now() isti).
		removed, err := affected(db.Exec(ctx, "delete from municipalities where updated_at < now()"))
		if err != nil {
			return err
		}
		places, err := affected(db.Exec(ctx, `
			update parcels set place = municipalities_place(geometry)
			where place is distinct from municipalities_place(geometry)`))
		if err != nil {
			return err
		}
		out.Info(fmt.Sprintf("Uvezeno opština: %d, uklonjeno starih: %d, parcela sa novim mestom: %d.", saved, removed, places))

		return nil
	})
}

func affected(res sql.Result, err error) (int64, error) {
	if err != nil {
		return 0, err
	}

	return res.RowsAffected()
}

// overpass vraća odgovor na upit, sa servera ili iz fajla ako je zadat.
func overpass(ctx context.Context, server, file, query string) ([]byte, error) {
	if file != "" {
		return os.ReadFile(file)
	}
	// Javni Overpass često odbija upit kad je preopterećen; posle nekoliko pokušaja ide se
	// na drugi javni server sa istim podacima.
	servers := []string{server}
	if server == overpassURL {
		servers = append(servers, overpassMirror)
	}
	var errs []error
	for _, server := range servers {
		res, err := httpclient.Timeout(6*time.Minute).
			Retry(3, 15*time.Second, 30*time.Second).
			Form(url.Values{"data": {query}}).
			Post(ctx, server)
		if err == nil {
			err = res.EnsureSuccessful()
		}
		if err == nil {
			body := []byte(res.Text())
			if json.Valid(body) {
				return body, nil
			}
			err = errors.New("odgovor nije JSON") // stranica o grešci sa kodom 200
		}
		errs = append(errs, fmt.Errorf("%s: %w", server, err))
	}

	return nil, errors.Join(errs...)
}

// latinName je ime latinicom; kad ga u OSM-u nema, ćirilično ime se preslovljava.
func latinName(tags map[string]string) string {
	if name := strings.TrimSpace(tags["name:sr-Latn"]); name != "" {
		return name
	}

	return strings.TrimSpace(latin(tags["name"]))
}

// municipalityName je ime latinicom, bez „Opština”, „Gradska opština” i „Grad” ispred.
func municipalityName(tags map[string]string) string {
	name := latinName(tags)
	for _, prefix := range []string{"Gradska opština ", "Opština ", "Grad "} {
		name = strings.TrimPrefix(name, prefix)
	}

	return strings.TrimSpace(name)
}

var cyrillicToLatin = strings.NewReplacer(
	"А", "A", "Б", "B", "В", "V", "Г", "G", "Д", "D", "Ђ", "Đ", "Е", "E", "Ж", "Ž", "З", "Z", "И", "I",
	"Ј", "J", "К", "K", "Л", "L", "Љ", "Lj", "М", "M", "Н", "N", "Њ", "Nj", "О", "O", "П", "P", "Р", "R",
	"С", "S", "Т", "T", "Ћ", "Ć", "У", "U", "Ф", "F", "Х", "H", "Ц", "C", "Ч", "Č", "Џ", "Dž", "Ш", "Š",
	"а", "a", "б", "b", "в", "v", "г", "g", "д", "d", "ђ", "đ", "е", "e", "ж", "ž", "з", "z", "и", "i",
	"ј", "j", "к", "k", "л", "l", "љ", "lj", "м", "m", "н", "n", "њ", "nj", "о", "o", "п", "p", "р", "r",
	"с", "s", "т", "t", "ћ", "ć", "у", "u", "ф", "f", "х", "h", "ц", "c", "ч", "č", "џ", "dž", "ш", "š",
)

func latin(s string) string { return cyrillicToLatin.Replace(s) }
