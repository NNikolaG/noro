package feature_test

import (
	"net/http"
	"testing"

	"app/tests"
)

// Nova zemlja je podatak: čim se doda, mapa je dobija, a API prima parcele u njoj. Kad se
// isključi, nove parcele se odbijaju, a sačuvana ostaje.
func TestCoverageGrowsWithoutCodeChanges(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "oblast@example.com")
	type area struct {
		Bounds [4]float64 `json:"bounds"`
		Places []struct {
			Code string `json:"code"`
		} `json:"places"`
	}
	get := func() area {
		t.Helper()
		return as.Get("/v1/map/area").AssertOK().JSON[area]()
	}
	budapest := map[string]any{"name": "Budim", "land_type": "forest", "geometry": rectangle(18.95, 47.52, 0.002, 0.002)}
	const outside = "Granica je van oblasti koju pratimo (Srbija, Bosna i Hercegovina, Hrvatska, Crna Gora, Severna Makedonija, Bugarska)."

	if got := get(); got.Bounds != [4]float64{13.2, 40.8, 28.9, 46.6} || len(got.Places) != 6 {
		t.Errorf("početna oblast: %+v", got)
	}
	assertGeometryError(t, as.PostJSON("/v1/parcels", budapest), outside)

	client.Command("coverage:set --code=hu").AssertFailed()
	client.Command("coverage:set --code=hu --name=Mađarska --bounds=16.1,45.7,22.9,48.6").AssertSuccessful()
	if got := get(); got.Bounds != [4]float64{13.2, 40.8, 28.9, 48.6} || len(got.Places) != 7 {
		t.Errorf("oblast sa Mađarskom: %+v", got)
	}
	saved := as.PostJSON("/v1/parcels", budapest).AssertStatus(http.StatusCreated).JSON[parcelBody]()

	client.Command("coverage:set --code=hu --off").AssertSuccessful()
	assertGeometryError(t, as.PostJSON("/v1/parcels", budapest), outside)
	as.Get("/v1/parcels/" + saved.ID).AssertOK()

	for _, code := range []string{"ba", "hr", "me", "mk", "bg"} {
		client.Command("coverage:set --code=" + code + " --off").AssertSuccessful()
	}
	client.Command("coverage:set --code=rs --off").AssertFailed()
	if got := get(); len(got.Places) != 1 || got.Places[0].Code != "rs" {
		t.Errorf("poslednja zemlja ostaje: %+v", got)
	}
}
