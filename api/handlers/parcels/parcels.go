package parcels

import (
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/jobs"
	"app/models"
	"app/parcels"
	"app/platform/geo"
	"app/platform/page"
)

// Index: parcele korisnika sa granicama (ugovor: listParcels).
func Index(r *web.Request) *web.Response {
	paginator, err := parcels.Of(r.User[models.User]()).CursorPaginate(r, page.Of(r))
	if err != nil {
		return web.Fail(err)
	}

	data, err := parcels.Views(r, paginator.Items())
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(page.List[parcels.View, page.Meta]{Data: data, Meta: page.MetaOf(paginator)})
}

type StoreParcel struct {
	Name     string    `json:"name"`
	LandType string    `json:"land_type"`
	Geometry geo.Input `json:"geometry"`
}

func (f *StoreParcel) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, nameRules()...),
		rule.Field(&f.LandType, landTypeRules()...),
		rule.Field(&f.Geometry, rule.Required.Message("Nacrtaj granicu parcele."), parcels.GeometryRule{}),
	)
}

// Store: nova parcela (ugovor: createParcel).
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreParcel]()
	if err != nil {
		return web.Fail(err)
	}
	g, err := form.Geometry.MultiPolygon()
	if err != nil {
		return web.Fail(err)
	}
	p, err := parcels.Create(r, r.User[models.User](), form.Name, form.LandType, g)
	if err != nil {
		return web.Fail(err)
	}
	jobs.StartMonitoring(r, p.UserID, p.ID)

	return view(r, p, http.StatusCreated)
}

// Show: jedna parcela (ugovor: getParcel).
func Show(r *web.Request) *web.Response {
	p, err := parcels.Find(r, r.User[models.User](), r.PathValue("parcelId"))
	if err != nil {
		return web.Fail(err)
	}

	return view(r, p, http.StatusOK)
}

type UpdateParcel struct {
	Name             validation.Sometimes[string]    `json:"name"`
	LandType         validation.Sometimes[string]    `json:"land_type"`
	Geometry         validation.Sometimes[geo.Input] `json:"geometry"`
	MonitoringStatus validation.Sometimes[string]    `json:"monitoring_status"`
	Pinned           validation.Sometimes[bool]      `json:"pinned"`
}

func (f *UpdateParcel) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, nameRules()...),
		rule.Field(&f.LandType, landTypeRules()...),
		rule.Field(&f.Geometry, rule.Required.Message("Nacrtaj granicu parcele."), parcels.GeometryRule{}),
		rule.Field(&f.MonitoringStatus, rule.In("active", "paused").Message("Nadzor može biti aktivan ili pauziran.")),
	)
}

// Update: izmena imena, tipa, granice, nadzora ili kačenja; samo poslata polja (ugovor: updateParcel).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateParcel]()
	if err != nil {
		return web.Fail(err)
	}
	p, err := parcels.Find(r, r.User[models.User](), r.PathValue("parcelId"))
	if err != nil {
		return web.Fail(err)
	}
	values := db.Values{"name": form.Name, "land_type": form.LandType}
	if in, ok := form.Geometry.Get(); ok {
		g, err := in.MultiPolygon()
		if err != nil {
			return web.Fail(err)
		}
		values["geometry"] = g
	}
	if status, ok := form.MonitoringStatus.Get(); ok && status != p.MonitoringStatus {
		values["monitoring_status"] = status
		values["monitoring_paused_by"] = map[string]any{"paused": "user", "active": nil}[status]
	}
	boundaryAt, wasActive := p.GeometryUpdatedAt, p.MonitoringStatus == "active"
	var pinned *bool
	if v, ok := form.Pinned.Get(); ok {
		pinned = &v
	}
	p, err = parcels.Update(r, p, values, pinned)
	if err != nil {
		return web.Fail(err)
	}
	if !p.GeometryUpdatedAt.Equal(boundaryAt) || (!wasActive && p.MonitoringStatus == "active") {
		jobs.StartMonitoring(r, p.UserID, p.ID)
	}

	return view(r, p, http.StatusOK)
}

func view(r *web.Request, p *models.Parcel, status int) *web.Response {
	v, err := parcels.ViewOf(r, p)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(v).WithStatus(status)
}

// Destroy: trajno brisanje parcele i njenih upozorenja (ugovor: deleteParcel).
func Destroy(r *web.Request) *web.Response {
	p, err := parcels.Find(r, r.User[models.User](), r.PathValue("parcelId"))
	if err != nil {
		return web.Fail(err)
	}
	if err := parcels.Delete(r, p); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func nameRules() []validation.Rule {
	return []validation.Rule{
		rule.Required.Message("Unesi ime parcele."),
		rule.Max(100).Message("Ime parcele može imati najviše :max znakova."),
	}
}

func landTypeRules() []validation.Rule {
	return []validation.Rule{
		rule.Required.Message("Izaberi vrstu zemljišta."),
		rule.In(parcels.LandTypes...).Message("Vrsta zemljišta mora biti šuma, voćnjak, njiva, livada ili plac."),
	}
}
