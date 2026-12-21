package places

import (
	"fmt"

	"go.laravel.com/rate"
	"go.laravel.com/web"

	"app/models"
	"app/places"
)

// Index: pretraga naselja (ugovor: searchPlaces).
func Index(r *web.Request) *web.Response {
	if _, err := rate.Attempt(r, fmt.Sprintf("places:%d", r.User[models.User]().ID), rate.PerMinute(120)); err != nil {
		return web.Fail(err)
	}
	found, err := places.Search(r, r.URL.Query().Get("query"))
	if err != nil {
		return web.Fail(err)
	}
	if found == nil {
		found = []places.Place{}
	}

	return web.JSON(map[string]any{"data": found})
}
