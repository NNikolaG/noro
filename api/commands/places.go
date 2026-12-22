package commands

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"

	"go.laravel.com/console"
	"go.laravel.com/db"
)

// placesQuery traži naselja, potese i vrhove Srbije kao tačke.
const placesQuery = `[out:json][timeout:300];
area["ISO3166-1"="RS"][admin_level=2]->.rs;
(node(area.rs)[place~"^(city|town|suburb|village|hamlet|locality)$"];
node(area.rs)[natural=peak][name];);
out;`

// ImportPlaces puni tabelu places naseljima iz OpenStreetMap-a, za pretragu mesta. Pokreće se
// posle municipalities:import, jer iz opština dobija kojoj opštini naselje pripada.
type ImportPlaces struct {
	url  string
	file string
}

func (*ImportPlaces) Name() string { return "places:import" }
func (*ImportPlaces) Description() string {
	return "Uvezi naselja Srbije iz OpenStreetMap-a za pretragu mesta"
}

func (c *ImportPlaces) Flags(flags *flag.FlagSet) {
	flags.StringVar(&c.url, "url", overpassURL, "Overpass API")
	flags.StringVar(&c.file, "file", "", "Odgovor Overpass-a (JSON) sa diska, umesto preuzimanja")
}

func (c *ImportPlaces) Run(ctx context.Context, out *console.Console) error {
	body, err := overpass(ctx, c.url, c.file, placesQuery)
	if err != nil {
		return err
	}
	var res struct {
		Elements []struct {
			Type string            `json:"type"`
			ID   int64             `json:"id"`
			Lat  float64           `json:"lat"`
			Lon  float64           `json:"lon"`
			Tags map[string]string `json:"tags"`
		} `json:"elements"`
	}
	if err := json.Unmarshal(body, &res); err != nil {
		return fmt.Errorf("odgovor Overpass-a nije JSON: %w", err)
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		saved := 0
		for _, e := range res.Elements {
			name, kind := latinName(e.Tags), e.Tags["place"]
			if kind == "" {
				kind = e.Tags["natural"]
			}
			if e.Type != "node" || name == "" {
				continue
			}
			if _, err := db.Exec(ctx, `
				insert into places (osm_id, name, kind, municipality, center)
				select ?, ?, ?, municipalities_place(g), g from (select st_setsrid(st_makepoint(?, ?), 4326) as g) as a
				on conflict (osm_id) do update set name = excluded.name, kind = excluded.kind,
					municipality = excluded.municipality, center = excluded.center, updated_at = now()`,
				e.ID, name, kind, e.Lon, e.Lat); err != nil {
				return fmt.Errorf("naselje %s (OSM %d): %w", name, e.ID, err)
			}
			saved++
		}
		if saved == 0 {
			return errors.New("Overpass nije vratio nijedno naselje; tabela ostaje kakva je bila")
		}
		removed, err := affected(db.Exec(ctx, "delete from places where updated_at < now()"))
		if err != nil {
			return err
		}
		out.Info(fmt.Sprintf("Uvezeno naselja: %d, uklonjeno starih: %d.", saved, removed))

		return nil
	})
}
