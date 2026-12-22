package bootstrap

import (
	"os"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/postgres"
	"go.laravel.com/web"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/database/seeders"
	"app/jobs"
	"app/listeners"
	"app/platform/problem"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",

			APIPrefix: "/v1",
		},

		// Iza proksija koji drži HTTPS adresa posetioca stiže u X-Forwarded-For. Bez ovoga bi svi
		// imali adresu proksija, pa bi ograničenje pokušaja prijave važilo za sve zajedno.
		Middleware: func(m *laravel.Middleware, _ *config.Config) {
			if proxies := os.Getenv("TRUSTED_PROXIES"); proxies != "" {
				m.Proxies = strings.Split(proxies, ",")
			}
		},

		Drivers:    []db.Driver{postgres.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,
		Seeders:    seeders.All,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),
		// Sve greške izlaze kao RFC 9457 problem+json (ugovor).
		Errors: web.Errors{Render: problem.Render},
	}
}
