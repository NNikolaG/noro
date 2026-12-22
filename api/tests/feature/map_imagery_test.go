package feature_test

import (
	"strings"
	"testing"

	"app/services"
	"app/tests"
)

// Ključ podloge vidi samo prijavljen korisnik, a crtanje preko nje ostaje zabranjeno dok se
// izričito ne dozvoli.
func TestMapImageryNeedsAKeyAndASignIn(t *testing.T) {
	client := tests.New(t)
	as := freeOwner(client, "podloga@example.com")
	config := &services.From(client.Context()).Imagery
	type body struct {
		Imagery *struct {
			Tiles          string `json:"tiles"`
			DrawingAllowed bool   `json:"drawing_allowed"`
		} `json:"imagery"`
	}
	get := func() body {
		t.Helper()
		return as.Get("/v1/map/imagery").AssertOK().AssertHeader("Cache-Control", "private, no-store").JSON[body]()
	}

	*config = services.Imagery{}
	if got := get(); got.Imagery != nil {
		t.Errorf("bez ključa nema podloge: %+v", got.Imagery)
	}
	config.EsriKey = "probni-kljuc"
	if got := get(); got.Imagery == nil || !strings.HasSuffix(got.Imagery.Tiles, "/{z}/{y}/{x}?token=probni-kljuc") || got.Imagery.DrawingAllowed {
		t.Errorf("podloga samo za prikaz: %+v", got.Imagery)
	}
	assertProblem(t, client.NewBrowser().Get("/v1/map/imagery"), 401, "unauthenticated")
}
