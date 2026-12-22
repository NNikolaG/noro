import type { ParcelAlert } from './parcel';

const percent = new Intl.NumberFormat('sr-Latn', { style: 'percent', maximumSignificantDigits: 2 });

/** Granica je menjana posle otkrivanja promene, pa se zona odnosi na prethodnu granicu i ne crta se. */
export function isStale({ createdAt, parcel }: ParcelAlert): boolean {
  return Date.parse(createdAt) < Date.parse(parcel.geometryUpdatedAt);
}

/** Udeo promene u površini parcele („12%”); null kad promena nije izmerena. */
export function changeShare({ area, parcel }: ParcelAlert): string | null {
  return area !== null && parcel.area > 0 ? percent.format(area / parcel.area) : null;
}
