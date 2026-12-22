// Package places je pretraga naselja, potesa i vrhova, da korisnik nađe svoju parcelu na mapi. Podaci su iz
// OpenStreetMap-a (komanda places:import).
package places

import (
	"context"
	"strings"

	"go.laravel.com/db"

	"app/platform/geo"
)

const maxResults = 10

// Place je Place iz ugovora.
type Place struct {
	Name         string       `json:"name"`
	Kind         string       `json:"kind"`
	Municipality *string      `json:"municipality"`
	Center       geo.Location `json:"center"`
}

// Search traži mesta po početku imena ili neke reči u imenu, bez obzira na pismo i kvačice.
// Deo posle zareza je opština („Gornja Dobrinja, Požega”). Tačno ime ide prvo, pa veće mesto.
func Search(ctx context.Context, query string) ([]Place, error) {
	name, municipality, _ := strings.Cut(query, ",")

	return db.Select[Place](ctx, `
		select p.name, p.kind, p.municipality, p.center
		from places p, (select places_fold(?) as name, places_fold(?) as municipality) q
		where length(q.name) >= 2
			and (starts_with(p.search, q.name) or strpos(p.search, ' ' || q.name) > 0)
			and (q.municipality = '' or starts_with(p.municipality_search, q.municipality))
		order by p.search <> q.name, not starts_with(p.search, q.name),
			array_position(array['city', 'town', 'suburb', 'village', 'hamlet', 'locality', 'peak'], p.kind), p.search, p.municipality, p.osm_id
		limit ?`, name, municipality, maxResults)
}
