package commands

import (
	"cmp"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"slices"
	"time"

	"go.laravel.com/config"
	"go.laravel.com/console"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/alerts"
	"app/billing"
	"app/identity"
	"app/models"
	"app/parcels"
	"app/platform/geo"
)

// SampleParcels pravi probne parcele i upozorenja za jedan nalog, da veb i aplikacije mogu
// da se probaju dok obrada snimaka ne postoji. Samo lokalno, na stagingu i u testovima. Pokreće ga
// make seed, sa nalogom iz SEED_EMAIL i SEED_PASSWORD (infra/.env).
type SampleParcels struct {
	email    string
	password string
	fresh    bool
}

func (*SampleParcels) Name() string { return "dev:sample-parcels" }
func (*SampleParcels) Description() string {
	return "Napravi probne parcele, preglede i upozorenja za nalog (samo lokalno i na stagingu)"
}

func (s *SampleParcels) Flags(flags *flag.FlagSet) {
	flags.StringVar(&s.email, "email", os.Getenv("SEED_EMAIL"), "Email naloga kome se prave parcele (podrazumevano SEED_EMAIL)")
	flags.StringVar(&s.password, "password", os.Getenv("SEED_PASSWORD"), "Lozinka za nalog koji ne postoji, pa ga komanda pravi (podrazumevano SEED_PASSWORD)")
	flags.BoolVar(&s.fresh, "fresh", false, "Prvo obriši sve parcele i upozorenja tog naloga")
}

// sampleParcelsJSON su parcele na stvarnim mestima, sa upozorenjima prema stvarnim
// događajima, kao slučajevi iz analysis/cases:
//
//   - požar EMSR914 kod Kraljeva (avgust 2026): zona je deo izgorele površine u parceli,
//     © European Union, Copernicus Emergency Management Service;
//   - gubici šume 2021, 2022 i 2024: zone su poligoni iz Hansen/UMD/Google/USGS/NASA
//     Global Forest Change (CC BY 4.0);
//   - požar na Vidliču (2024), krčenje na Malkoj Golaji (2026), poplava na Moravici (2023,
//     lažna uzbuna radara) i žetva kod Bačkog Brestovca: mesto i vreme iz vesti, zona
//     nacrtana.
//
// Granice parcela su nepravilni poligoni nacrtani oko tih mesta, ne katastarske parcele.
//
//go:embed sample_parcels.json
var sampleParcelsJSON []byte

const samplePlan = "imanje"

type sampleParcel struct {
	Name     string           `json:"name"`
	LandType string           `json:"land_type"`
	Geometry geo.MultiPolygon `json:"geometry"`
	Drawn    sampleDate       `json:"drawn"`
	Redrawn  *sampleDate      `json:"redrawn"`
	Paused   bool             `json:"paused"`
	Check    *sampleCheck     `json:"check"` // nil: parcela još nije pregledana
	Alerts   []sampleAlert    `json:"alerts"`
}

// sampleCheck je izmišljen rezultat prvog pregleda (parcel_checks); bez ComparedFrom nema
// dovoljno snimaka za poređenje.
type sampleCheck struct {
	Images       int         `json:"images"`
	FirstImage   sampleDate  `json:"first_image"`
	LastImage    sampleDate  `json:"last_image"`
	ComparedFrom *sampleDate `json:"compared_from"`
}

type sampleAlert struct {
	Status       string           `json:"status"` // prazno: confirmed
	Zone         geo.MultiPolygon `json:"zone"`
	Confidence   string           `json:"confidence"`
	Evidence     []string         `json:"evidence"`
	ObservedFrom sampleDate       `json:"observed_from"`
	ObservedTo   sampleDate       `json:"observed_to"`
	Feedback     *string          `json:"feedback"`
}

// sampleDate je dan (2026-08-11), u podne po UTC-u.
type sampleDate struct{ time.Time }

func (d *sampleDate) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err != nil {
		return err
	}
	t, err := time.Parse(time.DateOnly, s)
	d.Time = t.Add(12 * time.Hour)

	return err
}

func (s *SampleParcels) Run(ctx context.Context, c *console.Console) error {
	if env := config.From(ctx).App.Env; env != config.Local && env != config.Testing && env != "staging" {
		return fmt.Errorf("probni podaci se prave samo lokalno i na stagingu, a okruženje je %q", env)
	}
	if s.email == "" {
		return errors.New("navedi nalog: --email=petar@example.com ili SEED_EMAIL u infra/.env")
	}
	var sample []sampleParcel
	if err := json.Unmarshal(sampleParcelsJSON, &sample); err != nil {
		return fmt.Errorf("sample_parcels.json: %w", err)
	}

	user, err := s.account(ctx, c)
	if err != nil {
		return err
	}

	alerts := 0
	err = db.Transaction(ctx, func(ctx context.Context) error {
		// Probni nalog ima najveći paket, da sve probne parcele stanu.
		if status, err := billing.StatusOf(ctx, user.ID); err != nil {
			return err
		} else if status.PlanCode != samplePlan {
			if err := billing.Grant(ctx, user, samplePlan, nil); err != nil {
				return err
			}
		}
		existing, err := model.Query[models.Parcel]().WhereEq("user_id", user.ID).Count(ctx)
		if err != nil {
			return err
		}
		if existing > 0 && !s.fresh {
			return fmt.Errorf("nalog već ima %d parcela; dodaj --fresh da ih obrišeš i napraviš probne", existing)
		}
		if _, err := model.Query[models.Parcel]().WhereEq("user_id", user.ID).Delete(ctx); err != nil {
			return err
		}

		for _, sp := range sample {
			p, err := parcels.Create(ctx, user, sp.Name, sp.LandType, sp.Geometry)
			if err != nil {
				return fmt.Errorf("%s: %w", sp.Name, err)
			}
			// Parcela je nacrtana pre svojih upozorenja; precrtana posle upozorenja
			// („Bukovik iznad potoka”) pokazuje upozorenje za prethodnu granicu.
			geometryAt := sp.Drawn.Time
			if sp.Redrawn != nil {
				geometryAt = sp.Redrawn.Time
			}
			status := "active"
			if sp.Paused {
				status = "paused"
			}
			if _, err := db.Exec(ctx, `
				update parcels set created_at = ?, updated_at = ?, geometry_updated_at = ?, monitoring_status = ?,
				    monitoring_paused_by = case when ? = 'paused' then 'user' end
				where id = ?`, sp.Drawn.Time, geometryAt, geometryAt, status, status, p.ID); err != nil {
				return err
			}
			if sp.Check != nil {
				if err := insertSampleCheck(ctx, p, *sp.Check, sp.Drawn.Time); err != nil {
					return fmt.Errorf("%s: %w", sp.Name, err)
				}
			}
			for _, sa := range sp.Alerts {
				if err := insertSampleAlert(ctx, p, sa); err != nil {
					return fmt.Errorf("%s: %w", sp.Name, err)
				}
				alerts++
			}
		}

		return nil
	})
	if err != nil {
		return err
	}
	c.Successf("Napravljeno %d parcela i %d upozorenja za %s.", len(sample), alerts, user.Email)

	return nil
}

// account je nalog za probne podatke. Ako ne postoji, a lozinka je data, komanda ga pravi
// sa potvrđenim emailom, da se odmah može prijaviti.
func (s *SampleParcels) account(ctx context.Context, c *console.Console) (*models.User, error) {
	email := identity.NormalizeEmail(s.email)
	user, err := model.Query[models.User]().WhereEq("email", email).First(ctx)
	if err == nil {
		return &user, nil
	}
	if !db.IsNotFound(err) {
		return nil, err
	}
	if s.password == "" {
		return nil, fmt.Errorf("nema naloga %s; registruj se ili zadaj --password (SEED_PASSWORD)", s.email)
	}
	hash, err := identity.HashPassword(s.password)
	if err != nil {
		return nil, err
	}
	now := date.Now(ctx)
	user = models.User{Name: "Petar Petrović", Email: email, Password: hash, EmailVerifiedAt: &now}
	if err := model.Create(ctx, &user); err != nil {
		return nil, err
	}
	c.Info(fmt.Sprintf("Napravljen nalog %s.", email))

	return &user, nil
}

func insertSampleCheck(ctx context.Context, p *models.Parcel, c sampleCheck, drawn time.Time) error {
	var comparedFrom *time.Time
	if c.ComparedFrom != nil {
		comparedFrom = &c.ComparedFrom.Time
	}
	_, err := db.Exec(ctx, `
		insert into parcel_checks (parcel_id, images, first_image, last_image, compared_from, created_at, updated_at)
		values (?, ?, ?, ?, ?, ?, ?)`,
		p.ID, c.Images, c.FirstImage.Time, c.LastImage.Time, comparedFrom, drawn.Add(time.Hour), c.LastImage.Add(6*time.Hour))

	return err
}

// insertSampleAlert upisuje upozorenje kao što će ga upisati obrada; položaj računa baza.
func insertSampleAlert(ctx context.Context, p *models.Parcel, sa sampleAlert) error {
	position, err := db.SelectOne[string](ctx, "select alerts_position(?::geometry, ?::geometry)", p.Geometry, sa.Zone)
	if err != nil {
		return err
	}
	status := cmp.Or(sa.Status, "confirmed")
	a := models.Alert{
		ParcelID: p.ID, Kind: "vegetation_loss", Status: status, Confidence: sa.Confidence,
		Optical: slices.Contains(sa.Evidence, "optical"), Radar: slices.Contains(sa.Evidence, "radar"),
		Geometry: sa.Zone, Position: position, ObservedFrom: sa.ObservedFrom.Time, ObservedTo: sa.ObservedTo.Time,
		CreatedAt: sa.ObservedTo.Add(6 * time.Hour),
	}
	if status != "confirmed" {
		a.Zone = "parcel" // kandidat i ranija promena su uvek cela parcela, kao iz obrade
	}
	if a.Optical && (status == "confirmed" || status == "earlier") {
		until := alerts.Optical.JudgedAgain(a.ObservedTo)
		a.OpticalPausedUntil = &until
	}
	if sa.Feedback != nil {
		answered := sa.ObservedTo.AddDate(0, 0, 3)
		a.Feedback, a.FeedbackAt = sa.Feedback, &answered
	}

	return model.Create(ctx, &a)
}
