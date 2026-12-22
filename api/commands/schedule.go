package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/billing"
	"app/identity"
	"app/jobs"
	"app/observations"
	"app/services"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	// Istekle pretplate i probni periodi: nadzor se svodi na ono što paket pokriva.
	s.Call("billing-fit-monitoring", billing.FitAllMonitoring).Hourly()
	// Podsetnik pre kraja probnog perioda, pre podne po našem vremenu (raspored radi po UTC).
	s.Call("billing-trials-ending", func(ctx context.Context) error {
		return billing.NotifyTrialsEnding(ctx, services.From(ctx).Identity.WebURL)
	}).DailyAt("08:00")
	// Završene sesije i linkovi iz emaila, i poslovi koji nisu uspeli pre više od 30 dana.
	s.Call("identity-prune-ended", identity.PruneEnded).DailyAt("03:30")
	s.Command("queue:flush --hours=720").DailyAt("03:40")
	s.Call("observations-partitions", observations.CreateNextPartitions).DailyAt("03:50")
	// Nadzor sa satelita (isključen dok MONITORING_ENABLED nije true).
	s.Call("observations-dispatch", jobs.DispatchMonitoring).Hourly()
}
