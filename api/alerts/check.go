package alerts

import (
	"context"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

// CheckView je ParcelCheck iz ugovora: šta je do sada pregledano na parceli (odluka 0018).
type CheckView struct {
	Status         string     `json:"status"`
	FirstCheckedAt *time.Time `json:"first_checked_at"`
	CheckedAt      *time.Time `json:"checked_at"`
	ImagesCount    int        `json:"images_count"`
	FirstImageAt   *time.Time `json:"first_image_at"`
	LastImageAt    *time.Time `json:"last_image_at"`
	ComparedFrom   *time.Time `json:"compared_from"`
	EarlierChanges []View     `json:"earlier_changes"`
}

// CheckOf vraća pregled parcele. Bez reda u parcel_checks parcela još nije pregledana.
func CheckOf(ctx context.Context, parcel *models.Parcel) (CheckView, error) {
	v := CheckView{Status: "pending", EarlierChanges: []View{}}
	type check struct {
		Images       int
		FirstImage   *time.Time
		LastImage    *time.Time
		ComparedFrom *time.Time
		CreatedAt    time.Time
		UpdatedAt    time.Time
	}
	c, err := db.SelectOne[check](ctx, `
		select images, first_image::timestamptz as first_image, last_image::timestamptz as last_image,
			compared_from::timestamptz as compared_from, created_at, updated_at
		from parcel_checks where parcel_id = ?`, parcel.ID)
	if db.IsNotFound(err) {
		return v, nil
	}
	if err != nil {
		return v, err
	}
	v.Status = "completed"
	if c.ComparedFrom == nil {
		v.Status = "insufficient"
	}
	v.FirstCheckedAt, v.CheckedAt, v.ImagesCount = utc(&c.CreatedAt), utc(&c.UpdatedAt), c.Images
	v.FirstImageAt, v.LastImageAt, v.ComparedFrom = utc(c.FirstImage), utc(c.LastImage), utc(c.ComparedFrom)

	earlier, err := model.Query[models.Alert]().WhereEq("parcel_id", parcel.ID).WhereEq("status", "earlier").
		With("parcel").Latest("observed_to").Latest("public_id").Get(ctx)
	if err != nil {
		return v, err
	}
	for _, a := range earlier {
		v.EarlierChanges = append(v.EarlierChanges, NewView(a))
	}

	return v, nil
}

func saveCheck(ctx context.Context, parcelID int64, c Coverage) error {
	_, err := db.Exec(ctx, `
		insert into parcel_checks (parcel_id, images, first_image, last_image, compared_from) values (?, ?, ?, ?, ?)
		on conflict (parcel_id) do update set images = excluded.images, first_image = excluded.first_image,
			last_image = excluded.last_image, compared_from = excluded.compared_from, updated_at = now()`,
		parcelID, c.Images, day(c.First), day(c.Last), day(c.ComparedFrom))

	return err
}

// day je datum za bazu; nulto vreme je null.
func day(t time.Time) *string {
	if t.IsZero() {
		return nil
	}
	s := t.Format(time.DateOnly)

	return &s
}

func utc(t *time.Time) *time.Time {
	if t == nil {
		return nil
	}
	u := t.UTC()

	return &u
}
