// Package billing su paketi, pretplate i prava koja iz njih slede (docs/odluke/0012-paketi-kao-podaci.md).
// Ograničenja paketa su podaci u tabeli plans, a kod ih samo poredi sa potrošnjom.
package billing

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/models"
	"app/platform/problem"
)

var ErrLimitExceeded = problem.New(http.StatusForbidden, "plan-limit-exceeded", "Paket je popunjen")

// Status je paket korisnika i njegova potrošnja (funkcija baze billing_status).
type Status struct {
	PlanCode   string
	PlanName   string
	MaxParcels *int
	MaxAreaHa  *float64
	// Radar i MonitoringIntervalDays: šta paket meri (radar uz optiku) i na koliko dana.
	Radar                  bool
	MonitoringIntervalDays int
	EndsAt                 *time.Time
	Source                 *string
	SubscriptionStatus     *string
	Parcels                int
	AreaHa                 float64
}

func StatusOf(ctx context.Context, userID int64) (Status, error) {
	return db.SelectOne[Status](ctx, `
		select plan_code, plan_name, max_parcels, max_area_ha::float8 as max_area_ha, radar,
		       monitoring_interval_days, ends_at,
		       source, status as subscription_status, parcels, area_ha::float8 as area_ha
		from billing_status(?)`, userID)
}

// Lock zaključava korisnika do kraja transakcije, da dva istovremena upisa ne prođu proveru
// paketa svaki za sebe.
func Lock(ctx context.Context, userID int64) error {
	_, err := db.Exec(ctx, "select 1 from users where id = ? for update", userID)

	return err
}

// EnsureWithin vraća ErrLimitExceeded ako je posle upisa potrošnja veća od paketa. Zove se
// samo kad upis povećava potrošnju, pa korisnik koji je već preko (manji paket posle
// isteka pretplate) i dalje može da preimenuje ili smanji parcelu.
func EnsureWithin(ctx context.Context, userID int64) error {
	s, err := StatusOf(ctx, userID)
	if err != nil {
		return err
	}
	if s.MaxParcels != nil && s.Parcels > *s.MaxParcels {
		return ErrLimitExceeded.WithDetail(fmt.Sprintf("Paket %s pokriva najviše %s.", s.PlanName, parcelsText(*s.MaxParcels)))
	}
	if s.MaxAreaHa != nil && s.AreaHa > *s.MaxAreaHa {
		return ErrLimitExceeded.WithDetail(fmt.Sprintf("Paket %s pokriva najviše %s ha, a parcele bi imale %s ha.",
			s.PlanName, hectares(*s.MaxAreaHa), hectares(s.AreaHa)))
	}

	return nil
}

// parcelsText je broj parcela u akuzativu: 1 parcelu, 3 parcele, 5 parcela, 21 parcelu.
func parcelsText(n int) string {
	word := "parcela"
	switch d, dd := n%10, n%100; {
	case d == 1 && dd != 11:
		word = "parcelu"
	case d >= 2 && d <= 4 && (dd < 12 || dd > 14):
		word = "parcele"
	}

	return strconv.Itoa(n) + " " + word
}

// hectares je površina sa decimalnim zarezom, bez nula na kraju: 10, 62,4, 0,35.
func hectares(ha float64) string {
	s := strconv.FormatFloat(ha, 'f', 2, 64)
	s = strings.TrimRight(strings.TrimRight(s, "0"), ".")

	return strings.Replace(s, ".", ",", 1)
}

// Grant daje korisniku paket bez naplate kroz aplikaciju (faktura, poklon, probni nalog),
// od sada do until; nil je bez kraja.
func Grant(ctx context.Context, user *models.User, planCode string, until *time.Time) error {
	res, err := db.Exec(ctx, `
		insert into subscriptions (user_id, plan_id, source, ends_at)
		select ?, id, 'manual', ? from plans where code = ?`, user.ID, until, planCode)
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return fmt.Errorf("nema paketa %q", planCode)
	}

	return FitMonitoring(ctx, user)
}

// LinkProduct vezuje šifru proizvoda kod izvora naplate za paket, da Record nađe paket. Ista
// šifra vezana ponovo prelazi na novi paket.
func LinkProduct(ctx context.Context, source, planCode, productID string) error {
	res, err := db.Exec(ctx, `
		insert into plan_products (plan_id, source, product_id)
		select id, ?, ? from plans where code = ?
		on conflict (source, product_id) do update set plan_id = excluded.plan_id`, source, productID, planCode)
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return fmt.Errorf("nema paketa %q", planCode)
	}

	return nil
}

// TrialOffer je probni period koji nalog dobija kad potvrdi email; nil kad ga je već dobio.
type TrialOffer struct {
	Plan   PlanRef `json:"plan"`
	Days   int     `json:"days"`
	Limits Limits  `json:"limits"`
}

// TrialOfferFor čita ponudu iz paketa koji nudi probni period (plans.trial_days).
func TrialOfferFor(ctx context.Context, user *models.User) (*TrialOffer, error) {
	if user.EmailVerifiedAt != nil {
		return nil, nil
	}
	type offer struct {
		Code       string
		Name       string
		TrialDays  int
		MaxParcels *int
		MaxAreaHa  *float64
	}
	o, err := db.SelectOne[offer](ctx, `
		select code, name, trial_days, max_parcels, max_area_ha::float8 as max_area_ha from plans
		where trial_days is not null and not exists (select 1 from subscriptions where user_id = ? and source = 'trial')
		order by rank desc limit 1`, user.ID)
	if db.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &TrialOffer{Plan: PlanRef{Code: o.Code, Name: o.Name}, Days: o.TrialDays, Limits: Limits{Parcels: o.MaxParcels, AreaHa: o.MaxAreaHa}}, nil
}

// StartTrial daje probni period paketa koji ga nudi (plans.trial_days), jednom po nalogu.
// Bez takvog paketa ne radi ništa.
func StartTrial(ctx context.Context, user *models.User) error {
	_, err := db.Exec(ctx, `
		insert into subscriptions (user_id, plan_id, source, ends_at)
		select ?, id, 'trial', now() + make_interval(days => trial_days) from plans where trial_days is not null
		on conflict (user_id) where source = 'trial' do nothing`, user.ID)
	if err != nil {
		return err
	}

	return FitMonitoring(ctx, user)
}

var (
	ErrUnknownProduct = errors.New("billing: nepoznata šifra proizvoda")
	ErrOwnedByOther   = errors.New("billing: pretplata pripada drugom nalogu")
)

// Event je stanje pretplate kod izvora naplate (paddle, app_store, google_play), svedeno na isti
// oblik za sve izvore. Status je jedno od stanja iz subscriptions.status, a OccurredAt vreme
// događaja kod izvora, po kome se prepoznaju ponovljeni i zakasneli događaji.
type Event struct {
	Source     string
	ExternalID string
	ProductID  string
	Status     string
	StartsAt   time.Time
	EndsAt     *time.Time
	OccurredAt time.Time
}

// Record upisuje stanje pretplate iz izvora naplate (odluka 0015): prvi događaj pravi pretplatu,
// a svaki noviji je menja. Ponovljen ili stariji događaj ne menja ništa i nije greška. Pretplata
// sa vraćenim novcem ponovo važi tek za novi, kasniji period (nova naplata), ne posle događaja
// koji samo ponavlja plaćeni period. Pretplata ostaje nalogu koji ju je kupio; ista kupovina za
// drugi nalog vraća ErrOwnedByOther.
func Record(ctx context.Context, user *models.User, e Event) error {
	planIDs, err := db.Select[int64](ctx,
		"select plan_id from plan_products where source = ? and product_id = ?", e.Source, e.ProductID)
	if err != nil {
		return err
	}
	if len(planIDs) == 0 {
		return fmt.Errorf("%w: %s %q", ErrUnknownProduct, e.Source, e.ProductID)
	}

	written, err := db.Select[int64](ctx, `
		insert into subscriptions (user_id, plan_id, source, external_id, status, starts_at, ends_at, source_event_at)
		values (?, ?, ?, ?, ?, ?, ?, ?)
		on conflict (source, external_id) do update
		set plan_id = excluded.plan_id, status = excluded.status, starts_at = excluded.starts_at,
		    ends_at = excluded.ends_at, source_event_at = excluded.source_event_at, updated_at = now()
		where subscriptions.user_id = excluded.user_id and subscriptions.source_event_at < excluded.source_event_at
		  and (subscriptions.status <> 'refunded' or excluded.ends_at > subscriptions.ends_at)
		returning id`,
		user.ID, planIDs[0], e.Source, e.ExternalID, e.Status, e.StartsAt, e.EndsAt, e.OccurredAt)
	if err != nil {
		return err
	}
	if len(written) == 0 {
		return ensureOwner(ctx, user, e)
	}

	return FitMonitoring(ctx, user)
}

// ensureOwner objašnjava upis koji nije promenio red: pretplata drugog naloga je greška, a ponovljen
// ili zakasneo događaj nije.
func ensureOwner(ctx context.Context, user *models.User, e Event) error {
	owner, err := db.SelectOne[int64](ctx,
		"select user_id from subscriptions where source = ? and external_id = ?", e.Source, e.ExternalID)
	if err != nil {
		return err
	}
	if owner != user.ID {
		return fmt.Errorf("%w: %s %q", ErrOwnedByOther, e.Source, e.ExternalID)
	}

	return nil
}

// FitMonitoring usklađuje nadzor korisnika sa paketom (funkcija baze billing_fit_monitoring)
// i javlja mejlom koje parcele su pauzirane. Zove se kad se paket promeni: posle nove
// pretplate odmah, a posle isteka iz rasporeda (FitAllMonitoring).
func FitMonitoring(ctx context.Context, user *models.User) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := Lock(ctx, user.ID); err != nil {
			return err
		}
		if err := catchUpRadar(ctx, user.ID); err != nil {
			return err
		}
		paused, err := db.Select[string](ctx,
			"select parcel_name from billing_fit_monitoring(?) where new_status = 'paused' order by parcel_name", user.ID)
		if err != nil || len(paused) == 0 {
			return err
		}
		s, err := StatusOf(ctx, user.ID)
		if err != nil {
			return err
		}

		return mail.To(user).Queue(ctx, mail.Message{
			Subject: "Noro: pauzirali smo praćenje nekih parcela",
			Text: fmt.Sprintf("Zdravo %s,\n\ntvoj paket je sada %s i pokriva %s. Zato smo pauzirali praćenje ovih parcela:\n\n- %s\n\n"+
				"Parcele i njihova upozorenja su sačuvani. U aplikaciji možeš da izabereš koje parcele pratimo, "+
				"a pauzirane se same nastavljaju kad izabereš veći paket.\n\nNoro",
				user.Name, s.PlanName, s.limitsText(), strings.Join(paused, "\n- ")),
		})
	})
}

// catchUpRadar stavlja na red za preuzimanje parcele kojima paket sada daje radar, a skorih
// radarskih merenja nemaju (prelaz sa besplatnog paketa), da ne čekaju redovan termin. Istoriju
// dopunjuje observations.Fetch.
func catchUpRadar(ctx context.Context, userID int64) error {
	_, err := db.Exec(ctx, `
		update parcels p set observations_queued_at = null
		where p.user_id = ? and p.observations_queued_at is not null
			and (select radar from billing_status(p.user_id))
			and not exists (
				select 1 from observations o
				where o.parcel_id = p.id and o.sensor <> 's2' and o.acquired > current_date - 14
			)`, userID)

	return err
}

// FitAllMonitoring usklađuje nadzor svima kojima paket više ne pokriva parcele koje se prate
// (istekla pretplata ili probni period) i svima sa parcelama koje je paket pauzirao.
func FitAllMonitoring(ctx context.Context) error {
	ids, err := db.Select[int64](ctx, `
		select u.id
		from users u
		cross join lateral billing_status(u.id) b
		where (b.max_parcels is not null and b.parcels > b.max_parcels)
		   or (b.max_area_ha is not null and b.area_ha > b.max_area_ha)
		   or exists (select 1 from parcels p where p.user_id = u.id and p.monitoring_paused_by = 'plan')`)
	if err != nil {
		return err
	}
	var errs []error
	for _, id := range ids {
		user, err := model.Find[models.User](ctx, id)
		if err == nil {
			err = FitMonitoring(ctx, &user)
		}
		errs = append(errs, err)
	}

	return errors.Join(errs...)
}

// limitsText je ono što paket pokriva: „najviše 1 parcelu do 10 ha ukupno”.
func (s Status) limitsText() string {
	switch {
	case s.MaxParcels != nil && s.MaxAreaHa != nil:
		return fmt.Sprintf("najviše %s do %s ha ukupno", parcelsText(*s.MaxParcels), hectares(*s.MaxAreaHa))
	case s.MaxParcels != nil:
		return "najviše " + parcelsText(*s.MaxParcels)
	case s.MaxAreaHa != nil:
		return fmt.Sprintf("najviše %s ha ukupno", hectares(*s.MaxAreaHa))
	}

	return "neograničeno"
}

// PlanDetails je paket i šta pokriva (ugovor: PlanDetails).
type PlanDetails struct {
	Plan       PlanRef    `json:"plan"`
	Limits     Limits     `json:"limits"`
	Monitoring Monitoring `json:"monitoring"`
}

// Plans su svi paketi, od najmanjeg ka najvećem.
func Plans(ctx context.Context) ([]PlanDetails, error) {
	type row struct {
		Code                   string
		Name                   string
		MaxParcels             *int
		MaxAreaHa              *float64
		Radar                  bool
		MonitoringIntervalDays int
	}
	rows, err := db.Select[row](ctx, `
		select code, name, max_parcels, max_area_ha::float8 as max_area_ha, radar, monitoring_interval_days
		from plans order by rank`)
	if err != nil {
		return nil, err
	}
	out := make([]PlanDetails, len(rows))
	for i, p := range rows {
		out[i] = PlanDetails{
			Plan:       PlanRef{Code: p.Code, Name: p.Name},
			Limits:     Limits{Parcels: p.MaxParcels, AreaHa: p.MaxAreaHa},
			Monitoring: Monitoring{Radar: p.Radar, IntervalDays: p.MonitoringIntervalDays},
		}
	}

	return out, nil
}

// View je PlanStatus iz ugovora.
type View struct {
	Plan       PlanRef    `json:"plan"`
	Limits     Limits     `json:"limits"`
	Monitoring Monitoring `json:"monitoring"`
	Usage      Usage      `json:"usage"`
	EndsAt     *time.Time `json:"ends_at"`
	Source     *string    `json:"source"`
	Renews     bool       `json:"renews"`
	// TrialOffer: šta nalog dobija kad potvrdi email; samo u getMyPlan, i samo kad ponuda postoji.
	TrialOffer *TrialOffer `json:"trial_offer,omitempty"`
}

type PlanRef struct {
	Code string `json:"code"`
	Name string `json:"name"`
}

type Limits struct {
	Parcels *int     `json:"parcels"`
	AreaHa  *float64 `json:"area_ha"`
}

type Monitoring struct {
	Radar        bool `json:"radar"`
	IntervalDays int  `json:"interval_days"`
}

type Usage struct {
	Parcels int     `json:"parcels"`
	AreaHa  float64 `json:"area_ha"`
}

func NewView(s Status) View {
	v := View{
		Plan:       PlanRef{Code: s.PlanCode, Name: s.PlanName},
		Limits:     Limits{Parcels: s.MaxParcels, AreaHa: s.MaxAreaHa},
		Monitoring: Monitoring{Radar: s.Radar, IntervalDays: s.MonitoringIntervalDays},
		Usage:      Usage{Parcels: s.Parcels, AreaHa: s.AreaHa},
		Source:     clientSource(s.Source),
		Renews:     s.renews(),
	}
	if s.EndsAt != nil {
		t := s.EndsAt.UTC()
		v.EndsAt = &t
	}

	return v
}

// clientSource je izvor pretplate za klijente: za veb procesor samo "web", da klijenti ne
// zavise od toga koji procesor naplaćuje.
func clientSource(source *string) *string {
	if source == nil || *source != "paddle" {
		return source
	}
	web := "web"

	return &web
}

// renews je pretplata iz izvora naplate koja nije otkazana; ručne i probne se ne obnavljaju.
func (s Status) renews() bool {
	if s.Source == nil || s.SubscriptionStatus == nil {
		return false
	}
	switch *s.Source {
	case "manual", "trial":
		return false
	}

	return *s.SubscriptionStatus == "active" || *s.SubscriptionStatus == "grace_period"
}
