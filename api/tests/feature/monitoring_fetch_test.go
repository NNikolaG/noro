package feature_test

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/queuetest"

	"app/alerts"
	"app/jobs"
	"app/observations"
	"app/services"
	"app/sources/cdse"
	"app/tests"
)

// Nadzor: isključen ne radi ništa; uključen samo za izabrane naloge ne dira ostale; parcelu
// stavlja u red jednom po intervalu, posao
// preuzima istoriju od 1. januara pre dve godine za sva tri senzora i beleži potrošnju, sledeće
// preuzimanje traži samo nove dane, a kad je mesečna granica dostignuta, ne šalje se ništa.
func TestMonitoringFetchesFromCDSEWithinTheMonthlyQuota(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
	s2, err := os.ReadFile("../../sources/cdse/testdata/statistics-s2.json")
	if err != nil {
		t.Fatal(err)
	}
	s1, err := os.ReadFile("../../sources/cdse/testdata/statistics-s1-desc.json")
	if err != nil {
		t.Fatal(err)
	}
	api := httpclienttest.New(client).
		Respond("identity.dataspace.copernicus.eu/*", httpclienttest.JSON(map[string]any{"access_token": "probni", "expires_in": 3600})).
		Respond("sh.dataspace.copernicus.eu/statistics/v1", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
			body := s1
			if strings.Contains(string(req.Body), "sentinel-2-l2a") {
				body = s2
			}
			return httpclienttest.Text(string(body)).WithHeader("Content-Type", "application/json").WithHeader("x-processingunits-spent", "0.5")
		})).
		PreventStrayRequests()
	as := owner(client, "satelit@example.com")
	parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	monitoring := &services.From(ctx).Monitoring

	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	queued.AssertNothingPushed()

	monitoring.Enabled = true
	monitoring.Source = &cdse.Client{ID: "id", Secret: "tajna", MonthlyRequests: 100, MonthlyPU: 100}
	monitoring.OnlyEmails = []string{"neko.drugi@example.com"}
	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	queued.AssertNothingPushed()
	monitoring.OnlyEmails = []string{"neko.drugi@example.com", "satelit@example.com"}
	for range 2 {
		if err := jobs.DispatchMonitoring(ctx); err != nil {
			t.Fatal(err)
		}
	}
	pushed := queued.Pushed[jobs.MonitorParcel]()
	if len(pushed) != 1 {
		t.Fatalf("parcela ide u red jednom po intervalu, a stavljena je %d puta", len(pushed))
	}

	statistics := func() []*httpclienttest.Request {
		var out []*httpclienttest.Request
		for _, r := range api.Sent() {
			if strings.Contains(r.URL, "/statistics/v1") {
				out = append(out, r)
			}
		}
		return out
	}
	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	first := statistics()
	if len(first) != 9 {
		t.Fatalf("nova parcela: tri godine za tri senzora, a poslato je %d zahteva", len(first))
	}
	body := string(first[0].Body)
	for _, want := range []string{`"crs":"http://www.opengis.net/def/crs/EPSG/0/32634"`, `"resx":10`, `"from":"2024-01-01T00:00:00Z"`, `"k":[2,5,10,25,50,75,90]`} {
		if !strings.Contains(body, want) {
			t.Errorf("zahtev nema %s:\n%.600s", want, body)
		}
	}
	if !strings.Contains(string(first[len(first)-1].Body), `"orbitDirection":"DESCENDING"`) {
		t.Errorf("radar se traži posebno po prolazu")
	}
	type counts struct{ S2, Radar, Requests int }
	got, err := db.SelectOne[counts](ctx, `select
		(select count(*) from observations where sensor = 's2') as s2,
		(select count(*) from observations where sensor <> 's2') as radar,
		(select requests from source_usage) as requests`)
	if err != nil {
		t.Fatal(err)
	}
	if got != (counts{S2: 32, Radar: 20, Requests: 9}) {
		t.Errorf("merenja i potrošnja: %+v", got)
	}

	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(statistics()) - len(first); n != 3 {
		t.Errorf("dopuna traži samo tekuću godinu za tri senzora, a poslato je %d zahteva", n)
	}

	as.PatchJSON("/v1/parcels/"+parcel.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.004, 0.003)}).AssertOK()
	before := len(statistics())
	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(statistics()) - before; n != 9 {
		t.Errorf("nova granica traži merenja ispočetka, a poslato je %d zahteva", n)
	}

	monitoring.Source = &cdse.Client{ID: "id", Secret: "tajna", MonthlyRequests: 21, MonthlyPU: 100}
	sent := len(api.Sent())
	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if len(api.Sent()) != sent {
		t.Errorf("posle mesečne granice ne sme da ode nijedan zahtev")
	}
}

// Besplatan paket meri samo optiku jednom nedeljno. Kad vlasnik pređe na plaćeni paket, parcela
// odmah ide na red i dobija celu radarsku istoriju, a posle toga se meri na 3 dana. Kad paket
// istekne, radar staje, osim dok ne razreši moguću promenu koju je sam otvorio.
func TestThePlanDecidesWhatIsMeasuredAndHowOften(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
	as := freeOwner(client, "besplatan@example.com")
	createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.002, 0.002))
	ctx := client.Context()
	source := &recordingSource{}
	monitoring := &services.From(ctx).Monitoring
	monitoring.Enabled = true
	monitoring.Source = source

	exec := func(query string) {
		t.Helper()
		if _, err := db.Exec(ctx, query); err != nil {
			t.Fatal(err)
		}
	}
	queuedAfter := func(days int) bool {
		t.Helper()
		before := len(queued.Pushed[jobs.MonitorParcel]())
		exec(fmt.Sprintf("update parcels set observations_queued_at = now() - interval '%d days'", days))
		if err := jobs.DispatchMonitoring(ctx); err != nil {
			t.Fatal(err)
		}
		return len(queued.Pushed[jobs.MonitorParcel]()) > before
	}
	// run dopunjuje merenja i vraća od kog dana je tražen svaki senzor.
	run := func() map[string]string {
		t.Helper()
		source.from = map[string]string{}
		if err := queued.Pushed[jobs.MonitorParcel]()[0].Job.Handle(ctx); err != nil {
			t.Fatal(err)
		}
		return source.from
	}

	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	if len(queued.Pushed[jobs.MonitorParcel]()) != 1 {
		t.Fatal("nova parcela ide na red odmah")
	}
	if got := myPlan(as).Monitoring; got.Radar || got.IntervalDays != 7 {
		t.Errorf("besplatan paket: %+v", got)
	}
	history := fmt.Sprintf("%d-01-01", time.Now().UTC().Year()-2)
	if got := run(); len(got) != 1 || got["s2"] != history {
		t.Errorf("besplatan paket meri samo optiku, a traženo je %v", got)
	}
	if queuedAfter(4) || !queuedAfter(8) {
		t.Error("besplatan paket se dopunjuje jednom nedeljno")
	}

	client.Command("billing:grant --plan=cuvar --email=besplatan@example.com").AssertSuccessful()
	if got := myPlan(as).Monitoring; !got.Radar || got.IntervalDays != 3 {
		t.Errorf("Čuvar: %+v", got)
	}
	before := len(queued.Pushed[jobs.MonitorParcel]())
	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	if len(queued.Pushed[jobs.MonitorParcel]()) != before+1 {
		t.Error("posle prelaska na plaćeni paket parcela ne čeka redovan termin")
	}
	if got := run(); len(got) != 3 || got["s1-asc"] != history || got["s1-desc"] != history || got["s2"] == history {
		t.Errorf("radar dobija celu istoriju, a optika samo dopunu; traženo je %v", got)
	}
	if queuedAfter(2) || !queuedAfter(4) {
		t.Error("Čuvar se dopunjuje na 3 dana")
	}

	exec("update subscriptions set starts_at = now() - interval '2 days', ends_at = now() - interval '1 day'")
	exec(`insert into alerts (parcel_id, kind, status, confidence, optical, radar, zone, geometry, position, observed_from, observed_to)
		select id, 'vegetation_loss', 'candidate', 'low', false, true, 'parcel', geometry, 'center', now(), now() from parcels`)
	if got := run(); len(got) != 3 {
		t.Errorf("otvorena moguća promena sa radara traži radar i posle isteka paketa; traženo je %v", got)
	}
	// Lažni izvor nema sumnjivih snimaka, pa je detektor odbacio moguću promenu.
	if got := run(); len(got) != 1 {
		t.Errorf("posle razrešenja se meri samo optika; traženo je %v", got)
	}
}

// Nova parcela ide u red čim je sačuvana, a raspored je posle toga ne uzima ponovo. Četvrta u
// istom satu čeka raspored, da dodavanje i brisanje parcela ne troši kvotu.
func TestANewParcelIsCheckedRightAway(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
	as := owner(client, "odmah@example.com")
	ctx := client.Context()
	monitoring := &services.From(ctx).Monitoring
	createParcel(t, as, "Pre nadzora", rectangle(19.80, 45.15, 0.002, 0.002))
	queued.AssertNothingPushed()

	monitoring.Enabled = true
	monitoring.Source = &recordingSource{}
	for i := range 4 {
		createParcel(t, as, fmt.Sprintf("Parcela %d", i), rectangle(19.84+float64(i)*0.01, 45.15, 0.002, 0.002))
	}
	if n := len(queued.Pushed[jobs.MonitorParcel]()); n != 3 {
		t.Fatalf("tri nove parcele idu odmah, a stavljeno ih je %d", n)
	}
	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(queued.Pushed[jobs.MonitorParcel]()); n != 5 {
		t.Errorf("raspored uzima samo dve koje su čekale, ukupno 5, a stavljeno ih je %d", n)
	}
}

// Spisak parcela kaže za svaku kad je pregledana i da li je zakačena. Kačenje pamti prvo vreme, ne
// menja vreme izmene ni granice i ne pokreće pregled, ni za pauziranu parcelu.
func TestTheListTellsWhatIsPinnedAndChecked(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
	as := owner(client, "kacenje@example.com")
	ctx := client.Context()
	monitoring := &services.From(ctx).Monitoring
	type row struct {
		ID       string     `json:"id"`
		Name     string     `json:"name"`
		PinnedAt *time.Time `json:"pinned_at"`
		Check    struct {
			Status    string     `json:"status"`
			CheckedAt *time.Time `json:"checked_at"`
		} `json:"check"`
		GeometryUpdatedAt time.Time `json:"geometry_updated_at"`
		UpdatedAt         time.Time `json:"updated_at"`
	}
	list := func() map[string]row {
		t.Helper()
		out := map[string]row{}
		for _, p := range as.Get("/v1/parcels").AssertOK().JSON[struct {
			Data []row `json:"data"`
		}]().Data {
			out[p.Name] = p
		}
		return out
	}
	createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.002, 0.002))
	createParcel(t, as, "Cer", rectangle(19.88, 45.15, 0.002, 0.002))
	createParcel(t, as, "Hrast", rectangle(19.92, 45.15, 0.002, 0.002))
	if _, err := db.Exec(ctx, `
		insert into parcel_checks (parcel_id, images, first_image, last_image, compared_from)
		select id, 9, '2025-05-01', '2026-09-01', case when name = 'Bukva' then '2026-05-01'::date end
		from parcels where name in ('Bukva', 'Cer')`); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, "update parcels set updated_at = now() - interval '1 day', geometry_updated_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	before := list()
	for name, want := range map[string]string{"Bukva": "completed", "Cer": "insufficient", "Hrast": "pending"} {
		if got := before[name]; got.Check.Status != want || (got.Check.CheckedAt == nil) != (want == "pending") || got.PinnedAt != nil {
			t.Errorf("%s: očekivano %s, a dobijeno %+v", name, want, got)
		}
	}

	monitoring.Enabled = true
	monitoring.Source = &recordingSource{}
	bukva := "/v1/parcels/" + before["Bukva"].ID
	as.PatchJSON(bukva, map[string]any{"monitoring_status": "paused"}).AssertOK()
	paused := list()["Bukva"]
	as.PatchJSON(bukva, map[string]any{"pinned": true}).AssertOK()
	if _, err := db.Exec(ctx, "update parcels set pinned_at = pinned_at - interval '1 hour' where pinned_at is not null"); err != nil {
		t.Fatal(err)
	}
	first := list()["Bukva"]
	as.PatchJSON(bukva, map[string]any{"pinned": true}).AssertOK()
	again := list()["Bukva"]
	if first.PinnedAt == nil || again.PinnedAt == nil || !again.PinnedAt.Equal(*first.PinnedAt) {
		t.Errorf("ponovljeno kačenje čuva prvo vreme: %v, %v", first.PinnedAt, again.PinnedAt)
	}
	if !again.UpdatedAt.Equal(paused.UpdatedAt) || !again.GeometryUpdatedAt.Equal(paused.GeometryUpdatedAt) || list()["Cer"].PinnedAt != nil {
		t.Errorf("kačenje menja samo pinned_at te parcele: %+v, pre %+v", again, paused)
	}
	as.PatchJSON(bukva, map[string]any{"name": "Bukva"}).AssertOK()
	if list()["Bukva"].PinnedAt == nil {
		t.Error("izmena bez pinned ne otkačinje parcelu")
	}
	as.PatchJSON(bukva, map[string]any{"pinned": false}).AssertOK()
	if list()["Bukva"].PinnedAt != nil {
		t.Error("parcela je otkačena")
	}
	queued.AssertNothingPushed()
}

// Nova granica ne čeka redovan termin, a izmena imena ne pokreće ništa. Merenja stare granice
// se ne ocenjuju kao da su za novu.
func TestANewBoundaryIsCheckedRightAway(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
	as := owner(client, "granica@example.com")
	ctx := client.Context()
	monitoring := &services.From(ctx).Monitoring
	monitoring.Enabled = true
	monitoring.Source = &recordingSource{from: map[string]string{}}
	parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	jobsNow := func() int { return len(queued.Pushed[jobs.MonitorParcel]()) }
	checkedAt := func() *time.Time {
		t.Helper()
		type body struct {
			CheckedAt *time.Time `json:"checked_at"`
		}
		return as.GetJSON("/v1/parcels/" + parcel.ID + "/check").AssertOK().JSON[body]().CheckedAt
	}
	job := queued.Pushed[jobs.MonitorParcel]()[0].Job
	if err := job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	// U testu je now() isto do kraja, pa se prvi pregled pomera unazad.
	if _, err := db.Exec(ctx, "update parcel_checks set updated_at = updated_at - interval '1 hour'"); err != nil {
		t.Fatal(err)
	}
	first := checkedAt()
	if first == nil {
		t.Fatal("prvi pregled je završen")
	}

	as.PatchJSON("/v1/parcels/"+parcel.ID, map[string]any{"name": "Stara bukva"}).AssertOK()
	if jobsNow() != 1 {
		t.Errorf("novo ime ne pokreće pregled")
	}
	as.PatchJSON("/v1/parcels/"+parcel.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.004, 0.003)}).AssertOK()
	if jobsNow() != 2 {
		t.Fatalf("nova granica ide u red odmah, a poslova je %d", jobsNow())
	}

	id, err := db.SelectOne[int64](ctx, "select id from parcels")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := alerts.Evaluate(ctx, "http://web.test", id); err != nil {
		t.Fatal(err)
	}
	if !checkedAt().Equal(*first) {
		t.Error("merenja stare granice nisu pregled nove")
	}
	if err := job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if !checkedAt().After(*first) {
		t.Error("posle novih merenja pregled važi za novu granicu")
	}
}

// Vlasnik ispravi granicu dok prvi pregled još preuzima snimke. Merenja stare površine ne smeju
// da ostanu ni kad stari posao pukne na pola, ni kad se preklopi sa poslom za novu granicu.
func TestABoundaryChangedDuringTheFetchDoesNotMixMeasurements(t *testing.T) {
	for name, overlap := range map[string]bool{"stari posao pukne": false, "poslovi se preklope": true} {
		t.Run(name, func(t *testing.T) {
			client := tests.New(t)
			queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
			as := owner(client, "usred@example.com")
			ctx := client.Context()
			source := &interruptedSource{recordingSource: recordingSource{from: map[string]string{}}}
			monitoring := &services.From(ctx).Monitoring
			monitoring.Enabled = true
			monitoring.Source = source
			parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
			job := queued.Pushed[jobs.MonitorParcel]()[0].Job
			forNewBoundary := func() {
				t.Helper()
				source.from = map[string]string{}
				if err := job.Handle(ctx); err != nil {
					t.Fatal(err)
				}
			}
			source.interrupt = func() error {
				as.PatchJSON("/v1/parcels/"+parcel.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.002, 0.002)}).AssertOK()
				if !overlap {
					return errors.New("izvor ne odgovara")
				}
				forNewBoundary()
				return nil
			}

			if err := job.Handle(ctx); overlap && err != nil {
				t.Fatal(err)
			}
			if !overlap {
				forNewBoundary()
			}
			if history := fmt.Sprintf("%d-01-01", time.Now().UTC().Year()-2); source.from["s2"] != history {
				t.Errorf("nova granica traži istoriju od početka, a traženo je od %s", source.from["s2"])
			}
			sizes, err := db.Select[int](ctx, "select distinct pixels from observations")
			if err != nil {
				t.Fatal(err)
			}
			if len(sizes) != 1 {
				t.Errorf("merenja su za jednu granicu, a površine u pikselima su %v", sizes)
			}
			if c := as.GetJSON("/v1/parcels/" + parcel.ID + "/check").AssertOK().JSON[checkBody](); c.Status == "pending" {
				t.Error("nova granica je pregledana")
			}
		})
	}
}

// interruptedSource jednom, usred drugog zahteva, pozove interrupt.
type interruptedSource struct {
	recordingSource
	calls     int
	interrupt func() error
}

func (s *interruptedSource) Samples(ctx context.Context, sensor string, area observations.Area, from, to time.Time) ([]observations.Sample, error) {
	if s.calls++; s.calls == 2 {
		if err := s.interrupt(); err != nil {
			return nil, err
		}
	}

	return s.recordingSource.Samples(ctx, sensor, area, from, to)
}

// recordingSource daje po jedno merenje za poslednji traženi dan i pamti prvi dan po senzoru.
type recordingSource struct{ from map[string]string }

func (s *recordingSource) Samples(_ context.Context, sensor string, area observations.Area, from, to time.Time) ([]observations.Sample, error) {
	if _, seen := s.from[sensor]; !seen {
		s.from[sensor] = from.Format(time.DateOnly)
	}
	index, value := "vh", -15.0
	if sensor == observations.SensorS2 {
		index, value = "ndvi", 0.8
	}

	return []observations.Sample{{Sensor: sensor, Acquired: to, Index: index, Mean: &value, P50: &value,
		Pixels: area.Pixels, ValidFraction: 1, ResolutionM: area.ResolutionM}}, nil
}
