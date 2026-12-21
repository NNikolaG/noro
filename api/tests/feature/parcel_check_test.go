package feature_test

import (
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/mailtest"
	"go.laravel.com/model"

	"app/alerts"
	"app/models"
	"app/observations"
	"app/tests"
)

type checkBody struct {
	Status         string      `json:"status"`
	ImagesCount    int         `json:"images_count"`
	LastImageAt    *time.Time  `json:"last_image_at"`
	ComparedFrom   *time.Time  `json:"compared_from"`
	EarlierChanges []alertBody `json:"earlier_changes"`
}

// Pregled parcele (odluka 0018): dok nije završen, stanje je pending; bez prethodne godine nema
// poređenja; promena od pre dodavanja parcele vidi se samo ovde, bez upozorenja i van liste, a vlasnik dobija jedan mejl da je prvi pregled gotov. Kad
// kasnije stigne radarska istorija, ista promena dobija nov dokaz i zadržava odgovor vlasnika.
func TestTheFirstCheckShowsEarlierChangesWithoutAlerting(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	as := owner(client, "pregled@example.com")
	parcel := createParcel(t, as, "Hrast", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	if _, err := db.Exec(ctx, "update users set email_verified_at = now(); update parcels set created_at = '2025-10-01'"); err != nil {
		t.Fatal(err)
	}
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcel.ID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	path := "/v1/parcels/" + parcel.ID + "/check"
	check := func() checkBody {
		t.Helper()
		return as.GetJSON(path).AssertOK().JSON[checkBody]()
	}
	run := func(samples []observations.Sample) checkBody {
		t.Helper()
		if err := observations.Save(ctx, p.ID, samples); err != nil {
			t.Fatal(err)
		}
		if n, err := alerts.Evaluate(ctx, "http://web.test", p.ID); err != nil || n != 0 {
			t.Fatalf("ranija promena nije upozorenje: %d, %v", n, err)
		}
		return check()
	}
	sent := len(emails.QueuedEmails())

	if c := check(); c.Status != "pending" || c.ImagesCount != 0 {
		t.Errorf("pre pregleda: %+v", c)
	}

	cut := day("2025-07-01")
	optics := series("s2", 5, day("2025-09-25"), cut, map[string][2]float64{"ndvi": {0.8, 0.3}, "nbr": {0.5, 0.1}})
	var firstYear []observations.Sample
	for _, s := range optics {
		if s.Acquired.Year() == 2023 {
			firstYear = append(firstYear, s)
		}
	}
	if c := run(firstYear); c.Status != "insufficient" || c.ImagesCount != 73 || c.ComparedFrom != nil {
		t.Errorf("jedna godina nema sa čim da se poredi: %+v", c)
	}

	c := run(optics)
	if c.Status != "completed" || c.ComparedFrom == nil || c.ComparedFrom.Year() != 2024 || !c.LastImageAt.Equal(day("2025-09-22")) {
		t.Errorf("pregled sa prethodnom godinom: %+v", c)
	}
	if len(c.EarlierChanges) != 1 || c.EarlierChanges[0].Status != "earlier" || c.EarlierChanges[0].Confidence != "medium" {
		t.Fatalf("seča iz jula 2025. je jedna ranija promena: %+v", c.EarlierChanges)
	}
	change := c.EarlierChanges[0]
	as.PutJSON("/v1/alerts/"+change.ID+"/feedback", map[string]any{"feedback": "own_activity"}).AssertOK()

	c = run(series("s1-asc", 6, day("2025-09-25"), day("2025-06-20"), map[string][2]float64{"vh": {-15, -19}}))
	if len(c.EarlierChanges) != 1 || c.EarlierChanges[0].ID != change.ID || c.EarlierChanges[0].Confidence != "high" ||
		c.EarlierChanges[0].Feedback == nil || *c.EarlierChanges[0].Feedback != "own_activity" {
		t.Errorf("radar dopunjuje istu raniju promenu i čuva odgovor: %+v", c.EarlierChanges)
	}

	if list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList](); len(list.Data) != 0 || list.Meta.UnansweredCount != 0 {
		t.Errorf("ranija promena nije u listi upozorenja: %+v", list)
	}
	queued := emails.QueuedEmails()
	if len(queued) != sent+1 || !strings.Contains(queued[sent].Subject, "prvi pregled parcele Hrast je gotov") || !strings.Contains(queued[sent].Text, "Našli smo promenu od pre") {
		t.Errorf("tri pregleda šalju jedan mejl, da je prvi pregled gotov: %d", len(queued)-sent)
	}
	owner(client, "tudj-pregled@example.com").GetJSON(path).AssertNotFound()
}
