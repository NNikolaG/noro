package models

import (
	"time"
	"uuid"

	"app/platform/geo"
)

// Parcel je parcela korisnika (ugovor: Parcel). AreaHa, Center i MonitoringLimited računa
// baza iz granice (izračunate kolone), pa se nikad ne upisuju.
type Parcel struct {
	ID                 int64            `json:"-"`
	PublicID           uuid.UUID        `json:"-" db:",default"`
	UserID             int64            `json:"-"`
	Name               string           `json:"-"`
	LandType           string           `json:"-"`
	Geometry           geo.MultiPolygon `json:"-"`
	AreaHa             float64          `json:"-" db:",default"`
	Center             geo.Location     `json:"-" db:",default"`
	MonitoringLimited  bool             `json:"-" db:",default"`
	MonitoringStatus   string           `json:"-" db:",default"`
	MonitoringPausedBy *string          `json:"-"`
	Place              *string          `json:"-"`
	PinnedAt           *time.Time       `json:"-"`
	GeometryUpdatedAt  time.Time        `json:"-" db:",default"`
	CreatedAt          time.Time        `json:"-"`
	UpdatedAt          time.Time        `json:"-"`
}
