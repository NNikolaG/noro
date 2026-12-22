package billing

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/models"
)

// trialEndingDays je koliko dana pre kraja probnog perioda stiže podsetnik.
const trialEndingDays = 5

// trialEnding su probni periodi t koji uskoro ističu, a korisnik još nije obavešten. Preskače
// korisnika kome paket ostaje i posle probe: pretplata iz naplate koja se obnavlja, ili bilo
// koja koja traje duže.
const trialEnding = `
	t.source = 'trial' and t.status = 'active' and t.ending_notified_at is null
	and t.ends_at > now() and t.ends_at <= now() + make_interval(days => ?)
	and not exists (
		select 1 from subscriptions o
		where o.user_id = t.user_id and o.id <> t.id and o.status in ('active', 'grace_period', 'canceled')
		  and (o.ends_at is null or o.ends_at > t.ends_at
		       or (o.source <> 'manual' and o.status <> 'canceled' and o.ends_at > now()))
	)`

// NotifyTrialsEnding javlja mejlom, jednom po nalogu, da probni period uskoro ističe i šta
// besplatan paket nastavlja da prati.
func NotifyTrialsEnding(ctx context.Context, webURL string) error {
	ids, err := db.Select[int64](ctx, `
		select t.user_id from subscriptions t join users u on u.id = t.user_id
		where not u.suspended and u.email_verified_at is not null and `+trialEnding, trialEndingDays)
	if err != nil {
		return err
	}
	var errs []error
	for _, id := range ids {
		errs = append(errs, notifyTrialEnding(ctx, webURL, id))
	}

	return errors.Join(errs...)
}

func notifyTrialEnding(ctx context.Context, webURL string, userID int64) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := Lock(ctx, userID); err != nil {
			return err
		}
		// Uslov se proverava ponovo pod zaključanim korisnikom: u međuvremenu je mogao da kupi paket.
		ends, err := db.Select[string](ctx, `
			update subscriptions t set ending_notified_at = now()
			where t.user_id = ? and `+trialEnding+`
			returning to_char(t.ends_at at time zone 'Europe/Belgrade', 'FMDD. FMMM. YYYY.')`, userID, trialEndingDays)
		if err != nil || len(ends) == 0 {
			return err
		}
		user, err := model.Find[models.User](ctx, userID)
		if err != nil {
			return err
		}
		now, err := StatusOf(ctx, userID)
		if err != nil {
			return err
		}
		next, err := db.SelectOne[Status](ctx, `
			select name as plan_name, max_parcels, max_area_ha::float8 as max_area_ha, radar, monitoring_interval_days
			from plans where is_default`)
		if err != nil {
			return err
		}

		return mail.To(user).Queue(ctx, mail.Message{
			Subject: "Noro: probni period ističe " + ends[0],
			Text: fmt.Sprintf("Zdravo %s,\n\ntvoj probni period paketa %s ističe %s %s\n\n"+
				"Ako želiš da zadržiš sve što sada imaš, izaberi paket:\n%s/account/plan\n\n"+
				"Ne moraš ništa da otkazuješ i ništa ti se neće naplatiti.\n\nNoro",
				user.Name, now.PlanName, ends[0], afterTrial(now, next), webURL),
		})
	})
}

// afterTrial kaže šta se menja prelaskom sa paketa now na next, prema parcelama koje se sada prate.
func afterTrial(now, next Status) string {
	lines := []string{fmt.Sprintf("Posle toga imaš paket %s, koji pokriva %s.", next.PlanName, next.limitsText())}
	if (next.MaxParcels != nil && now.Parcels > *next.MaxParcels) || (next.MaxAreaHa != nil && now.AreaHa > *next.MaxAreaHa) {
		lines = append(lines, fmt.Sprintf("Sada pratimo %s, ukupno %s ha. Praćenje onoga što ne staje u paket biće pauzirano, "+
			"a parcele i njihova upozorenja ostaju sačuvani.", parcelsText(now.Parcels), hectares(now.AreaHa)))
	}
	if now.Radar && !next.Radar {
		lines = append(lines, "Taj paket nema radar, pa od oktobra do aprila nema upozorenja o novim promenama.")
	}

	return strings.Join(lines, " ")
}
