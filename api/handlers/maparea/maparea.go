// Package maparea daje klijentu oblast koju Noro pokriva (odluka 0019).
package maparea

import (
	"go.laravel.com/web"

	"app/parcels"
)

// Show: oblast za mapu i proveru mesta (ugovor: getMapArea).
func Show(r *web.Request) *web.Response {
	area, err := parcels.CoverageOf(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(area)
}
