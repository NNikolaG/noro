package feature_test

import (
	"errors"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/mailtest"
	"go.laravel.com/model"

	"app/billing"
	"app/models"
	"app/tests"
)

type planBody struct {
	Plan struct {
		Code string `json:"code"`
		Name string `json:"name"`
	} `json:"plan"`
	Limits struct {
		Parcels *int     `json:"parcels"`
		AreaHa  *float64 `json:"area_ha"`
	} `json:"limits"`
	Monitoring struct {
		Radar        bool `json:"radar"`
		IntervalDays int  `json:"interval_days"`
	} `json:"monitoring"`
	Usage struct {
		Parcels int     `json:"parcels"`
		AreaHa  float64 `json:"area_ha"`
	} `json:"usage"`
	EndsAt     *time.Time `json:"ends_at"`
	Source     *string    `json:"source"`
	Renews     bool       `json:"renews"`
	TrialOffer *struct {
		Days   int `json:"days"`
		Limits struct {
			AreaHa *float64 `json:"area_ha"`
		} `json:"limits"`
	} `json:"trial_offer"`
}

func sourceOf(p planBody) string {
	if p.Source == nil {
		return "null"
	}

	return *p.Source
}

func myPlan(as *laraveltest.Client) planBody {
	return as.Get("/v1/me/plan").AssertOK().JSON[planBody]()
}

// Besplatan paket pokriva jednu parcelu do 10 ha. Veći paket diže ograničenja, a kad
// pretplata istekne, parcele ostaju: mogu da se preimenuju, smanje i obrišu, ali ne i da rastu.
func TestPlanLimitsComeFromThePlanAndOutliveTheSubscription(t *testing.T) {
	client := tests.New(t)
	as := freeOwner(client, "paket@example.com")

	free := myPlan(as)
	if free.Plan.Code != "free" || free.Plan.Name != "Besplatno" || free.Limits.Parcels == nil || *free.Limits.Parcels != 1 ||
		free.Limits.AreaHa == nil || *free.Limits.AreaHa != 10 || free.Usage.Parcels != 0 || free.EndsAt != nil ||
		free.Source != nil || free.Renews {
		t.Fatalf("nov nalog mora imati besplatan paket: %+v", free)
	}

	small := createParcel(t, as, "Mala", rectangle(19.84, 45.15, 0.002, 0.002))
	second := as.PostJSON("/v1/parcels", map[string]any{"name": "Druga", "land_type": "forest", "geometry": rectangle(19.90, 45.15, 0.002, 0.002)})
	if p := assertProblem(t, second, http.StatusForbidden, "plan-limit-exceeded"); p.Detail != "Paket Besplatno pokriva najviše 1 parcelu." {
		t.Errorf("detalj je %q", p.Detail)
	}
	bigger := as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.005, 0.003)})
	if p := assertProblem(t, bigger, http.StatusForbidden, "plan-limit-exceeded"); p.Detail == "" {
		t.Error("veća granica od paketa mora reći koliko paket pokriva")
	}

	until := time.Now().AddDate(1, 0, 0).Format(time.DateOnly)
	client.Command("billing:grant --email=paket@example.com --plan=cuvar --until=" + until).AssertSuccessful()
	cuvar := myPlan(as)
	if cuvar.Plan.Code != "cuvar" || cuvar.Limits.Parcels != nil || *cuvar.Limits.AreaHa != 50 || cuvar.EndsAt == nil ||
		cuvar.EndsAt.Format(time.DateOnly) != time.Now().AddDate(1, 0, 1).UTC().Format(time.DateOnly) ||
		sourceOf(cuvar) != "manual" || cuvar.Renews {
		t.Fatalf("dodeljen Čuvar je bez ograničenja broja parcela, do 50 ha, do kraja dana --until, bez obnavljanja: %+v", cuvar)
	}
	// Ponuda pre kupovine (bez prijave) mora da obeća isto što kupac posle dobije.
	offered := client.Get("/v1/plans").AssertOK().JSON[struct {
		Data []planBody `json:"data"`
	}]().Data
	if i := slices.IndexFunc(offered, func(p planBody) bool { return p.Plan.Code == "cuvar" }); i < 0 ||
		offered[i].Plan != cuvar.Plan || *offered[i].Limits.AreaHa != *cuvar.Limits.AreaHa ||
		offered[i].Limits.Parcels != nil || offered[i].Monitoring != cuvar.Monitoring {
		t.Errorf("ponuda se ne slaže sa dodeljenim paketom: %+v", offered)
	}
	createParcel(t, as, "Druga", rectangle(19.90, 45.15, 0.002, 0.002))
	tooBig := as.PostJSON("/v1/parcels", map[string]any{"name": "Velika", "land_type": "forest", "geometry": rectangle(19.95, 45.15, 0.01, 0.006)})
	assertProblem(t, tooBig, http.StatusForbidden, "plan-limit-exceeded")
	if got := myPlan(as).Usage; got.Parcels != 2 || got.AreaHa < 6 || got.AreaHa > 8 {
		t.Errorf("odbijena parcela ne sme da ostane: %+v", got)
	}

	// Preklopljene pretplate (veb i prodavnica aplikacija): važi bolji paket.
	client.Command("billing:grant --email=paket@example.com --plan=imanje --until=" + until).AssertSuccessful()
	if got := myPlan(as).Plan.Code; got != "imanje" {
		t.Errorf("od dve pretplate mora važiti bolji paket, a važi %s", got)
	}

	if _, err := db.Exec(client.Context(), "update subscriptions set starts_at = now() - interval '2 days', ends_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	expired := myPlan(as)
	if expired.Plan.Code != "free" || expired.Usage.Parcels != 2 {
		t.Fatalf("posle isteka važi besplatan paket, a parcele ostaju: %+v", expired)
	}
	as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"name": "Preimenovana"}).AssertOK()
	as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.001, 0.002)}).AssertOK()
	grow := as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.002, 0.002)})
	assertProblem(t, grow, http.StatusForbidden, "plan-limit-exceeded")
	as.Delete("/v1/parcels/" + small.ID).AssertNoContent()
}

// Potvrda emaila daje 30 dana paketa Čuvar; posle toga važi besplatan paket.
func TestConfirmingTheEmailStartsTheTrial(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "proba@example.com", "android")
	as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
	if got := myPlan(as).Plan.Code; got != "free" {
		t.Fatalf("pre potvrde emaila paket je besplatan, a ne %s", got)
	}
	if offer := myPlan(as).TrialOffer; offer == nil || offer.Days != 30 || *offer.Limits.AreaHa != 50 {
		t.Errorf("pre potvrde emaila ponuda je 30 dana i 50 ha: %+v", offer)
	}

	client.NewBrowser().PostJSON("/v1/auth/email/verify", map[string]any{"token": lastEmailToken(t, emails)}).AssertNoContent()

	trial := myPlan(as)
	if trial.Plan.Code != "cuvar" || trial.EndsAt == nil || sourceOf(trial) != "trial" || trial.Renews {
		t.Fatalf("posle potvrde važi Čuvar sa krajem probnog perioda: %+v", trial)
	}
	if days := time.Until(*trial.EndsAt).Hours() / 24; days < 29.9 || days > 30 {
		t.Fatalf("posle potvrde važi Čuvar 30 dana: %+v", trial)
	}
	if _, err := db.Exec(client.Context(), "update subscriptions set starts_at = now() - interval '31 days', ends_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	if got := myPlan(as); got.Plan.Code != "free" || got.EndsAt != nil || got.TrialOffer != nil {
		t.Errorf("posle probnog perioda važi besplatan paket: %+v", got)
	}
}

func monitoring(t *testing.T, as *laraveltest.Client, id string) string {
	t.Helper()
	p := as.Get("/v1/parcels/" + id).AssertOK().JSON[parcelBody]()
	if p.MonitoringPausedBy == nil {
		return p.MonitoringStatus
	}

	return p.MonitoringStatus + " (" + *p.MonitoringPausedBy + ")"
}

// Kad probni period istekne, prati se ono što staje u besplatan paket (najstarija parcela), a
// ostale parcele se pauziraju i korisnik dobija mejl. Korisnik bira koju parcelu pratimo, a
// veći paket nastavlja parcele koje je pauzirao paket, ali ne i one koje je pauzirao korisnik.
func TestMonitoringShrinksToThePlanAndTheUserChoosesWhatStays(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "istek@example.com", "ios")
	as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
	client.NewBrowser().PostJSON("/v1/auth/email/verify", map[string]any{"token": lastEmailToken(t, emails)}).AssertNoContent()

	oldest := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.002, 0.002))
	middle := createParcel(t, as, "Cer", rectangle(19.88, 45.15, 0.003, 0.003))
	newest := createParcel(t, as, "Abonos", rectangle(19.92, 45.15, 0.002, 0.002))

	if _, err := db.Exec(client.Context(), "update subscriptions set starts_at = now() - interval '31 days', ends_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	if err := billing.FitAllMonitoring(client.Context()); err != nil {
		t.Fatal(err)
	}

	want := map[string]string{oldest.ID: "active", middle.ID: "paused (plan)", newest.ID: "paused (plan)"}
	for id, w := range want {
		if got := monitoring(t, as, id); got != w {
			t.Errorf("parcela %s: nadzor %q, očekivano %q", id, got, w)
		}
	}
	queued := emails.QueuedEmails()
	last := queued[len(queued)-1]
	if !strings.Contains(last.Text, "- Abonos\n- Cer\n") || !strings.Contains(last.Text, "najviše 1 parcelu do 10 ha ukupno") {
		t.Errorf("mejl mora nabrojati pauzirane parcele i reći šta paket pokriva:\n%s", last.Text)
	}

	// Korisnik umesto najstarije bira najnoviju; treća ne staje.
	as.PatchJSON("/v1/parcels/"+oldest.ID, map[string]any{"monitoring_status": "paused"}).AssertOK()
	as.PatchJSON("/v1/parcels/"+newest.ID, map[string]any{"monitoring_status": "active"}).AssertOK()
	assertProblem(t, as.PatchJSON("/v1/parcels/"+middle.ID, map[string]any{"monitoring_status": "active"}), http.StatusForbidden, "plan-limit-exceeded")

	sent := len(emails.QueuedEmails())
	if err := billing.FitAllMonitoring(client.Context()); err != nil {
		t.Fatal(err)
	}
	if got := monitoring(t, as, newest.ID); got != "active" || len(emails.QueuedEmails()) != sent {
		t.Errorf("raspored ne sme da poništi izbor korisnika ni da šalje nov mejl: %q", got)
	}

	client.Command("billing:grant --email=istek@example.com --plan=cuvar").AssertSuccessful()
	want = map[string]string{oldest.ID: "paused (user)", middle.ID: "active", newest.ID: "active"}
	for id, w := range want {
		if got := monitoring(t, as, id); got != w {
			t.Errorf("posle većeg paketa parcela %s: nadzor %q, očekivano %q", id, got, w)
		}
	}
}

// Podsetnik pre kraja probnog perioda stiže jednom, u poslednjih pet dana, i kaže šta se menja za
// parcele koje korisnik prati. Ko je već kupio paket ne dobija ga, ni kad mu plaćeni mesec
// ističe pre probe, jer se obnavlja; ko je kupovinu otkazao, dobija ga.
func TestTheTrialEndingIsAnnouncedOnceToThoseWhoWouldLoseThePlan(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	storeProducts(t, client)
	endTrialIn := func(email, interval string) {
		t.Helper()
		if _, err := db.Exec(client.Context(), `update subscriptions set ends_at = now() + ?::interval
			where source = 'trial' and user_id = (select id from users where email = ?)`, interval, email); err != nil {
			t.Fatal(err)
		}
	}
	reminders := func() map[string]string {
		t.Helper()
		if err := billing.NotifyTrialsEnding(client.Context(), "https://noro.test"); err != nil {
			t.Fatal(err)
		}
		got := map[string]string{}
		for _, m := range emails.QueuedEmails() {
			if strings.Contains(m.Subject, "probni period ističe") {
				if _, twice := got[m.To[0].Email]; twice {
					t.Errorf("drugi podsetnik za %s", m.To[0].Email)
				}
				got[m.To[0].Email] = m.Text
			}
		}

		return got
	}
	for _, email := range []string{"vise@example.com", "mala@example.com", "kupac@example.com", "otkazao@example.com"} {
		s := register(client, email, "ios")
		client.NewBrowser().PostJSON("/v1/auth/email/verify", map[string]any{"token": lastEmailToken(t, emails)}).AssertNoContent()
		as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
		createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.002, 0.002))
		if email == "vise@example.com" {
			createParcel(t, as, "Cer", rectangle(19.88, 45.15, 0.003, 0.003))
		}
		endTrialIn(email, "6 days")
	}
	for email, status := range map[string]string{"kupac@example.com": "active", "otkazao@example.com": "canceled"} {
		user := userByEmail(t, client, email)
		ends := time.Now().AddDate(0, 0, 2)
		if err := billing.Record(client.Context(), &user, billing.Event{Source: "paddle", ExternalID: "sub_" + status, ProductID: "pri_cuvar",
			Status: status, StartsAt: time.Now().AddDate(0, 0, -28), EndsAt: &ends, OccurredAt: time.Now()}); err != nil {
			t.Fatal(err)
		}
	}
	if got := reminders(); len(got) != 0 {
		t.Fatalf("šest dana pre kraja je rano: %v", got)
	}

	for _, email := range []string{"vise@example.com", "mala@example.com", "kupac@example.com", "otkazao@example.com"} {
		endTrialIn(email, "4 days")
	}
	reminders()
	got := reminders()
	if len(got) != 3 || got["kupac@example.com"] != "" || got["otkazao@example.com"] == "" {
		t.Fatalf("podsetnik ide svima osim kupcu: %v", got)
	}
	more, one := got["vise@example.com"], got["mala@example.com"]
	if !strings.Contains(more, "Sada pratimo 2 parcele") || !strings.Contains(more, "https://noro.test/account/plan") {
		t.Errorf("ko prelazi besplatan paket mora znati da se praćenje pauzira:\n%s", more)
	}
	if strings.Contains(one, "pauzirano") || !strings.Contains(one, "od oktobra do aprila") {
		t.Errorf("kome parcela staje gubi samo radar:\n%s", one)
	}
	t.Log(more)
}

func userByEmail(t *testing.T, client *laraveltest.Client, email string) models.User {
	t.Helper()
	user, err := model.Query[models.User]().WhereEq("email", email).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}

	return user
}

func storeProducts(t *testing.T, client *laraveltest.Client) {
	t.Helper()
	for _, p := range [][3]string{
		{"app_store", "cuvar", "noro.cuvar.yearly"},
		{"app_store", "imanje", "noro.imanje.yearly"},
		{"paddle", "cuvar", "pri_cuvar"},
	} {
		if err := billing.LinkProduct(client.Context(), p[0], p[1], p[2]); err != nil {
			t.Fatal(err)
		}
	}
}

// Pretplata iz prodavnice prati ono što javlja izvor: obnavlja se dok nije otkazana, promena
// paketa menja istu pretplatu, a vraćen novac je odmah završava i nadzor se svodi na besplatan
// paket. Ponovljen i zakasneo događaj ne menjaju ništa.
func TestAStoreSubscriptionFollowsWhatTheSourceReports(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	storeProducts(t, client)
	as := freeOwner(client, "kupac@example.com")
	user := userByEmail(t, client, "kupac@example.com")
	ctx := client.Context()

	start := time.Now().Add(-time.Minute)
	yearEnd := start.AddDate(1, 0, 0)
	event := func(product, status string, at time.Duration) billing.Event {
		return billing.Event{Source: "app_store", ExternalID: "2000000123", ProductID: product, Status: status,
			StartsAt: start, EndsAt: &yearEnd, OccurredAt: start.Add(at)}
	}

	if err := billing.Record(ctx, &user, event("noro.nepoznat", "active", 0)); !errors.Is(err, billing.ErrUnknownProduct) {
		t.Fatalf("nepoznat proizvod mora biti greška, a ne %v", err)
	}
	client.AssertDatabaseCount("subscriptions", 0)

	if err := billing.Record(ctx, &user, event("noro.cuvar.yearly", "active", 0)); err != nil {
		t.Fatal(err)
	}
	if got := myPlan(as); got.Plan.Code != "cuvar" || sourceOf(got) != "app_store" || !got.Renews ||
		got.EndsAt == nil || !got.EndsAt.Equal(yearEnd.Truncate(time.Microsecond)) {
		t.Fatalf("kupljen Čuvar važi do kraja perioda i obnavlja se: %+v", got)
	}
	createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.002, 0.002))
	createParcel(t, as, "Cer", rectangle(19.88, 45.15, 0.003, 0.003))

	if err := billing.Record(ctx, &user, event("noro.cuvar.yearly", "canceled", 2*time.Hour)); err != nil {
		t.Fatal(err)
	}
	for _, late := range []billing.Event{event("noro.cuvar.yearly", "canceled", 2*time.Hour), event("noro.cuvar.yearly", "active", time.Hour)} {
		if err := billing.Record(ctx, &user, late); err != nil {
			t.Fatalf("zakasneo ili ponovljen događaj nije greška: %v", err)
		}
	}
	if got := myPlan(as); got.Plan.Code != "cuvar" || got.Renews {
		t.Fatalf("otkazan Čuvar važi do kraja perioda i ne obnavlja se, a stariji događaj to ne menja: %+v", got)
	}

	if err := billing.Record(ctx, &user, event("noro.imanje.yearly", "active", 3*time.Hour)); err != nil {
		t.Fatal(err)
	}
	if got := myPlan(as); got.Plan.Code != "imanje" || !got.Renews {
		t.Fatalf("prelazak na Imanje u prodavnici menja paket: %+v", got)
	}
	client.AssertDatabaseCount("subscriptions", 1)

	if err := billing.Record(ctx, &user, event("noro.imanje.yearly", "refunded", 4*time.Hour)); err != nil {
		t.Fatal(err)
	}
	if got := myPlan(as); got.Plan.Code != "free" || got.Source != nil || got.Renews || got.Usage.Parcels != 1 {
		t.Fatalf("vraćen novac odmah vraća besplatan paket i pauzira ono što ne staje: %+v", got)
	}
	if queued := emails.QueuedEmails(); len(queued) == 0 || !strings.Contains(queued[len(queued)-1].Text, "- Cer\n") {
		t.Error("posle vraćenog novca korisnik dobija mejl sa pauziranim parcelama")
	}

	webEnd := time.Now().AddDate(0, 1, 0)
	web := billing.Event{Source: "paddle", ExternalID: "sub_01", ProductID: "pri_cuvar", Status: "active",
		StartsAt: time.Now().Add(-time.Minute), EndsAt: &webEnd, OccurredAt: time.Now()}
	if err := billing.Record(ctx, &user, web); err != nil {
		t.Fatal(err)
	}
	if got := myPlan(as); got.Plan.Code != "cuvar" || sourceOf(got) != "web" || !got.Renews || got.Usage.Parcels != 2 {
		t.Fatalf("pretplata sa veba se klijentima prikazuje kao web i nastavlja pauzirane parcele: %+v", got)
	}
}

// Ista kupovina iz prodavnice ne otključava drugi nalog: pretplata ostaje nalogu koji ju je kupio.
func TestAStorePurchaseStaysWithTheAccountThatBoughtIt(t *testing.T) {
	client := tests.New(t)
	storeProducts(t, client)
	buyer := freeOwner(client, "prvi@example.com")
	other := freeOwner(client, "drugi@example.com")
	buyerUser := userByEmail(t, client, "prvi@example.com")
	otherUser := userByEmail(t, client, "drugi@example.com")

	end := time.Now().AddDate(1, 0, 0)
	purchase := billing.Event{Source: "app_store", ExternalID: "2000000456", ProductID: "noro.cuvar.yearly", Status: "active",
		StartsAt: time.Now().Add(-time.Minute), EndsAt: &end, OccurredAt: time.Now()}
	if err := billing.Record(client.Context(), &buyerUser, purchase); err != nil {
		t.Fatal(err)
	}

	purchase.OccurredAt = purchase.OccurredAt.Add(time.Hour)
	if err := billing.Record(client.Context(), &otherUser, purchase); !errors.Is(err, billing.ErrOwnedByOther) {
		t.Fatalf("ista kupovina za drugi nalog mora biti greška, a ne %v", err)
	}
	if got := myPlan(buyer).Plan.Code; got != "cuvar" {
		t.Errorf("kupac zadržava Čuvar, a ima %s", got)
	}
	if got := myPlan(other).Plan.Code; got != "free" {
		t.Errorf("drugi nalog ostaje na besplatnom paketu, a ima %s", got)
	}
}
