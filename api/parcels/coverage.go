package parcels

import (
	"context"
	"errors"
	"strings"

	"go.laravel.com/db"

	"app/platform/geo"
)

// Coverage je oblast koju Noro pokriva (ugovor: MapArea, odluka 0019): pravougaonik oko svih
// uključenih zemalja i regiona iz tabele coverage_areas.
type Coverage struct {
	Bounds [4]float64      `json:"bounds"` // zapad, jug, istok, sever
	Places []CoveragePlace `json:"places"`
}

type CoveragePlace struct {
	Code string `json:"code"`
	Name string `json:"name"`
}

// CoverageOf čita trenutnu oblast. Bez ijednog uključenog reda je greška, a ne prazna oblast.
func CoverageOf(ctx context.Context) (Coverage, error) {
	rows, err := db.Select[struct {
		Code, Name               string
		West, South, East, North float64
	}](ctx, `
		select code, name, west::float8 as west, south::float8 as south, east::float8 as east, north::float8 as north
		from coverage_areas where enabled order by id`)
	if err != nil {
		return Coverage{}, err
	}
	if len(rows) == 0 {
		return Coverage{}, errors.New("parcels: nijedna zemlja nije uključena u coverage_areas")
	}
	c := Coverage{Bounds: [4]float64{rows[0].West, rows[0].South, rows[0].East, rows[0].North}}
	for _, r := range rows {
		c.Bounds = [4]float64{
			min(c.Bounds[0], r.West), min(c.Bounds[1], r.South), max(c.Bounds[2], r.East), max(c.Bounds[3], r.North),
		}
		c.Places = append(c.Places, CoveragePlace{Code: r.Code, Name: r.Name})
	}

	return c, nil
}

// problem je poruka za granicu koja izlazi iz oblasti, prazna kad je cela u njoj.
func (c Coverage) problem(g geo.MultiPolygon) string {
	lo, hi := g.Bounds()
	if lo[0] >= c.Bounds[0] && lo[1] >= c.Bounds[1] && hi[0] <= c.Bounds[2] && hi[1] <= c.Bounds[3] {
		return ""
	}
	names := make([]string, 0, len(c.Places))
	for _, p := range c.Places {
		names = append(names, p.Name)
	}

	return "Granica je van oblasti koju pratimo (" + strings.Join(names, ", ") + ")."
}

// SetCoverage dodaje zemlju ili region, ili menja postojeći. Prazan naziv i bounds nil ostavljaju
// šta je upisano. Poslednja uključena zemlja ne može da se isključi. Već sačuvane parcele se ne
// diraju ni kad ostanu van oblasti.
func SetCoverage(ctx context.Context, code, name string, bounds *[4]float64, enabled bool) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if _, err := db.Exec(ctx, "lock table coverage_areas in share row exclusive mode"); err != nil {
			return err
		}
		exists, err := db.SelectOne[bool](ctx, "select exists (select 1 from coverage_areas where code = ?)", code)
		if err != nil {
			return err
		}
		switch {
		case !exists && (name == "" || bounds == nil):
			return errors.New("nova zemlja ili region traži --name i --bounds")
		case !exists:
			_, err = db.Exec(ctx, "insert into coverage_areas (code, name, west, south, east, north, enabled) values (?, ?, ?, ?, ?, ?, ?)",
				code, name, bounds[0], bounds[1], bounds[2], bounds[3], enabled)
		default:
			_, err = db.Exec(ctx, "update coverage_areas set name = coalesce(nullif(?, ''), name), enabled = ?, updated_at = now() where code = ?", name, enabled, code)
			if err == nil && bounds != nil {
				_, err = db.Exec(ctx, "update coverage_areas set west = ?, south = ?, east = ?, north = ? where code = ?",
					bounds[0], bounds[1], bounds[2], bounds[3], code)
			}
		}
		if err != nil {
			return err
		}
		_, err = CoverageOf(ctx)

		return err
	})
}
