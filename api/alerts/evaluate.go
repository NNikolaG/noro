package alerts

import (
	"context"
	"database/sql"
	"fmt"
	"slices"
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
// Promena koja je potvrđena pre nego što je parcela dodata nije upozorenje nego ranija promena
// (odluka 0018): vidi se samo uz pregled parcele (CheckOf), bez poruke. Ponovljen posao je bezopasan (jedno upozorenje po danu potvrde), a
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
	// Merenja su za staru granicu, ili su za novu još nepotpuna; ocenjuje ih posao nove granice.
	stale, err := db.SelectOne[bool](ctx, "select observations_geometry_at is not null and (observations_geometry_at <> geometry_updated_at or observations_fetched_at is null) from parcels where id = ?", parcel.ID)
	if err != nil || stale {
		return 0, err
	}
	samples, err := observations.Of(ctx, parcel.ID)
	if err != nil {
		return 0, err
	}
	since := parcel.CreatedAt.UTC().Truncate(24 * time.Hour)

	var created []Detection
	err = db.Transaction(ctx, func(ctx context.Context) error {
		found, pending := DetectParcel(samples, Optical, Radar, &Partial)
		for _, d := range found {
			if d.Confirmed.Before(since) {
				if err := keepEarlier(ctx, parcel, d); err != nil {
					return err
				}
				continue
			}
			isNew, err := confirm(ctx, parcel, d)
			if err != nil {
				return err
			}
			if isNew {
				created = append(created, d)
			}
		}
		if pending != nil && pending.LastSeen.Before(since) {
			pending = nil
		}
		if err := keepCandidate(ctx, parcel, pending); err != nil {
			return err
		}
		coverage := CoverageOf(samples, Optical, Radar)
		if err := saveCheck(ctx, parcel.ID, coverage); err != nil {
			return err
		}
		if err := notifyFirstCheck(ctx, webURL, parcel, coverage, len(created) > 0); err != nil {
			return err
		}
		if len(created) == 0 {
			return nil
		}

		return notify(ctx, webURL, parcel, created)
	})

	return len(created), err
}

// confirm upisuje potvrđenu promenu. Promena koja je već upisana samo dobija nove dokaze;
// kandidat iste promene postaje upozorenje, a bez njega nastaje novo. Kaže da li je upozorenje
// novo (tada ide poruka).
//
// Upisana promena je ista kad se periodi (od poslednjeg čistog do potvrdnog snimka) preklapaju:
// nova granica ili radarska istorija menjaju merenja, pa i dan potvrde.
func confirm(ctx context.Context, parcel models.Parcel, d Detection) (bool, error) {
	n, err := affected(db.Exec(ctx, `
		update alerts set confidence = ?, optical = optical or ?, radar = radar or ?,
			optical_paused_until = coalesce(?, optical_paused_until), updated_at = now()
		where parcel_id = ? and status in ('confirmed', 'earlier') and observed_to > ? and observed_from < ?`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), pausedUntil(d), parcel.ID, observedFrom(d), d.Confirmed))
	if err != nil || n > 0 {
		return false, err
	}
	n, err = affected(db.Exec(ctx, `
		update alerts set status = 'confirmed', confidence = ?, optical = ?, radar = ?,
			observed_from = ?, observed_to = ?, optical_paused_until = ?, updated_at = now()
		where parcel_id = ? and status = 'candidate' and observed_to >= ? and observed_from <= ?`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), observedFrom(d), d.Confirmed, pausedUntil(d),
		parcel.ID, d.FirstSeen, d.Confirmed))
	if err != nil || n > 0 {
		return n > 0, err
	}

	type saved struct {
		Inserted bool
	}
	s, err := db.SelectOne[saved](ctx, `
		insert into alerts (parcel_id, kind, status, confidence, optical, radar, zone, geometry, position, observed_from, observed_to, optical_paused_until)
		select id, 'vegetation_loss', 'confirmed', ?, ?, ?, 'parcel', geometry, 'center', ?, ?, ? from parcels where id = ?
		on conflict (parcel_id, kind, observed_to) where status = 'confirmed' do update set
			optical = alerts.optical or excluded.optical,
			radar = alerts.radar or excluded.radar,
			optical_paused_until = coalesce(excluded.optical_paused_until, alerts.optical_paused_until),
			confidence = excluded.confidence,
			updated_at = now()
		returning xmax = 0 as inserted`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), observedFrom(d), d.Confirmed, pausedUntil(d), parcel.ID)

	return s.Inserted, err
}

// keepEarlier upisuje raniju promenu, ili dopunjuje istu kad stignu nova merenja (npr. radarska
// istorija posle prelaska na plaćeni paket, koja ume i da pomeri dan potvrde). Odgovor vlasnika
// ostaje. Promena za koju već postoji upozorenje ne postaje i ranija promena.
func keepEarlier(ctx context.Context, parcel models.Parcel, d Detection) error {
	n, err := affected(db.Exec(ctx, `
		update alerts set
			confidence = case when status = 'earlier' then ? else confidence end,
			optical = optical or (status = 'earlier' and ?),
			radar = radar or (status = 'earlier' and ?),
			observed_from = case when status = 'earlier' then ? else observed_from end,
			observed_to = case when status = 'earlier' then ? else observed_to end,
			optical_paused_until = case when status = 'earlier' then coalesce(?, optical_paused_until) else optical_paused_until end,
			updated_at = now()
		where parcel_id = ? and status in ('earlier', 'confirmed')
			and observed_to between ? and ?`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), observedFrom(d), d.Confirmed, pausedUntil(d),
		parcel.ID, d.Confirmed.AddDate(0, 0, -SameChangeDays), d.Confirmed.AddDate(0, 0, SameChangeDays)))
	if err != nil || n > 0 {
		return err
	}
	_, err = db.Exec(ctx, `
		insert into alerts (parcel_id, kind, status, confidence, optical, radar, zone, geometry, position, observed_from, observed_to, optical_paused_until)
		select id, 'vegetation_loss', 'earlier', ?, ?, ?, 'parcel', geometry, 'center', ?, ?, ? from parcels where id = ?`,
		confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), observedFrom(d), d.Confirmed, pausedUntil(d), parcel.ID)

	return err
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

// pausedUntil je Detection.PausedUntil za bazu; nulto vreme je null.
func pausedUntil(d Detection) *time.Time {
	if d.PausedUntil.IsZero() {
		return nil
	}

	return &d.PausedUntil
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

// notifyFirstCheck javlja da je prvi pregled gotov: jednom po nalogu, samo na potvrđen email i
// tek kad je bilo sa čim da se poredi. Kad isti pregled šalje i upozorenje, ono je dovoljno.
func notifyFirstCheck(ctx context.Context, webURL string, parcel models.Parcel, c Coverage, alerted bool) error {
	if c.ComparedFrom.IsZero() {
		return nil
	}
	first, err := affected(db.Exec(ctx, `
		update users set first_check_notified_at = now()
		where id = ? and first_check_notified_at is null and email_verified_at is not null`, parcel.UserID))
	if err != nil || first == 0 || alerted {
		return err
	}
	owner, err := model.Find[models.User](ctx, parcel.UserID)
	if err != nil {
		return err
	}
	earlier, err := model.Query[models.Alert]().WhereEq("parcel_id", parcel.ID).WhereEq("status", "earlier").Count(ctx)
	if err != nil {
		return err
	}
	result := "Nismo našli potvrđenu veću promenu. Ne vidimo pojedinačna stabla ni male proredne seče."
	if earlier > 0 {
		result = "Našli smo promenu od pre nego što je parcela dodata. Pogledaj je i javi nam da li znaš za nju."
	}
	if parcel.LandType != "forest" {
		result += " Pravila su proverena na šumi, pa na drugom zemljištu žetva ili košenje mogu da izgledaju kao promena."
	}

	return mail.To(owner).Queue(ctx, mail.Message{
		Subject: fmt.Sprintf("Noro: prvi pregled parcele %s je gotov", parcel.Name),
		Text: fmt.Sprintf("Zdravo %s,\n\npregledali smo satelitske snimke parcele %s. Upotrebljivih snimaka: %d, poslednji od %s "+
			"Poređenje važi za period od %s\n\n%s\n\nPogledaj parcelu:\n%s/parcels?id=%s\n\n"+
			"Nove snimke nastavljamo da pratimo i javljamo ti emailom kad potvrdimo promenu.\n\nNoro\n\n"+
			"Sadrži izmenjene Copernicus Sentinel podatke %d–%d.",
			owner.Name, parcel.Name, c.Images, c.Last.Format("2. 1. 2006."), c.ComparedFrom.Format("2. 1. 2006."),
			result, webURL, parcel.PublicID, c.First.Year(), c.Last.Year()),
	})
}

func notify(ctx context.Context, webURL string, parcel models.Parcel, created []Detection) error {
	owner, err := model.Find[models.User](ctx, parcel.UserID)
	if err != nil {
		return err
	}
	if owner.EmailVerifiedAt == nil {
		return nil
	}
	last := created[len(created)-1].Confirmed
	seen := last.Format("2. 1. 2006.")
	if len(created) > 1 {
		seen = fmt.Sprintf("%s (i još %d).", seen, len(created)-1)
	}
	// Settings.WaitFullBaseline: vlasnik mora da zna da je parcela za to vreme slabije pokrivena.
	pause := ""
	if slices.ContainsFunc(created, Detection.Optical) {
		pause = "Parcela sada izgleda drugačije, pa optički snimci oko 13 meseci nemaju sa čim da se uporede. " +
			"Novu promenu na njoj za to vreme može da otkrije samo radar, ako ga tvoj paket ima.\n\n"
	}

	return mail.To(owner).Queue(ctx, mail.Message{
		Subject: fmt.Sprintf("Noro: promena na parceli %s", parcel.Name),
		Text: fmt.Sprintf("Zdravo %s,\n\nna parceli %s satelit je video promenu vegetacije, na snimku od %s\n\n"+
			"Pogledaj upozorenje u aplikaciji:\n%s/alerts\n\n"+
			"Kad proveriš, javi nam u aplikaciji da li je promena tačna, lažna uzbuna ili tvoja seča. Tako upozorenja postaju preciznija.\n\n%sNoro\n\n"+
			"Sadrži izmenjene Copernicus Sentinel podatke %d.",
			owner.Name, parcel.Name, seen, webURL, pause, last.Year()),
	})
}
