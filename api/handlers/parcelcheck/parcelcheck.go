package parcelcheck

import (
	"go.laravel.com/web"

	"app/alerts"
	"app/models"
	"app/parcels"
)

// Show: šta je do sada pregledano na parceli (ugovor: getParcelCheck).
func Show(r *web.Request) *web.Response {
	p, err := parcels.Find(r, r.User[models.User](), r.PathValue("parcelId"))
	if err != nil {
		return web.Fail(err)
	}
	check, err := alerts.CheckOf(r, p)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(check)
}
