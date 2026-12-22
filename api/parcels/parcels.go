// Package parcels je domen parcela (docs/arhitektura.md): crtanje, izmena i brisanje.
package parcels

import (
	"context"
	"fmt"
	"net/http"
	"reflect"
	"strconv"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/billing"
	"app/models"
	"app/platform/geo"
	"app/platform/problem"
)

// Pravila za granicu iz ugovora (createParcel). Granica od 300 ha važi dok naplata ne
// odredi granice po paketu.
const (
	MaxAreaHa = 300
	MaxPoints = 10_000
)

// Oblast Srbije i susednih zemalja (odluka vlasnika proizvoda), kao pravougaonik.
var regionLo, regionHi = geo.Point{13, 39}, geo.Point{30, 49}

// LandTypes su vrste zemljišta iz ugovora (LandType).
var LandTypes = []string{"forest", "orchard", "field", "meadow", "plot"}

var ErrNotFound = problem.New(http.StatusNotFound, "not-found", "Nije pronađeno")

// GeometryRule proverava granicu koju je klijent poslao (geo.Input): oblik GeoJSON-a, broj
// tačaka, oblast i površinu. Samopresecanja ispravlja baza pri upisu (parcels_clean_geometry).
type GeometryRule struct{}

func (GeometryRule) Validate(_ context.Context, f validation.Field) error {
	v, ok := f.Bound()
	if !ok {
		return nil
	}
	in, ok := v.(geo.Input)
	if !ok {
		return nil
	}
	if msg := geometryProblem(in); msg != "" {
		return f.Fail(msg)
	}

	return nil
}

func geometryProblem(in geo.Input) string {
	g, err := in.MultiPolygon()
	if err != nil {
		return "Granica nije ispravan GeoJSON Polygon ili MultiPolygon sa zatvorenim prstenovima."
	}

	return boundaryProblem(g)
}

// boundaryProblem su pravila za granicu koja ne traže bazu: broj tačaka, oblast i površina.
func boundaryProblem(g geo.MultiPolygon) string {
	if g.NumPoints() > MaxPoints {
		return fmt.Sprintf("Granica može imati najviše %d tačaka.", MaxPoints)
	}
	lo, hi := g.Bounds()
	if lo[0] < regionLo[0] || lo[1] < regionLo[1] || hi[0] > regionHi[0] || hi[1] > regionHi[1] {
		return "Granica je van oblasti koju pratimo (Srbija i susedne zemlje)."
	}
	if !g.HasArea() {
		return "Granica nema površinu. Nacrtaj bar tri tačke koje nisu na istoj liniji."
	}

	return ""
}

// Of su parcele korisnika, po imenu (srpski redosled iz kolone), pa po public_id: kursor
// nosi vrednosti sortiranja, a interni id ne sme da izađe iz API-ja.
func Of(user *models.User) *model.Builder[models.Parcel] {
	return model.Query[models.Parcel]().WhereEq("user_id", user.ID).OrderBy("name").OrderBy("public_id")
}

// Find vraća parcelu korisnika; tuđa ili nepostojeća je ErrNotFound.
func Find(ctx context.Context, user *models.User, publicID string) (*models.Parcel, error) {
	id, err := uuid.Parse(publicID)
	if err != nil {
		return nil, ErrNotFound
	}
	p, err := model.Query[models.Parcel]().WhereEq("user_id", user.ID).WhereEq("public_id", id).First(ctx)
	if db.IsNotFound(err) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	return &p, nil
}

// Create upisuje parcelu i vraća je onakvu kakvu ju je baza sačuvala (očišćena granica,
// površina, sredina). Parcela mora da stane u paket korisnika.
func Create(ctx context.Context, user *models.User, name, landType string, g geo.MultiPolygon) (*models.Parcel, error) {
	return db.TransactionValue(ctx, func(ctx context.Context) (*models.Parcel, error) {
		if err := billing.Lock(ctx, user.ID); err != nil {
			return nil, err
		}
		p := models.Parcel{UserID: user.ID, Name: name, LandType: landType, Geometry: g, GeometryUpdatedAt: date.Now(ctx)}
		if err := model.Create(ctx, &p); err != nil {
			return nil, err
		}
		saved, err := reload(ctx, p.ID)
		if err != nil {
			return nil, err
		}

		return saved, billing.EnsureWithin(ctx, user.ID)
	})
}

// Update menja samo poslata polja (validation.Sometimes u values). Uz granicu koja se
// razlikuje od sačuvane ide i vreme njene izmene. Istu granicu okvir ne upisuje, a granicu
// koja posle čišćenja ispadne ista okidač vraća na staro vreme. Nastavak nadzora i veća
// granica moraju da stanu u paket; ostalo prolazi i kad je korisnik već preko paketa.
// pinned nil ne menja kačenje.
func Update(ctx context.Context, p *models.Parcel, values db.Values, pinned *bool) (*models.Parcel, error) {
	if g, ok := values["geometry"].(geo.MultiPolygon); ok && !reflect.DeepEqual(g, p.Geometry) {
		values["geometry_updated_at"] = date.Now(ctx)
	}
	areaBefore, wasActive, boundaryAt := p.AreaHa, p.MonitoringStatus == "active", p.GeometryUpdatedAt

	return db.TransactionValue(ctx, func(ctx context.Context) (*models.Parcel, error) {
		if err := billing.Lock(ctx, p.UserID); err != nil {
			return nil, err
		}
		if err := model.Update(ctx, p, values); err != nil {
			return nil, err
		}
		if pinned != nil {
			// Mimo modela, da kačenje ne promeni updated_at.
			if _, err := db.Exec(ctx, "update parcels set pinned_at = case when ? then coalesce(pinned_at, now()) end where id = ?", *pinned, p.ID); err != nil {
				return nil, err
			}
		}
		saved, err := reload(ctx, p.ID)
		if err == nil && !saved.GeometryUpdatedAt.Equal(boundaryAt) {
			// Merenja su za staru granicu: nova je na redu odmah, a ne po isteku intervala.
			_, err = db.Exec(ctx, "update parcels set observations_queued_at = null where id = ?", p.ID)
		}
		if err != nil || saved.MonitoringStatus != "active" || (wasActive && saved.AreaHa <= areaBefore) {
			return saved, err
		}

		return saved, billing.EnsureWithin(ctx, p.UserID)
	})
}

// Delete trajno briše parcelu; baza briše i njena upozorenja (on delete cascade).
func Delete(ctx context.Context, p *models.Parcel) error {
	return model.Delete(ctx, p)
}

// reload čita parcelu posle upisa i proverava površinu, koju zna tek baza. Prevelika
// parcela poništava transakciju.
func reload(ctx context.Context, id int64) (*models.Parcel, error) {
	p, err := model.Find[models.Parcel](ctx, id)
	if err != nil {
		return nil, err
	}
	if msg := areaProblem(p.AreaHa); msg != "" {
		return nil, fieldError("geometry", msg)
	}

	return &p, nil
}

// View je Parcel iz ugovora.
type View struct {
	ID                 uuid.UUID        `json:"id"`
	Name               string           `json:"name"`
	LandType           string           `json:"land_type"`
	Geometry           geo.MultiPolygon `json:"geometry"`
	AreaHa             float64          `json:"area_ha"`
	Center             geo.Location     `json:"center"`
	Place              *string          `json:"place"`
	MonitoringStatus   string           `json:"monitoring_status"`
	MonitoringPausedBy *string          `json:"monitoring_paused_by"`
	MonitoringLimited  bool             `json:"monitoring_limited"`
	PinnedAt           *time.Time       `json:"pinned_at"`
	Check              CheckSummary     `json:"check"`
	GeometryUpdatedAt  time.Time        `json:"geometry_updated_at"`
	CreatedAt          time.Time        `json:"created_at"`
	UpdatedAt          time.Time        `json:"updated_at"`
}

// CheckSummary je ParcelCheckSummary iz ugovora.
type CheckSummary struct {
	Status    string     `json:"status"`
	CheckedAt *time.Time `json:"checked_at"`
}

// Views su parcele za odgovor, sa sažetkom pregleda pročitanim jednim upitom za sve.
func Views(ctx context.Context, list []models.Parcel) ([]View, error) {
	out := make([]View, 0, len(list))
	if len(list) == 0 {
		return out, nil
	}
	ids := make([]any, len(list))
	for i, p := range list {
		ids[i] = p.ID
	}
	type row struct {
		ParcelID  int64
		Status    string
		UpdatedAt time.Time
	}
	// Isto pravilo za status kao alerts.CheckOf.
	rows, err := db.Select[row](ctx, `
		select parcel_id, case when compared_from is null then 'insufficient' else 'completed' end as status, updated_at
		from parcel_checks where parcel_id in (`+strings.TrimSuffix(strings.Repeat("?, ", len(ids)), ", ")+")", ids...)
	if err != nil {
		return nil, err
	}
	checks := make(map[int64]CheckSummary, len(rows))
	for _, r := range rows {
		checks[r.ParcelID] = CheckSummary{Status: r.Status, CheckedAt: utc(&r.UpdatedAt)}
	}
	for _, p := range list {
		check, ok := checks[p.ID]
		if !ok {
			check.Status = "pending"
		}
		out = append(out, newView(p, check))
	}

	return out, nil
}

// ViewOf je jedna parcela za odgovor.
func ViewOf(ctx context.Context, p *models.Parcel) (View, error) {
	views, err := Views(ctx, []models.Parcel{*p})
	if err != nil {
		return View{}, err
	}

	return views[0], nil
}

func utc(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()

	return &u
}

func newView(p models.Parcel, check CheckSummary) View {
	return View{
		ID: p.PublicID, Name: p.Name, LandType: p.LandType, Geometry: p.Geometry, AreaHa: p.AreaHa,
		Center: p.Center, Place: p.Place, MonitoringStatus: p.MonitoringStatus, MonitoringPausedBy: p.MonitoringPausedBy, MonitoringLimited: p.MonitoringLimited,
		PinnedAt: utc(p.PinnedAt), Check: check,
		GeometryUpdatedAt: p.GeometryUpdatedAt.UTC(), CreatedAt: p.CreatedAt.UTC(), UpdatedAt: p.UpdatedAt.UTC(),
	}
}

// areaProblem je pravilo za površinu, koju zna tek baza.
func areaProblem(ha float64) string {
	if ha <= MaxAreaHa {
		return ""
	}

	return fmt.Sprintf("Parcela može imati najviše %d ha, a ova ima %s ha.", MaxAreaHa,
		strings.Replace(strconv.FormatFloat(ha, 'f', 2, 64), ".", ",", 1))
}

// fieldError je greška 422 na jednom polju, za proveru koja ne stane u pravila validacije.
func fieldError(field, msg string) error {
	return &web.InputError{Fields: validation.Errors{{Field: field, Messages: []string{msg}}}}
}
