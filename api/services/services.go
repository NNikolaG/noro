package services

import (
	"context"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/identity"
	"app/observations"
	"app/sources/cdse"
)

type Services struct {
	Identity   identity.Config
	Monitoring Monitoring
	Imagery    Imagery
	// PaddleWebhookSecret je tajna Paddle-ovog odredišta za webhook-ove (pdl_ntfset_...); bez nje
	// API odbija svako obaveštenje Paddle-a.
	PaddleWebhookSecret string
}

// Monitoring je nadzor parcela sa satelita. Isključen je dok se ne uključi u .env
// (MONITORING_ENABLED), jer troši mesečnu kvotu CDSE-a; testovi menjaju Source lažnim izvorom.
type Monitoring struct {
	Enabled bool
	// OnlyEmails: ako nije prazno, nadzor radi samo za parcele ovih naloga (probni rad).
	OnlyEmails []string
	Source     observations.Provider
	// MonthlyPU je mesečna granica potrošnje na kojoj nadzor staje (ista kao u izvoru).
	MonthlyPU float64
}

// Imagery je oštra satelitska podloga mape (docs/satelitska-podloga.md). Bez ključa je nema.
type Imagery struct {
	EsriKey string
	// DrawingAllowed: da li granica sme da se crta preko nje. Isključeno dok se izričito ne uključi,
	// jer za javnu uslugu dozvola za precrtavanje nije potvrđena.
	DrawingAllowed bool
}

func New(env *config.Env, app *laravel.App) Services {
	monthlyPU := float64(env.Int("CDSE_MONTHLY_PU", 9000))

	return Services{
		Identity: identity.Config{
			WebURL:       env.String("WEB_URL", "http://localhost:4200"),
			CookieSecure: env.Bool("AUTH_COOKIE_SECURE", true),
		},
		Monitoring: Monitoring{
			Enabled:    env.Bool("MONITORING_ENABLED", false),
			OnlyEmails: emails(env.String("MONITORING_ONLY_EMAILS", "")),
			Source: &cdse.Client{
				ID:              env.String("CDSE_CLIENT_ID", ""),
				Secret:          env.String("CDSE_CLIENT_SECRET", ""),
				MonthlyRequests: env.Int("CDSE_MONTHLY_REQUESTS", 9000),
				MonthlyPU:       monthlyPU,
			},
			MonthlyPU: monthlyPU,
		},
		Imagery: Imagery{
			EsriKey:        env.String("ESRI_API_KEY", ""),
			DrawingAllowed: env.Bool("ESRI_DRAWING_ALLOWED", false),
		},
		PaddleWebhookSecret: env.String("PADDLE_WEBHOOK_SECRET", ""),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}

// emails je spisak adresa odvojenih zarezom, malim slovima, kako se čuvaju u bazi.
func emails(list string) []string {
	var out []string
	for _, e := range strings.Split(list, ",") {
		if e = strings.ToLower(strings.TrimSpace(e)); e != "" {
			out = append(out, e)
		}
	}

	return out
}
