package observations

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
)

// Provider daje statistiku indeksa nad parcelom, po snimku, za period (uključivo).
// Implementacija je u sources/ (CDSE Statistical API).
type Provider interface {
	Samples(ctx context.Context, sensor string, area Area, from, to time.Time) ([]Sample, error)
}

// ErrQuota: mesečna kvota izvora je potrošena; merenja čekaju sledeći mesec.
var ErrQuota = errors.New("observations: mesečna kvota izvora je potrošena")

// ErrBoundaryChanged: granica je promenjena dok je preuzimanje trajalo. Merenja za novu granicu
// preuzima njen posao, a ovaj staje.
var ErrBoundaryChanged = errors.New("observations: granica parcele je promenjena tokom preuzimanja")

// Area je granica parcele pripremljena za izvor: u UTM zoni parcele, u metrima.
type Area struct {
	GeoJSON     json.RawMessage
	EPSG        int
	ResolutionM int
	Pixels      int // broj piksela same parcele na toj rezoluciji
}

// sensors su serije koje se mere za parcelu: optika uvek, a radar (oba prolaza) kad ga paket
// vlasnika daje (plans.radar). Radar se meri i dok je otvorena moguća promena koju je video samo
// radar: kad paket istekne usred provere, ona se tako potvrdi ili odbaci umesto da zauvek čeka.
func sensors(ctx context.Context, parcelID int64) ([]string, error) {
	radar, err := db.SelectOne[bool](ctx, `
		select b.radar or exists (
			select 1 from alerts a
			where a.parcel_id = p.id and a.status = 'candidate' and a.radar and not a.optical
		)
		from parcels p cross join lateral billing_status(p.user_id) b
		where p.id = ?`, parcelID)
	if err != nil {
		return nil, err
	}
	if !radar {
		return []string{SensorS2}, nil
	}

	return []string{SensorS2, SensorS1Asc, SensorS1Desc}, nil
}

const (
	// historyYears: osnovica detektora je isto doba prethodnih godina, pa nova parcela dobija
	// merenja od 1. januara pre dve godine.
	historyYears = 2
	// overlapDays: provajder ume da obradi scenu danima posle snimanja, pa se poslednjih
	// nekoliko dana traži ponovo (plaća se samo dan sa snimkom).
	overlapDays = 6
	// maxBoxPixels: veća parcela ide na grublju mrežu, jer cena raste sa pikselima okvira
	// (isto kao u analysis/, faza 0).
	maxBoxPixels = 128 * 128
)

var resolutions = []int{10, 20, 30, 60, 120}

// Fetch dopunjuje merenja parcele do danas: za novu parcelu od 1. januara pre dve godine, a
// posle od poslednjeg merenja svakog senzora. Kad se granica promeni, stara merenja su za
// drugu površinu, pa se brišu i preuzimaju ispočetka (claim). Koji se senzori mere zavisi od paketa.
func Fetch(ctx context.Context, p Provider, parcelID int64) error {
	type parcel struct {
		GeoJSON           string
		EPSG              int
		AreaM2            float64
		BoxM2             float64
		GeometryUpdatedAt time.Time
	}
	if err := claim(ctx, parcelID); err != nil {
		return err
	}
	x, err := db.SelectOne[parcel](ctx, `
		with z as (
			select p.*, 32601 + floor((st_x(st_centroid(p.geometry)) + 180) / 6)::int
				+ case when st_y(st_centroid(p.geometry)) < 0 then 100 else 0 end as epsg
			from parcels p where p.id = ?
		), u as (select z.*, st_transform(z.geometry, z.epsg) as utm from z)
		select st_asgeojson(utm, 3, 0) as geo_json, epsg, st_area(utm) as area_m2,
			(st_xmax(utm) - st_xmin(utm)) * (st_ymax(utm) - st_ymin(utm)) as box_m2,
			geometry_updated_at
		from u`, parcelID)
	if err != nil {
		return err
	}
	area := Area{GeoJSON: json.RawMessage(x.GeoJSON), EPSG: x.EPSG, ResolutionM: resolutions[len(resolutions)-1]}
	for _, r := range resolutions {
		if x.BoxM2/float64(r*r) <= maxBoxPixels {
			area.ResolutionM = r
			break
		}
	}
	area.Pixels = max(1, int(x.AreaM2/float64(area.ResolutionM*area.ResolutionM)+0.5))

	measured, err := sensors(ctx, parcelID)
	if err != nil {
		return err
	}
	today := date.Now(ctx).UTC().Truncate(24 * time.Hour)
	for _, sensor := range measured {
		from := time.Date(today.Year()-historyYears, 1, 1, 0, 0, 0, 0, time.UTC)
		last, err := db.SelectOne[*time.Time](ctx, "select max(acquired)::timestamptz from observations where parcel_id = ? and sensor = ?", parcelID, sensor)
		if err != nil {
			return err
		}
		if last != nil && last.UTC().AddDate(0, 0, -overlapDays).After(from) {
			from = last.UTC().AddDate(0, 0, -overlapDays)
		}
		// Po kalendarskoj godini, kao u analysis/: odgovor za godinu ostaje razumne veličine.
		for start := from; !start.After(today); start = time.Date(start.Year()+1, 1, 1, 0, 0, 0, 0, time.UTC) {
			end := time.Date(start.Year(), 12, 31, 0, 0, 0, 0, time.UTC)
			if today.Before(end) {
				end = today
			}
			samples, err := p.Samples(ctx, sensor, area, start, end)
			if err != nil {
				return err
			}
			if err := saveFor(ctx, parcelID, x.GeometryUpdatedAt, samples); err != nil {
				return err
			}
		}
	}
	_, err = db.Exec(ctx, "update parcels set observations_fetched_at = now() where id = ? and observations_geometry_at = ?", parcelID, x.GeometryUpdatedAt)

	return err
}

// claim vezuje merenja parcele za trenutnu granicu (observations_geometry_at) pre prvog zahteva
// i briše merenja prethodne. Dok preuzimanje ne završi, observations_fetched_at je prazan, pa
// se nepotpuna merenja ne ocenjuju.
func claim(ctx context.Context, parcelID int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		res, err := db.Exec(ctx, `
			update parcels set observations_geometry_at = geometry_updated_at, observations_fetched_at = null
			where id = ? and observations_geometry_at is distinct from geometry_updated_at`, parcelID)
		if err != nil {
			return err
		}
		if n, err := res.RowsAffected(); err != nil || n == 0 {
			return err
		}
		_, err = db.Exec(ctx, "delete from observations where parcel_id = ?", parcelID)

		return err
	})
}

// saveFor upisuje merenja samo dok parcela ima granicu za koju su preuzeta. Red parcele ostaje
// zaključan do kraja upisa, da ga izmena granice ne pretekne.
func saveFor(ctx context.Context, parcelID int64, boundaryAt time.Time, samples []Sample) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		_, err := db.SelectOne[int64](ctx, `
			select id from parcels where id = ? and geometry_updated_at = ? and observations_geometry_at = ?
			for share`, parcelID, boundaryAt, boundaryAt)
		if db.IsNotFound(err) {
			return ErrBoundaryChanged
		}
		if err != nil {
			return err
		}

		return Save(ctx, parcelID, samples)
	})
}
