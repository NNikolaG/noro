package alerts

import (
	"errors"

	"go.laravel.com/web"

	"app/alerts"
	"app/models"
	"app/parcels"
	"app/platform/page"
)

type meta struct {
	page.Meta
	UnansweredCount int `json:"unanswered_count"`
}

// Index: upozorenja korisnika, najnovija prvo, po želji za jednu parcelu (ugovor: listAlerts).
// Tuđa, nepostojeća ili neispravna parcel_id daje praznu listu.
func Index(r *web.Request) *web.Response {
	user := r.User[models.User]()
	q := alerts.Listed(user)
	if parcelID := r.URL.Query().Get("parcel_id"); parcelID != "" {
		p, err := parcels.Find(r, user, parcelID)
		switch {
		case errors.Is(err, parcels.ErrNotFound):
			q = q.WhereRaw("false")
		case err != nil:
			return web.Fail(err)
		default:
			q = q.WhereEq("parcel_id", p.ID)
		}
	}

	paginator, err := q.With("parcel").CursorPaginate(r, page.Of(r))
	if err != nil {
		return web.Fail(err)
	}
	unanswered, err := alerts.Unanswered(r, user)
	if err != nil {
		return web.Fail(err)
	}

	data := make([]alerts.View, 0, len(paginator.Items()))
	for _, a := range paginator.Items() {
		data = append(data, alerts.NewView(a))
	}

	return web.JSON(page.List[alerts.View, meta]{Data: data, Meta: meta{Meta: page.MetaOf(paginator), UnansweredCount: unanswered}})
}

// Show: kartica upozorenja (ugovor: getAlert).
func Show(r *web.Request) *web.Response {
	a, err := alerts.Find(r, r.User[models.User](), r.PathValue("alertId"))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(alerts.NewView(*a))
}
