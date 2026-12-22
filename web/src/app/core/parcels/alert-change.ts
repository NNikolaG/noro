import type { ParcelAlert } from './parcel';

const percent = new Intl.NumberFormat('sr-Latn', { style: 'percent', maximumSignificantDigits: 2 });

/** Granica je menjana posle otkrivanja promene, pa se zona odnosi na prethodnu granicu i ne crta se. */
export function isStale({ createdAt, parcel }: ParcelAlert): boolean {
  return Date.parse(createdAt) < Date.parse(parcel.geometryUpdatedAt);
}

/** Potvrđeno upozorenje koje čeka odgovor vlasnika. Moguća promena ne traži odgovor (odluka 0017). */
export function isUnanswered({ status, feedback }: ParcelAlert): boolean {
  return status === 'confirmed' && feedback === null;
}

/** Udeo promene u površini parcele („12%”); null kad promena nije izmerena. */
export function changeShare({ area, parcel }: ParcelAlert): string | null {
  return area !== null && parcel.area > 0 ? percent.format(area / parcel.area) : null;
}
