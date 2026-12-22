package feature_test

import (
	"testing"

	"go.laravel.com/db"

	"app/tests"
)

// Pregled broji po beogradskoj nedelji, važećem paketu i stvarnom stanju preuzimanja, a kandidat
// i ranija promena nisu upozorenja.
func TestAdminOverviewTotals(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	admin := freeOwner(client, "tabla@example.com")
	customer := owner(client, "vlasnik-parcela@example.com")
	for i, name := range []string{"Nova", "Sveža", "Kasni", "Stara granica", "Pauzirana"} {
		createParcel(t, customer, name, rectangle(19.80+float64(i)*0.01, 45.15, 0.002, 0.002))
	}
	const monday = "date_trunc('week', now() at time zone 'Europe/Belgrade') at time zone 'Europe/Belgrade'"
	for _, sql := range []string{
		"update users set email_verified_at = now(), role = 'superadmin' where email = 'tabla@example.com'",
		"update parcels set monitoring_status = 'active', monitoring_paused_by = null",
		"update parcels set monitoring_status = 'paused', monitoring_paused_by = 'user' where name = 'Pauzirana'",
		"update parcels set observations_geometry_at = geometry_updated_at, observations_fetched_at = now() - interval '3 days' where name = 'Sveža'",
		"update parcels set observations_geometry_at = geometry_updated_at, observations_fetched_at = now() - interval '5 days' where name = 'Kasni'",
		"update parcels set observations_geometry_at = geometry_updated_at - interval '1 hour', observations_fetched_at = now() where name = 'Stara granica'",
		"update parcels set created_at = " + monday + " where name = 'Nova'",
		"update parcels set created_at = " + monday + " - interval '1 second' where name in ('Sveža', 'Kasni')",
		"update parcels set created_at = now() - interval '1 year' where name in ('Stara granica', 'Pauzirana')",
		`insert into alerts (parcel_id, kind, status, confidence, optical, zone, geometry, position, observed_from, observed_to, feedback, feedback_at)
			select p.id, 'vegetation_loss', s.status, 'medium', true, 'parcel', p.geometry, 'center', now(), now(), s.feedback, case when s.feedback is not null then now() end
			from (values ('Nova', 'confirmed', 'false_alarm'), ('Sveža', 'confirmed', null), ('Kasni', 'candidate', null), ('Kasni', 'earlier', 'confirmed')) s(parcel, status, feedback)
			join parcels p on p.name = s.parcel`,
	} {
		if _, err := db.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	o := admin.Get("/v1/admin/overview").AssertOK().JSON[struct {
		Weeks []struct {
			Start   string `json:"start"`
			Users   int    `json:"users"`
			Parcels int    `json:"parcels"`
			Alerts  int    `json:"alerts"`
		} `json:"weeks"`
		Plans []struct {
			Code  string `json:"code"`
			Users int    `json:"users"`
		} `json:"plans"`
		Feedback struct {
			Confirmed  int `json:"confirmed"`
			FalseAlarm int `json:"false_alarm"`
			Unanswered int `json:"unanswered"`
		} `json:"feedback"`
		Monitoring struct {
			Waiting int `json:"waiting"`
		} `json:"monitoring"`
	}]()
	last, previous := o.Weeks[11], o.Weeks[10]
	if last.Users != 2 || last.Parcels != 1 || last.Alerts != 2 || previous.Parcels != 2 || o.Weeks[0].Parcels != 0 {
		t.Errorf("nedelja počinje ponedeljkom po Beogradu: %+v", o.Weeks)
	}
	if len(o.Plans) != 3 || o.Plans[0].Code != "free" || o.Plans[0].Users != 1 || o.Plans[1].Users != 0 {
		t.Errorf("važeći paketi naloga: %+v", o.Plans)
	}
	if o.Feedback.FalseAlarm != 1 || o.Feedback.Unanswered != 1 || o.Feedback.Confirmed != 0 {
		t.Errorf("broje se samo odgovori na upozorenja: %+v", o.Feedback)
	}
	if o.Monitoring.Waiting != 3 {
		t.Errorf("čekaju nova, zakasnela i parcela sa novom granicom, a izbrojano je %d", o.Monitoring.Waiting)
	}
}
