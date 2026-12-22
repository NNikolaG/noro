package jobs

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/queue"
	"go.laravel.com/rate"

	"app/alerts"
	"app/observations"
	"app/services"
)

// MonitorParcel dopunjuje merenja parcele sa satelita i pokreće detektor nad njima.
type MonitorParcel struct {
	ParcelID int64
}

func (MonitorParcel) JobName() string { return "observations.monitor-parcel" }

func (MonitorParcel) JobOptions() queue.Options {
	return queue.Options{Tries: 3, Backoff: []time.Duration{time.Minute, 10 * time.Minute}, Timeout: 15 * time.Minute}
}

func (j MonitorParcel) Handle(ctx context.Context) error {
	s := services.From(ctx)
	if !s.Monitoring.Enabled || s.Monitoring.Source == nil {
		return nil
	}
	err := observations.Fetch(ctx, s.Monitoring.Source, j.ParcelID)
	switch {
	case db.IsNotFound(err):
		return nil // parcela je obrisana dok je posao čekao
	case errors.Is(err, observations.ErrBoundaryChanged):
		return nil // nova granica je već na redu (parcels.Update)
	case errors.Is(err, observations.ErrQuota):
		slog.WarnContext(ctx, "nadzor čeka sledeći mesec: kvota izvora je potrošena", "parcel_id", j.ParcelID)
		return nil
	case err != nil:
		return err
	}
	_, err = alerts.Evaluate(ctx, s.Identity.WebURL, j.ParcelID)

	return err
}

// DispatchMonitoring stavlja u red parcele pod nadzorom kojima su merenja starija od
// intervala iz paketa vlasnika (i nove, koje ih nemaju), samo za naloge iz
// Monitoring.OnlyEmails kad taj spisak nije prazan. Isključen nadzor ne radi ništa.
func DispatchMonitoring(ctx context.Context) error {
	return dispatch(ctx, nil)
}

// StartMonitoring stavlja parcelu u red odmah, da vlasnik ne čeka raspored: novu, sa novom
// granicom ili nastavljenu, ako joj je merenje dospelo. Najviše tri
// puta na sat po nalogu, jer svaki prvi pregled troši kvotu izvora; ostale parcele uzima
// raspored. Greška se samo beleži: parcela je sačuvana, a raspored je svakako uzima.
func StartMonitoring(ctx context.Context, userID, parcelID int64) {
	if !services.From(ctx).Monitoring.Enabled {
		return
	}
	if _, err := rate.Attempt(ctx, fmt.Sprintf("first-check:%d", userID), rate.PerHour(3)); err != nil {
		return
	}
	if err := dispatch(ctx, &parcelID); err != nil {
		slog.ErrorContext(ctx, "prvi pregled čeka raspored", "parcel_id", parcelID, "error", err)
	}
}

// dispatch stavlja u red dospele parcele, ili samo zadatu.
func dispatch(ctx context.Context, parcelID *int64) error {
	m := services.From(ctx).Monitoring
	if !m.Enabled {
		return nil
	}
	var due []int64
	err := db.Transaction(ctx, func(ctx context.Context) error {
		var err error
		only := "true"
		args := []any{}
		if len(m.OnlyEmails) > 0 {
			only = "p.user_id in (select id from users where email in (" + strings.TrimSuffix(strings.Repeat("?, ", len(m.OnlyEmails)), ", ") + "))"
			for _, e := range m.OnlyEmails {
				args = append(args, e)
			}
		}
		if parcelID != nil {
			only += " and p.id = ?"
			args = append(args, *parcelID)
		}
		due, err = db.Select[int64](ctx, fmt.Sprintf(`
			update parcels set observations_queued_at = now()
			where id in (
				select p.id from parcels p cross join lateral billing_status(p.user_id) b
				where p.monitoring_status = 'active' and %s
					and (p.observations_queued_at is null or p.observations_queued_at < now() - make_interval(days => b.monitoring_interval_days))
				order by p.observations_queued_at nulls first, p.id
				limit 500
				for update of p skip locked
			)
			returning id`, only), args...)
		if err != nil {
			return err
		}
		for _, id := range due {
			if _, err := queue.Dispatch(ctx, MonitorParcel{ParcelID: id}); err != nil {
				return err
			}
		}

		return nil
	})

	return err
}
