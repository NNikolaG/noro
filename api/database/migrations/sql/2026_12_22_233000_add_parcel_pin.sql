-- Zakačena parcela (ugovor: Parcel.pinned_at): korisnik je drži pri ruci na svim uređajima. null: nije zakačena.
alter table parcels add column pinned_at timestamptz;
