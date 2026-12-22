package models

import (
	"time"
	"uuid"

	"app/platform/geo"
)

// Alert je otkrivena promena na parceli (ugovor: Alert). Upisuje ga obrada; korisnik menja
// samo odgovor (Feedback).
type Alert struct {
	ID                 int64            `json:"-"`
	PublicID           uuid.UUID        `json:"-" db:",default"`
	ParcelID           int64            `json:"-"`
	Kind               string           `json:"-"`
	Status             string           `json:"-"`
	Confidence         string           `json:"-"`
	Optical            bool             `json:"-"`
	Radar              bool             `json:"-"`
	Zone               string           `json:"-" db:",default"`
	Geometry           geo.MultiPolygon `json:"-"`
	AreaHa             float64          `json:"-" db:",default"`
	Center             geo.Location     `json:"-" db:",default"`
	Position           string           `json:"-"`
	ObservedFrom       time.Time        `json:"-"`
	ObservedTo         time.Time        `json:"-"`
	OpticalPausedUntil *time.Time       `json:"-"`
	Feedback           *string          `json:"-"`
	FeedbackAt         *time.Time       `json:"-"`
	CreatedAt          time.Time        `json:"-"`
	UpdatedAt          time.Time        `json:"-"`

	Parcel *Parcel `json:"-" model:"belongs_to"`
}
