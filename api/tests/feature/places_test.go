package feature_test

import (
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/httpclienttest"

	"app/tests"
)

// Pretraga mesta: pismo i kvačice ne smetaju, tačno ime je prvo, veće mesto pre manjeg, a
// opština posle zareza razdvaja mesta istog imena.
func TestPlacesAreFoundRegardlessOfScriptAndDiacritics(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "pretraga@example.com")
	node := func(id int, kind, name string, lon, lat float64) map[string]any {
		return map[string]any{"type": "node", "id": id, "lon": lon, "lat": lat, "tags": map[string]string{"place": kind, "name": name}}
	}
	overpass := httpclienttest.New(client).Respond("overpass-api.de/*", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
		if strings.Contains(string(req.Body), "boundary") {
			return httpclienttest.JSON(overpassMunicipalities)
		}
		return httpclienttest.JSON(map[string]any{"elements": []any{
			node(1, "village", "Ђурђево", 20.01, 44.01),
			node(2, "hamlet", "Ђурђево", 20.2, 44.2),
			node(3, "village", "Горње Ђурђево", 20.02, 44.02),
			node(4, "town", "Ђурђевоград", 20.5, 44.5),
			node(5, "village", "Љубиш", 20.03, 44.03),
			node(6, "locality", "Љубишка коса", 20.02, 44.01),
			map[string]any{"type": "node", "id": 7, "lon": 20.01, "lat": 44.02, "tags": map[string]string{"natural": "peak", "name": "Љубиш"}},
		}})
	}))
	client.Command("municipalities:import").AssertSuccessful()
	client.Command("places:import").AssertSuccessful()
	overpass.AssertSentCount(2)

	search := func(query string) string {
		t.Helper()
		type body struct {
			Data []struct {
				Name         string  `json:"name"`
				Municipality *string `json:"municipality"`
			} `json:"data"`
		}
		var out []string
		for _, p := range as.GetJSON("/v1/places?query=" + url.QueryEscape(query)).AssertOK().JSON[body]().Data {
			s := p.Name
			if p.Municipality != nil {
				s += "/" + *p.Municipality
			}
			out = append(out, s)
		}
		return strings.Join(out, ", ")
	}
	all := "Đurđevo/Probna, Đurđevo/Probograd, Đurđevograd, Gornje Đurđevo/Probna"
	for query, want := range map[string]string{
		"Đurđevo": all, "djurdjevo": all, "ЂУРЂЕВО": all, "durdevo": all,
		"đurđevo, probog": "Đurđevo/Probograd",
		"ljubis":          "Ljubiš/Probna, Ljubiš/Probna, Ljubiška kosa/Probna",
		"đ":               "", "%": "", "nema ga": "",
	} {
		if got := search(query); got != want {
			t.Errorf("%q: %q, očekivano %q", query, got, want)
		}
	}
}
