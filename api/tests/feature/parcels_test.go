package feature_test

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/models"
	"app/platform/geo"
	"app/tests"
)

// Parcele i upozorenja iz contracts/openapi.yaml (0.3.0).

type parcelBody struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	LandType string `json:"land_type"`
	Geometry struct {
		Type        string          `json:"type"`
		Coordinates json.RawMessage `json:"coordinates"`
	} `json:"geometry"`
	AreaHa float64 `json:"area_ha"`
	Center struct {
		Type        string     `json:"type"`
		Coordinates [2]float64 `json:"coordinates"`
	} `json:"center"`
	Place              *string   `json:"place"`
	MonitoringStatus   string    `json:"monitoring_status"`
	MonitoringPausedBy *string   `json:"monitoring_paused_by"`
	MonitoringLimited  bool      `json:"monitoring_limited"`
	GeometryUpdatedAt  time.Time `json:"geometry_updated_at"`
}

type alertBody struct {
	ID     string `json:"id"`
	Parcel struct {
		ID   string `json:"id"`
		Name string `json:"name"`
	} `json:"parcel"`
	Status             string     `json:"status"`
	Confidence         string     `json:"confidence"`
	Zone               string     `json:"zone"`
	Evidence           []string   `json:"evidence"`
	ObservedFrom       time.Time  `json:"observed_from"`
	ObservedTo         time.Time  `json:"observed_to"`
	OpticalPausedUntil *time.Time `json:"optical_paused_until"`
	AreaHa             float64    `json:"area_ha"`
	Position           string     `json:"position"`
	Feedback           *string    `json:"feedback"`
}

type alertList struct {
	Data []alertBody `json:"data"`
	Meta struct {
		NextCursor      *string `json:"next_cursor"`
		UnansweredCount int     `json:"unanswered_count"`
	} `json:"meta"`
}

// rectangle je pravougaonik oko tačke, u stepenima, kao GeoJSON Polygon (suprotno kazaljci).
func rectangle(lon, lat, width, height float64) map[string]any {
	return map[string]any{"type": "Polygon", "coordinates": [][][2]float64{{
		{lon, lat}, {lon + width, lat}, {lon + width, lat + height}, {lon, lat + height}, {lon, lat},
	}}}
}

// owner je prijavljen korisnik sa telefona (Bearer token), sa najvećim paketom, da
// ograničenja paketa ne smetaju testovima parcela (ograničenja: billing_test.go).
func owner(client *laraveltest.Client, email string) *laraveltest.Client {
	as := freeOwner(client, email)
	client.Command("billing:grant --plan=imanje --email=" + email).AssertSuccessful()

	return as
}

// freeOwner je prijavljen korisnik sa telefona, na besplatnom paketu.
func freeOwner(client *laraveltest.Client, email string) *laraveltest.Client {
	s := register(client.NewBrowser(), email, "ios")

	return client.NewBrowser().WithToken(s.Tokens.AccessToken)
}

func createParcel(t *testing.T, as *laraveltest.Client, name string, geometry map[string]any) parcelBody {
	t.Helper()

	return as.PostJSON("/v1/parcels", map[string]any{"name": name, "land_type": "forest", "geometry": geometry}).
		AssertStatus(http.StatusCreated).JSON[parcelBody]()
}

func assertGeometryError(t *testing.T, res *webtest.Response, want string) {
	t.Helper()
	p := assertProblem(t, res, http.StatusUnprocessableEntity, "validation-failed")
	if got := p.Errors["geometry"]; len(got) == 0 || got[0] != want {
		t.Errorf("greške su %v, očekivano geometry: %q", p.Errors, want)
	}
}

// Parcela od crtanja do brisanja: API računa površinu i sredinu, lista ide po srpskom
// redosledu, a izmena samo imena ne pomera vreme izmene granice.
func TestAParcelIsDrawnRenamedRedrawnAndDeleted(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "parcela@example.com")

	forest := createParcel(t, as, "Šuma", rectangle(19.84, 45.15, 0.005, 0.003))
	if forest.Geometry.Type != "MultiPolygon" || forest.AreaHa < 13 || forest.AreaHa > 14 || forest.MonitoringLimited {
		t.Errorf("Polygon od oko 13 ha mora da se vrati kao MultiPolygon sa površinom: %+v", forest)
	}
	if forest.Center.Type != "Point" || forest.Center.Coordinates[0] < 19.84 || forest.Center.Coordinates[0] > 19.845 {
		t.Errorf("sredina mora biti tačka unutar parcele: %+v", forest.Center)
	}
	if forest.MonitoringStatus != "active" || forest.Place != nil {
		t.Errorf("nova parcela se prati, a mesto još nije poznato: %+v", forest)
	}
	strip := createParcel(t, as, "Sunce", rectangle(19.90, 45.15, 0.006, 0.0002))
	if !strip.MonitoringLimited {
		t.Errorf("traka široka oko 20 m mora imati ograničen nadzor: %+v", strip)
	}
	createParcel(t, as, "Cer", rectangle(19.95, 45.15, 0.002, 0.002))

	type list struct {
		Data []parcelBody `json:"data"`
	}
	var names []string
	for _, p := range as.GetJSON("/v1/parcels").AssertOK().JSON[list]().Data {
		names = append(names, p.Name)
	}
	if fmt.Sprint(names) != "[Cer Sunce Šuma]" {
		t.Errorf("redosled je %v, očekivano [Cer Sunce Šuma]", names)
	}

	client.Travel(time.Minute)
	renamed := as.PatchJSON("/v1/parcels/"+forest.ID, map[string]any{"name": "Šuma iznad potoka"}).AssertOK().JSON[parcelBody]()
	if renamed.Name != "Šuma iznad potoka" || !renamed.GeometryUpdatedAt.Equal(forest.GeometryUpdatedAt) {
		t.Errorf("promena imena ne sme da pomeri geometry_updated_at: %+v", renamed)
	}
	same := as.PatchJSON("/v1/parcels/"+forest.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.005, 0.003)}).AssertOK().JSON[parcelBody]()
	if !same.GeometryUpdatedAt.Equal(forest.GeometryUpdatedAt) {
		t.Errorf("ista granica sačuvana ponovo ne sme da pomeri geometry_updated_at: %v → %v", forest.GeometryUpdatedAt, same.GeometryUpdatedAt)
	}
	redrawn := as.PatchJSON("/v1/parcels/"+forest.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.004, 0.003)}).AssertOK().JSON[parcelBody]()
	if !redrawn.GeometryUpdatedAt.After(forest.GeometryUpdatedAt) || redrawn.AreaHa >= forest.AreaHa {
		t.Errorf("nova granica mora da pomeri geometry_updated_at i promeni površinu: %+v", redrawn)
	}

	as.DeleteJSON("/v1/parcels/" + forest.ID).AssertNoContent()
	assertProblem(t, as.GetJSON("/v1/parcels/"+forest.ID), http.StatusNotFound, "not-found")
}

// Granica van oblasti, bez površine, prevelika ili neispravna je greška na polju geometry.
func TestABadBoundaryIsAnErrorOnTheGeometryField(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "granica@example.com")
	post := func(geometry any) *webtest.Response {
		return as.PostJSON("/v1/parcels", map[string]any{"name": "Probna", "land_type": "field", "geometry": geometry})
	}

	assertGeometryError(t, post(rectangle(2.35, 48.85, 0.01, 0.01)), "Granica je van oblasti koju pratimo (Srbija, Bosna i Hercegovina, Hrvatska, Crna Gora, Severna Makedonija, Bugarska).")
	assertGeometryError(t, post(map[string]any{"type": "Polygon", "coordinates": [][][2]float64{{
		{19.80, 45.10}, {19.81, 45.10}, {19.82, 45.10}, {19.80, 45.10},
	}}}), "Granica nema površinu. Nacrtaj bar tri tačke koje nisu na istoj liniji.")
	assertGeometryError(t, post(rectangle(19.80, 45.10, 0.03, 0.02)), "Parcela može imati najviše 300 ha, a ova ima 524,75 ha.")
	p := assertProblem(t, post(map[string]any{"type": "Polygon", "coordinates": [][][2]float64{{{19.8, 45.1}, {19.81, 45.1}}}}),
		http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["geometry"]) == 0 {
		t.Errorf("neispravan GeoJSON mora da bude greška na polju geometry: %v", p.Errors)
	}
	client.AssertDatabaseCount("parcels", 0)
}

// Tuđa parcela i tuđe upozorenje ne postoje: 404, i nema ih u listama.
func TestAnotherUsersParcelsAndAlertsAreNotFound(t *testing.T) {
	client := tests.New(t)
	mine := owner(client, "moja@example.com")
	theirs := owner(client, "tudja@example.com")
	p := createParcel(t, theirs, "Tuđa", rectangle(19.84, 45.15, 0.005, 0.003))
	alert := insertAlert(t, client, p.ID, "2026-11-11")

	assertProblem(t, mine.GetJSON("/v1/parcels/"+p.ID), http.StatusNotFound, "not-found")
	assertProblem(t, mine.PatchJSON("/v1/parcels/"+p.ID, map[string]any{"name": "Moja"}), http.StatusNotFound, "not-found")
	assertProblem(t, mine.DeleteJSON("/v1/parcels/"+p.ID), http.StatusNotFound, "not-found")
	assertProblem(t, mine.GetJSON("/v1/alerts/"+alert), http.StatusNotFound, "not-found")
	assertProblem(t, mine.PutJSON("/v1/alerts/"+alert+"/feedback", map[string]any{"feedback": "confirmed"}), http.StatusNotFound, "not-found")

	if l := mine.GetJSON("/v1/alerts?parcel_id=" + p.ID).AssertOK().JSON[alertList](); len(l.Data) != 0 || l.Meta.UnansweredCount != 0 {
		t.Errorf("tuđa upozorenja ne smeju da se vide: %+v", l)
	}
	theirs.GetJSON("/v1/parcels/" + p.ID).AssertOK()
}

// Upozorenja: lista sa imenom parcele i brojem bez odgovora, filter po parceli, odgovor
// korisnika, i brisanje parcele briše njena upozorenja.
func TestAlertsAreListedAnsweredAndRemovedWithTheirParcel(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "upozorenja@example.com")
	forest := createParcel(t, as, "Crni bor", rectangle(19.84, 45.15, 0.005, 0.003))
	meadow := createParcel(t, as, "Livada", rectangle(19.90, 45.15, 0.005, 0.003))
	older := insertAlert(t, client, forest.ID, "2026-11-01")
	newer := insertAlert(t, client, meadow.ID, "2026-11-11")

	all := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
	if len(all.Data) != 2 || all.Data[0].ID != newer || all.Meta.UnansweredCount != 2 {
		t.Fatalf("očekivana dva upozorenja, novije prvo, oba bez odgovora: %+v", all)
	}
	if a := all.Data[1]; a.Parcel.Name != "Crni bor" || fmt.Sprint(a.Evidence) != "[optical radar]" || a.Position != "north" || a.Zone != "detected" {
		t.Errorf("upozorenje nosi ime parcele, izvore i položaj: %+v", a)
	}

	only := as.GetJSON("/v1/alerts?parcel_id=" + forest.ID).AssertOK().JSON[alertList]()
	if len(only.Data) != 1 || only.Data[0].ID != older || only.Meta.UnansweredCount != 2 {
		t.Errorf("filter po parceli vraća samo njena upozorenja, a broj bez odgovora važi za sve: %+v", only)
	}

	answered := as.PutJSON("/v1/alerts/"+older+"/feedback", map[string]any{"feedback": "own_activity"}).AssertOK().JSON[alertBody]()
	if answered.Feedback == nil || *answered.Feedback != "own_activity" {
		t.Errorf("odgovor mora da se vrati u upozorenju: %+v", answered)
	}
	if n := as.GetJSON("/v1/alerts?limit=1").AssertOK().JSON[alertList]().Meta.UnansweredCount; n != 1 {
		t.Errorf("posle odgovora ostaje jedno upozorenje bez odgovora, a broj je %d", n)
	}
	p := assertProblem(t, as.PutJSON("/v1/alerts/"+older+"/feedback", map[string]any{"feedback": "možda"}), http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["feedback"]) == 0 {
		t.Errorf("nepoznat odgovor je greška na polju feedback: %v", p.Errors)
	}

	as.DeleteJSON("/v1/parcels/" + forest.ID).AssertNoContent()
	if l := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList](); len(l.Data) != 1 || l.Data[0].ID != newer {
		t.Errorf("brisanje parcele briše i njena upozorenja: %+v", l)
	}
}

// Lista se čita stranicu po stranicu kursorom, bez ponavljanja i preskakanja.
func TestParcelsArePagedWithACursor(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "stranice@example.com")
	for i, name := range []string{"Đurđevo", "Cer", "Žabalj", "Čukarica", "Ada"} {
		createParcel(t, as, name, rectangle(19.80+float64(i)*0.01, 45.15, 0.003, 0.003))
	}

	type list struct {
		Data []parcelBody `json:"data"`
		Meta struct {
			NextCursor *string `json:"next_cursor"`
		} `json:"meta"`
	}
	var names []string
	url := "/v1/parcels?limit=2"
	for range 5 {
		page := as.GetJSON(url).AssertOK().JSON[list]()
		for _, p := range page.Data {
			names = append(names, p.Name)
		}
		if page.Meta.NextCursor == nil {
			break
		}
		if raw, _ := base64.RawURLEncoding.DecodeString(*page.Meta.NextCursor); strings.Contains(string(raw), `.id"`) {
			t.Fatalf("kursor ne sme da nosi interni id: %s", raw)
		}
		url = "/v1/parcels?limit=2&cursor=" + *page.Meta.NextCursor
	}
	if fmt.Sprint(names) != "[Ada Cer Čukarica Đurđevo Žabalj]" {
		t.Errorf("stranice su dale %v", names)
	}
}

// insertAlert upisuje upozorenje kao što će ga upisati obrada: zona promene na severu parcele.
func insertAlert(t *testing.T, client *laraveltest.Client, parcelID, observedTo string) string {
	t.Helper()
	ctx := client.Context()
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcelID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	lo, hi := p.Geometry.Bounds()
	midLon, top := (lo[0]+hi[0])/2, hi[1]
	zone := geo.MultiPolygon{{{
		{midLon - 0.0005, top - 0.0006}, {midLon + 0.0005, top - 0.0006}, {midLon + 0.0005, top - 0.0001},
		{midLon - 0.0005, top - 0.0001}, {midLon - 0.0005, top - 0.0006},
	}}}
	to, err := time.Parse(time.DateOnly, observedTo)
	if err != nil {
		t.Fatal(err)
	}

	a := models.Alert{
		ParcelID: p.ID, Kind: "vegetation_loss", Status: "confirmed", Confidence: "medium", Optical: true, Radar: true,
		Geometry: zone, Position: "north", ObservedFrom: to.AddDate(0, 0, -10), ObservedTo: to,
		CreatedAt: to.Add(time.Hour),
	}
	if err := model.Create(ctx, &a); err != nil {
		t.Fatal(err)
	}

	return a.PublicID.String()
}

// Probni podaci za lokalnu proveru ekrana (make seed): parcele i upozorenja idu kroz isti kod
// kao API i pokrivaju stanja koja ekrani prikazuju; postojeće parcele se ne brišu bez --fresh.
func TestSampleParcelsCoverWhatScreensShow(t *testing.T) {
	client := tests.New(t)

	client.Command("dev:sample-parcels --email=Demo@Example.com --password=demo-lozinka-123").AssertSuccessful()
	session := login(client, "demo@example.com", "demo-lozinka-123").AssertOK().JSON[authSession]()
	if !session.User.EmailVerified {
		t.Error("probni nalog mora imati potvrđen email, da mu stižu upozorenja")
	}
	as := client.NewBrowser().WithToken(session.Tokens.AccessToken)

	type list struct {
		Data []parcelBody `json:"data"`
	}
	parcels := as.GetJSON("/v1/parcels").AssertOK().JSON[list]().Data
	if len(parcels) != 11 {
		t.Fatalf("očekivano 11 probnih parcela, dobijeno %d", len(parcels))
	}
	var paused, limited, multi int
	lands := map[string]bool{}
	drawn := map[string]time.Time{}
	for _, p := range parcels {
		var parts [][][][2]float64
		if err := json.Unmarshal(p.Geometry.Coordinates, &parts); err != nil {
			t.Fatal(err)
		}
		if len(parts) > 1 {
			multi++
		}
		if n := len(parts[0][0]) - 1; n < 6 || n > 20 {
			t.Errorf("%s: granica ima %d temena, očekivano 6–20", p.Name, n)
		}
		if p.MonitoringStatus == "paused" {
			paused++
		}
		if p.MonitoringLimited {
			limited++
		}
		lands[p.LandType] = true
		drawn[p.ID] = p.GeometryUpdatedAt
	}
	if paused != 1 || limited == 0 || multi != 1 || len(lands) != 5 {
		t.Errorf("očekivana jedna pauzirana, bar jedna ograničena, jedna od dva dela i svih 5 vrsta: %d, %d, %d, %v", paused, limited, multi, lands)
	}

	alerts := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
	if len(alerts.Data) != 10 || alerts.Meta.UnansweredCount != 3 {
		t.Errorf("očekivano 10 upozorenja, 3 potvrđena bez odgovora: %d, %+v", len(alerts.Data), alerts.Meta)
	}
	feedback, statuses := map[string]int{}, map[string]int{}
	previousBoundary := 0
	for _, a := range alerts.Data {
		statuses[a.Status]++
		if a.Feedback != nil {
			feedback[*a.Feedback]++
		}
		if a.ObservedFrom.Before(drawn[a.Parcel.ID]) {
			previousBoundary++
		}
	}
	if feedback["confirmed"] == 0 || feedback["false_alarm"] == 0 || feedback["own_activity"] == 0 {
		t.Errorf("očekivani svi odgovori: %v", feedback)
	}
	if statuses["candidate"] != 1 || statuses["dismissed"] != 1 {
		t.Errorf("ekrani treba da vide jednu moguću promenu i jednu odbačenu: %v", statuses)
	}
	if previousBoundary != 1 {
		t.Errorf("tačno jedno upozorenje treba da se odnosi na prethodnu granicu, a ima ih %d", previousBoundary)
	}

	checks, earlier := map[string]int{}, 0
	for _, p := range parcels {
		c := as.GetJSON("/v1/parcels/" + p.ID + "/check").AssertOK().JSON[checkBody]()
		checks[c.Status]++
		earlier += len(c.EarlierChanges)
	}
	if checks["pending"] != 1 || checks["insufficient"] != 1 || checks["completed"] != 9 || earlier != 1 {
		t.Errorf("očekivana sva stanja prvog pregleda i jedna ranija promena: %v, %d", checks, earlier)
	}

	client.Command("dev:sample-parcels --email=demo@example.com").AssertFailed().AssertErrorOutputContains("--fresh")
	client.Command("dev:sample-parcels --email=demo@example.com --fresh").AssertSuccessful()
	client.AssertDatabaseCount("parcels", 11)
	client.AssertDatabaseCount("users", 1)
}

// Granica od više delova (npr. dve njive) može se i nacrtati i izmeniti; PATCH prima
// MultiPolygon kao i createParcel.
func TestParcelBoundaryOfSeveralPartsCanBeRedrawn(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "delovi@example.com")

	parcel := createParcel(t, as, "Njive", rectangle(19.84, 45.15, 0.002, 0.002))
	twoFields := map[string]any{"type": "MultiPolygon", "coordinates": []any{
		rectangle(19.84, 45.15, 0.002, 0.002)["coordinates"],
		rectangle(19.85, 45.15, 0.003, 0.002)["coordinates"],
	}}
	updated := as.PatchJSON("/v1/parcels/"+parcel.ID, map[string]any{"geometry": twoFields}).AssertOK().JSON[parcelBody]()

	var parts [][][][2]float64
	if err := json.Unmarshal(updated.Geometry.Coordinates, &parts); err != nil || len(parts) != 2 {
		t.Fatalf("izmenjena granica mora imati dva dela: %s", updated.Geometry.Coordinates)
	}
	if updated.AreaHa <= parcel.AreaHa || !updated.GeometryUpdatedAt.After(parcel.GeometryUpdatedAt) {
		t.Errorf("dva dela su veća od jednog, a vreme izmene granice se pomera: pre %+v, posle %+v", parcel, updated)
	}
}
