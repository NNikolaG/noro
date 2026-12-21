package alerts

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/models"
	"app/observations"
)

// smallChangeHa: seča ispod 0,3 ha je u fazi 0 imala najslabiji signal, pa je upozorenje na
// tako maloj parceli samo „moguća promena” (analysis/RESULTS.md, Preporuka).
const smallChangeHa = 0.3

// Evaluate pokreće detektor nad svim merenjima parcele i upisuje promene kao upozorenja.
// Promena koja je potvrđena pre nego što je parcela dodata ne postaje upozorenje: istorija
// služi samo za osnovicu. Ponovljen posao je bezopasan (jedno upozorenje po danu potvrde), a
// kad drugi senzor kasnije potvrdi istu promenu, postojeće upozorenje dobija i taj dokaz.
//
// Upozorenje ima dva nivoa (odluka 0017). Nepotvrđen niz sumnjivih snimaka je kandidat: vidi
// se u aplikaciji, bez poruke. Kad ga pravilo potvrdi, isti red postaje potvrđeno upozorenje;
// kad niz prekine čist snimak, kandidat je odbačen. Parcela ima najviše jednog kandidata.
//
// Za nova potvrđena upozorenja vlasniku sa potvrđenim emailom ide poruka. Vraća njihov broj.
func Evaluate(ctx context.Context, webURL string, parcelID int64) (int, error) {
	parcel, err := model.Find[models.Parcel](ctx, parcelID)
	if err != nil {
		return 0, err
	}
	if parcel.MonitoringStatus != "active" {
		return 0, nil
	}
	samples, err := observations.Of(ctx, parcel.ID)
	if err != nil {
		return 0, err
	}
	since := parcel.CreatedAt.UTC().Truncate(24 * time.Hour)

	var created []time.Time
	err = db.Transaction(ctx, func(ctx context.Context) error {
		found, pending := DetectParcel(samples, Optical, Radar, &Partial)
		for _, d := range found {
			if d.Confirmed.Before(since) {
				continue
			}
			isNew, err := confirm(ctx, parcel, d)
			if err != nil {
				return err
			}
			if isNew {
				created = append(created, d.Confirmed)
			}
		}
		if pending != nil && pending.LastSeen.Before(since) {
			pending = nil
		}
		if err := keepCandidate(ctx, parcel, pending); err != nil {
			return err
		}
		if len(created) == 0 {
			return nil
		}

		return notify(ctx, webURL, parcel, created)
	})

	return len(created), err
}

// confirm upisuje potvrđenu promenu: kandidat iste promene postaje upozorenje, a bez njega
// nastaje novo. Kaže da li je upozorenje novo (tada ide poruka).
func confirm(ctx context.Context, parcel models.Parcel, d Detection) (bool, error) {
	n, err := affected(db.Exec(ctx, `
		update alerts set status = 'confirmed', confidence = ?, optical = ?, radar = ?,
			observed_from = ?, observed_to = ?, updated_at = now()
		where parcel_id = ? and status = 'candidate' and observed_to >= ? and observed_from <= ?`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), observedFrom(d), d.Confirmed,
		parcel.ID, d.FirstSeen, d.Confirmed))
	if err != nil || n > 0 {
		return n > 0, err
	}

	type saved struct {
		Inserted bool
	}
	s, err := db.SelectOne[saved](ctx, `
		insert into alerts (parcel_id, kind, status, confidence, optical, radar, zone, geometry, position, observed_from, observed_to)
		select id, 'vegetation_loss', 'confirmed', ?, ?, ?, 'parcel', geometry, 'center', ?, ? from parcels where id = ?
		on conflict (parcel_id, kind, observed_to) where status = 'confirmed' do update set
			optical = alerts.optical or excluded.optical,
			radar = alerts.radar or excluded.radar,
			confidence = excluded.confidence,
			updated_at = now()
		returning xmax = 0 as inserted`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), observedFrom(d), d.Confirmed, parcel.ID)

	return s.Inserted, err
}

// keepCandidate drži otvorenog kandidata u skladu sa nepotvrđenim nizom (nil: nema ga). Niz
// koji se preklapa sa kandidatom je isti kandidat; nov niz posle prekida je nov kandidat, a
// stari je odbačen.
func keepCandidate(ctx context.Context, parcel models.Parcel, p *Detection) error {
	if p != nil {
		n, err := affected(db.Exec(ctx, `
			update alerts set confidence = ?, optical = ?, radar = ?, observed_from = ?, observed_to = ?, updated_at = now()
			where parcel_id = ? and status = 'candidate' and observed_to >= ?`,
			confidence(*p, parcel.AreaHa), p.Optical(), p.Radar(), observedFrom(*p), p.LastSeen, parcel.ID, p.FirstSeen))
		if err != nil || n > 0 {
			return err
		}
	}
	if _, err := db.Exec(ctx, `update alerts set status = 'dismissed', updated_at = now() where parcel_id = ? and status = 'candidate'`, parcel.ID); err != nil {
		return err
	}
	if p == nil {
		return nil
	}
	_, err := db.Exec(ctx, `
		insert into alerts (parcel_id, kind, status, confidence, optical, radar, zone, geometry, position, observed_from, observed_to)
		select id, 'vegetation_loss', 'candidate', ?, ?, ?, 'parcel', geometry, 'center', ?, ? from parcels where id = ?`,
		confidence(*p, parcel.AreaHa), p.Optical(), p.Radar(), observedFrom(*p), p.LastSeen, parcel.ID)

	return err
}

func affected(res sql.Result, err error) (int64, error) {
	if err != nil {
		return 0, err
	}

	return res.RowsAffected()
}

// observedFrom je poslednji čist snimak pre promene, a bez njega prvi sumnjiv.
func observedFrom(d Detection) time.Time {
	if d.LastClear.IsZero() {
		return d.FirstSeen
	}

	return d.LastClear
}

// confidence: optika i radar zajedno su pouzdani, sama optika verovatna, a sam radar (zimi
// smrznuto tlo i sneg) i mala parcela su moguća promena koju treba proveriti na terenu.
func confidence(d Detection, parcelHa float64) string {
	switch {
	case !d.Optical() || parcelHa < smallChangeHa:
		return "low"
	case d.Radar():
		return "high"
	default:
		return "medium"
	}
}

func notify(ctx context.Context, webURL string, parcel models.Parcel, dates []time.Time) error {
	owner, err := model.Find[models.User](ctx, parcel.UserID)
	if err != nil {
		return err
	}
	if owner.EmailVerifiedAt == nil {
		return nil
	}
	last := dates[len(dates)-1]
	seen := last.Format("2. 1. 2006.")
	if len(dates) > 1 {
		seen = fmt.Sprintf("%s (i još %d)", seen, len(dates)-1)
	}

	return mail.To(owner).Queue(ctx, mail.Message{
		Subject: fmt.Sprintf("Noro: promena na parceli %s", parcel.Name),
		Text: fmt.Sprintf("Zdravo %s,\n\nna parceli %s satelit je video promenu vegetacije, na snimku od %s.\n\n"+
			"Pogledaj upozorenje u aplikaciji:\n%s/alerts\n\n"+
			"Kad proveriš, javi nam u aplikaciji da li je promena tačna, lažna uzbuna ili tvoja seča. Tako upozorenja postaju preciznija.\n\nNoro\n\n"+
			"Sadrži izmenjene Copernicus Sentinel podatke %d.",
			owner.Name, parcel.Name, seen, webURL, last.Year()),
	})
}
