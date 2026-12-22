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

// series su merenja jednog senzora od 2023. do zadatog dana, svakih `every` dana: mirno stanje
// pa pad posle `drop` (nula: bez pada).
func series(sensor string, every int, until time.Time, drop time.Time, indices map[string][2]float64) []observations.Sample {
	var out []observations.Sample
	for d := time.Date(2023, 1, 1, 0, 0, 0, 0, time.UTC); !d.After(until); d = d.AddDate(0, 0, every) {
		for index, values := range indices {
			v := values[0]
			if !drop.IsZero() && !d.Before(drop) {
				v = values[1]
			}
			out = append(out, observations.Sample{Sensor: sensor, Acquired: d, Index: index, P50: &v, Pixels: 100, ValidFraction: 1, ResolutionM: 10})
		}
	}

	return out
}

func day(s string) time.Time {
	d, _ := time.Parse(time.DateOnly, s)
	return d
}

// Zimska seča: radar je vidi u januaru kao moguću promenu, a kad optika u maju vidi isto,
// isto upozorenje postaje pouzdano. Vlasnik dobija jedan mejl, ponovljena obrada ništa ne
// udvostručuje, a promena pre dodavanja parcele nije upozorenje.
func TestTheDetectorTurnsChangesIntoAlertsOnce(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	as := owner(client, "nadzor@example.com")
	parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	if _, err := db.Exec(ctx, "update users set email_verified_at = now(); update parcels set created_at = '2025-10-01'"); err != nil {
		t.Fatal(err)
	}
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcel.ID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	cut := day("2026-01-05")
	radar := series("s1-asc", 6, day("2026-06-30"), cut, map[string][2]float64{"vh": {-15, -19}})
	winterOptics := series("s2", 5, day("2026-04-30"), cut, map[string][2]float64{"ndvi": {0.8, 0.3}, "nbr": {0.5, 0.1}})
	if err := observations.Save(ctx, p.ID, append(radar, winterOptics...)); err != nil {
		t.Fatal(err)
	}
	sent := len(emails.QueuedEmails())

	evaluate := func() int {
		t.Helper()
		n, err := alerts.Evaluate(ctx, "http://web.test", p.ID)
		if err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := evaluate(); n != 1 {
		t.Fatalf("zimi radar vidi jednu promenu, a nastalo je %d upozorenja", n)
	}
	list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
	if len(list.Data) != 1 || list.Data[0].Confidence != "low" || strings.Join(list.Data[0].Evidence, ",") != "radar" || list.Data[0].Zone != "parcel" {
		t.Fatalf("sam radar zimi je moguća promena: %+v", list.Data)
	}
	if until := list.Data[0].OpticalPausedUntil; until != nil {
		t.Errorf("optika nije našla promenu, pa ne čeka: %v", until)
	}
	queued := emails.QueuedEmails()
	if len(queued) != sent+1 || !strings.Contains(queued[len(queued)-1].Subject, "Bukva") {
		t.Fatalf("vlasnik dobija jedan mejl o promeni na parceli: %d", len(queued)-sent)
	}

	spring := series("s2", 5, day("2026-06-30"), cut, map[string][2]float64{"ndvi": {0.8, 0.3}, "nbr": {0.5, 0.1}})
	if err := observations.Save(ctx, p.ID, spring); err != nil {
		t.Fatal(err)
	}
	if n := evaluate(); n != 0 {
		t.Errorf("potvrda optikom nije nova promena, a nastalo je %d upozorenja", n)
	}
	list = as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
	if len(list.Data) != 1 || list.Data[0].Confidence != "high" || strings.Join(list.Data[0].Evidence, ",") != "optical,radar" {
		t.Fatalf("optika potvrđuje isto upozorenje: %+v", list.Data)
	}
	// Čeka se od prvog sumnjivog optičkog snimka (5. maj), ne od radarske potvrde iz januara.
	if until := list.Data[0].OpticalPausedUntil; until == nil || !until.Equal(day("2026-05-05").AddDate(0, 0, 395)) {
		t.Errorf("optika čeka ceo prozor osnovice: %v", until)
	}
	if len(emails.QueuedEmails()) != sent+1 {
		t.Errorf("potvrda ne šalje novi mejl")
	}

	if _, err := db.Exec(ctx, "delete from alerts; update parcels set created_at = '2026-07-01'"); err != nil {
		t.Fatal(err)
	}
	if n := evaluate(); n != 0 {
		t.Errorf("promena pre dodavanja parcele nije upozorenje, a nastalo je %d", n)
	}
}

// Upozorenje u dva nivoa (odluka 0017): prvi sumnjiv snimak je tiha moguća promena, bez mejla
// i van broja neodgovorenih. Čist snimak posle njega je odbacuje. Kad sledeći snimak potvrdi
// promenu, isti kandidat postaje upozorenje i tek tada ide mejl.
func TestAPossibleChangeWaitsQuietlyForConfirmation(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	as := owner(client, "kandidat@example.com")
	parcel := createParcel(t, as, "Grab", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	if _, err := db.Exec(ctx, "update users set email_verified_at = now(), first_check_notified_at = now(); update parcels set created_at = '2025-10-01'"); err != nil {
		t.Fatal(err)
	}
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcel.ID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	calm := map[string][2]float64{"ndvi": {0.8, 0.8}, "nbr": {0.5, 0.5}}
	if err := observations.Save(ctx, p.ID, series("s2", 5, day("2026-06-30"), time.Time{}, calm)); err != nil {
		t.Fatal(err)
	}
	sent := len(emails.QueuedEmails())
	shot := func(date string, ndvi, nbr float64) {
		t.Helper()
		var out []observations.Sample
		for index, v := range map[string]float64{"ndvi": ndvi, "nbr": nbr} {
			out = append(out, observations.Sample{Sensor: "s2", Acquired: day(date), Index: index, P50: &v, Pixels: 100, ValidFraction: 1, ResolutionM: 10})
		}
		if err := observations.Save(ctx, p.ID, out); err != nil {
			t.Fatal(err)
		}
		if _, err := alerts.Evaluate(ctx, "http://web.test", p.ID); err != nil {
			t.Fatal(err)
		}
	}
	only := func(status string) alertBody {
		t.Helper()
		list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
		var found []alertBody
		for _, a := range list.Data {
			if a.Status == status {
				found = append(found, a)
			}
		}
		if len(found) != 1 {
			t.Fatalf("očekivano jedno upozorenje %s: %+v", status, list.Data)
		}
		return found[0]
	}

	shot("2026-07-05", 0.3, 0.1)
	first := only("candidate")
	if list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList](); list.Meta.UnansweredCount != 0 || len(emails.QueuedEmails()) != sent {
		t.Fatalf("moguća promena je tiha: %d neodgovorenih, %d mejlova", list.Meta.UnansweredCount, len(emails.QueuedEmails())-sent)
	}

	shot("2026-07-10", 0.8, 0.5)
	if dismissed := only("dismissed"); dismissed.ID != first.ID {
		t.Errorf("čist snimak odbacuje istu moguću promenu: %s, a bila je %s", dismissed.ID, first.ID)
	}

	shot("2026-07-15", 0.3, 0.1)
	second := only("candidate")
	if second.ID == first.ID {
		t.Errorf("nov sumnjiv snimak posle čistog je nova moguća promena")
	}
	shot("2026-07-20", 0.3, 0.1)
	confirmed := only("confirmed")
	if confirmed.ID != second.ID || !confirmed.ObservedTo.Equal(day("2026-07-20")) {
		t.Errorf("potvrda pretvara istu moguću promenu u upozorenje do snimka potvrde: %+v, kandidat %s", confirmed, second.ID)
	}
	if list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList](); len(list.Data) != 2 || list.Meta.UnansweredCount != 1 {
		t.Errorf("odbačena i potvrđena, a bez odgovora samo potvrđena: %d, %+v", len(list.Data), list.Meta)
	}
	if len(emails.QueuedEmails()) != sent+1 {
		t.Errorf("tek potvrda šalje mejl: %d", len(emails.QueuedEmails())-sent)
	}

	shot("2026-07-20", 0.3, 0.1)
	if len(emails.QueuedEmails()) != sent+1 {
		t.Errorf("ponovljena obrada ne šalje novi mejl")
	}
}

// Nova granica daje nova merenja, pa ista seča može biti potvrđena na nekom susednom snimku.
// To je isto upozorenje, bez drugog mejla. Seča posle poslednjeg čistog snimka je nova promena,
// i kad je blizu stare.
func TestTheSameChangeAfterANewBoundaryIsNotAlertedTwice(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	as := owner(client, "ista-seca@example.com")
	parcel := createParcel(t, as, "Jasen", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	if _, err := db.Exec(ctx, "update users set email_verified_at = now(), first_check_notified_at = now(); update parcels set created_at = '2025-10-01'"); err != nil {
		t.Fatal(err)
	}
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcel.ID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	sent := len(emails.QueuedEmails())
	measured := func(cut string, wantAlerts int) {
		t.Helper()
		if _, err := db.Exec(ctx, "delete from observations"); err != nil {
			t.Fatal(err)
		}
		optics := series("s2", 5, day("2026-08-30"), day(cut), map[string][2]float64{"ndvi": {0.8, 0.3}, "nbr": {0.5, 0.1}})
		if err := observations.Save(ctx, p.ID, optics); err != nil {
			t.Fatal(err)
		}
		if _, err := alerts.Evaluate(ctx, "http://web.test", p.ID); err != nil {
			t.Fatal(err)
		}
		list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
		if mails := len(emails.QueuedEmails()) - sent; len(list.Data) != wantAlerts || mails != wantAlerts {
			t.Errorf("seča %s: %d upozorenja i %d mejlova, a treba po %d", cut, len(list.Data), mails, wantAlerts)
		}
	}
	measured("2026-06-10", 1)
	measured("2026-06-15", 1)
	measured("2026-08-10", 2)
}
