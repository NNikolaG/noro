package export

import (
	"fmt"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/rate"
	"go.laravel.com/web"

	"app/alerts"
	"app/billing"
	"app/identity"
	"app/models"
	"app/parcels"
)

type view struct {
	ExportedAt time.Time              `json:"exported_at"`
	User       identity.UserView      `json:"user"`
	Plan       billing.View           `json:"plan"`
	Sessions   []identity.SessionView `json:"sessions"`
	Parcels    []parcels.View         `json:"parcels"`
	Alerts     []alerts.View          `json:"alerts"`
}

// Show: svi podaci naloga kao jedan JSON fajl (ugovor: exportMyData).
func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()
	if _, err := rate.Attempt(r, fmt.Sprintf("export:%d", user.ID), rate.PerHour(10)); err != nil {
		return web.Fail(err)
	}
	status, err := billing.StatusOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}
	sessions, err := identity.ActiveSessions(r, user.ID).Get(r)
	if err != nil {
		return web.Fail(err)
	}
	owned, err := parcels.Of(user).Get(r)
	if err != nil {
		return web.Fail(err)
	}
	parcelViews, err := parcels.Views(r, owned)
	if err != nil {
		return web.Fail(err)
	}
	found, err := alerts.Of(user).With("parcel").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	now := date.Now(r).UTC()
	v := view{
		ExportedAt: now, User: identity.NewUserView(*user), Plan: billing.NewView(status),
		Sessions: make([]identity.SessionView, 0, len(sessions)),
		Parcels:  parcelViews,
		Alerts:   make([]alerts.View, 0, len(found)),
	}
	current := identity.CurrentSession(r)
	for _, s := range sessions {
		v.Sessions = append(v.Sessions, identity.NewSessionView(s, current))
	}
	for _, a := range found {
		v.Alerts = append(v.Alerts, alerts.NewView(a))
	}

	return web.JSON(v).WithHeader("Content-Disposition", fmt.Sprintf(`attachment; filename="noro-izvoz-%s.json"`, now.Format(time.DateOnly)))
}
