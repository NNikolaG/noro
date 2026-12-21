package plan

import (
	"go.laravel.com/web"

	"app/billing"
	"app/models"
)

// Show: paket korisnika, ograničenja i potrošnja (ugovor: getMyPlan).
func Show(r *web.Request) *web.Response {
	user := r.User[models.User]()
	s, err := billing.StatusOf(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	offer, err := billing.TrialOfferFor(r, user)
	if err != nil {
		return web.Fail(err)
	}

	v := billing.NewView(s)
	v.TrialOffer = offer

	return web.JSON(v)
}
