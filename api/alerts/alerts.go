// Package alerts je domen upozorenja (docs/arhitektura.md): otkrivene promene na parcelama
// i odgovor korisnika na njih. Upozorenja upisuje obrada; ovde se čitaju i dobijaju odgovor.
package alerts

import (
	"context"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/platform/geo"
	"app/platform/problem"
)

// Feedbacks su odgovori korisnika iz ugovora (AlertFeedback).
var Feedbacks = []string{"confirmed", "false_alarm", "own_activity"}

var ErrNotFound = problem.New(http.StatusNotFound, "not-found", "Nije pronađeno")

// Of su upozorenja sa svih parcela korisnika, najnovija prvo, zajedno sa ranijim promenama
// (status earlier), koje nisu upozorenja; Listed je bez njih.
func Of(user *models.User) *model.Builder[models.Alert] {
	owned := model.Query[models.Parcel]().WhereEq("user_id", user.ID).Select("id")

	return model.Query[models.Alert]().WhereIn("parcel_id", owned).Latest("created_at").Latest("public_id")
}

// Listed su upozorenja za listu: bez promena od pre dodavanja parcele (odluka 0018).
func Listed(user *models.User) *model.Builder[models.Alert] {
	return Of(user).Where("status", "<>", "earlier")
}

// Unanswered je broj potvrđenih upozorenja bez odgovora, za sve parcele korisnika. Kandidati
// se ne broje: oni su tihi (odluka 0017).
func Unanswered(ctx context.Context, user *models.User) (int, error) {
	return Of(user).WhereEq("status", "confirmed").WhereNull("feedback").Count(ctx)
}

// Find vraća upozorenje sa parcele korisnika; tuđe ili nepostojeće je ErrNotFound.
func Find(ctx context.Context, user *models.User, publicID string) (*models.Alert, error) {
	id, err := uuid.Parse(publicID)
	if err != nil {
		return nil, ErrNotFound
	}
	a, err := Of(user).WhereEq("public_id", id).With("parcel").First(ctx)
	if db.IsNotFound(err) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	return &a, nil
}

// SetFeedback upisuje odgovor korisnika; važi poslednji.
func SetFeedback(ctx context.Context, a *models.Alert, feedback string) error {
	return model.Update(ctx, a, db.Values{"feedback": feedback, "feedback_at": date.Now(ctx)})
}

// View je Alert iz ugovora.
type View struct {
	ID                 uuid.UUID        `json:"id"`
	Parcel             ParcelRef        `json:"parcel"`
	Kind               string           `json:"kind"`
	Status             string           `json:"status"`
	Confidence         string           `json:"confidence"`
	Evidence           []string         `json:"evidence"`
	AreaHa             float64          `json:"area_ha"`
	Geometry           geo.MultiPolygon `json:"geometry"`
	Center             geo.Location     `json:"center"`
	Zone               string           `json:"zone"`
	Position           string           `json:"position"`
	ObservedFrom       time.Time        `json:"observed_from"`
	ObservedTo         time.Time        `json:"observed_to"`
	OpticalPausedUntil *time.Time       `json:"optical_paused_until"`
	Feedback           *string          `json:"feedback"`
	CreatedAt          time.Time        `json:"created_at"`
}

// ParcelRef je parcela u upozorenju: dovoljno za listu bez posebnog poziva.
type ParcelRef struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
}

// NewView zahteva učitanu parcelu (With("parcel")).
func NewView(a models.Alert) View {
	evidence := make([]string, 0, 2)
	if a.Optical {
		evidence = append(evidence, "optical")
	}
	if a.Radar {
		evidence = append(evidence, "radar")
	}

	return View{
		ID: a.PublicID, Parcel: ParcelRef{ID: a.Parcel.PublicID, Name: a.Parcel.Name},
		Kind: a.Kind, Status: a.Status, Confidence: a.Confidence, Evidence: evidence, AreaHa: a.AreaHa,
		Zone: a.Zone, Geometry: a.Geometry, Center: a.Center, Position: a.Position,
		ObservedFrom: a.ObservedFrom.UTC(), ObservedTo: a.ObservedTo.UTC(),
		OpticalPausedUntil: utc(a.OpticalPausedUntil), Feedback: a.Feedback,
		CreatedAt: a.CreatedAt.UTC(),
	}
}
