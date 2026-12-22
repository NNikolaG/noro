import type { MultiPolygon } from 'geojson';

import type { Point } from '../../ui/parcel-map/map-data';
import type { AlertRecord, LandType, Parcel, ParcelCheck } from './parcel';
import { sketch } from './sketch';

// Primer parcela i upozorenja za testove, u obliku koji daje ParcelsApi.

const types: Record<LandType, string> = { forest: 'Šuma', orchard: 'Voćnjak', field: 'Njiva', meadow: 'Livada', plot: 'Plac' };

function project(center: Point, area: number, vertices: Point[]) {
  const doubleArea = vertices.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = vertices[(i + 1) % vertices.length];
    return sum + x * nextY - y * nextX;
  }, 0);
  const scale = Math.sqrt(area * 20_000 / Math.abs(doubleArea));
  const longitudeScale = 111_320 * Math.cos(center[1] * Math.PI / 180);
  return (points: Point[]) => [...points, points[0]].map(([x, y]): Point => [
    center[0] + (x - 50) * scale / longitudeScale,
    center[1] + (50 - y) * scale / 111_320,
  ]).reverse();
}

function parcel(id: string, name: string, landType: LandType, area: number, place: string,
                center: Point, vertices: Point[]): Parcel {
  const ring = project(center, area, vertices)(vertices);
  const boundary: MultiPolygon = { type: 'MultiPolygon', coordinates: [[ring]] };
  return {
    id, name, type: types[landType], landType, area, place, center, boundary,
    outline: sketch(ring.slice(0, -1)), pausedBy: null, limited: area < 0.5,
    geometryUpdatedAt: `${new Date().getFullYear()}-09-01T08:00:00Z`,
    pinnedAt: null,
  };
}

const shapes: Record<string, [Point, number, Point[]]> = {
  meadow: [[19.517, 42.837], 4.8, [[28,28], [71,14], [88,42], [73,78], [35,86], [12,58]]],
  forest: [[19.523, 42.839], 12.6, [[17,20], [76,12], [85,37], [63,52], [73,78], [42,90], [15,64]]],
  orchard: [[19.577, 42.955], 1.3, [[30,10], [86,37], [61,88], [10,62]]],
};

export const sampleParcels: readonly Parcel[] = [
  parcel('meadow', 'Gornja livada', 'meadow', 4.8, 'Kolašin', ...pick('meadow')),
  parcel('forest', 'Crni bor', 'forest', 12.6, 'Kolašin', ...pick('forest')),
  parcel('orchard', 'Stari voćnjak', 'orchard', 1.3, 'Mojkovac', ...pick('orchard')),
  parcel('field', 'Polje uz Taru', 'field', 3.2, 'Mojkovac', [19.581, 42.954], [[10,48], [68,10], [90,44], [36,89]]),
];

function pick(id: string): [Point, Point[]] {
  return [shapes[id][0], shapes[id][2]];
}

function zone(id: string, ring: Point[]) {
  const [center, area, vertices] = shapes[id];
  return { type: 'MultiPolygon', coordinates: [[project(center, area, vertices)(ring)]] } satisfies MultiPolygon;
}

/** Dan u oktobru tekuće godine (YYYY-MM-DD), da prikaz ne dobije godinu. */
export const sampleDay = (day: number) => `${new Date().getFullYear()}-10-${String(day).padStart(2, '0')}`;
const year = new Date().getFullYear();

/** Završen pregled bez ranijih promena, posle poslednje izmene granice. */
export const sampleCheck: ParcelCheck = {
  status: 'completed', checkedAt: `${year}-10-22T06:00:00Z`, images: 143,
  firstImage: `${year - 2}-01-03`, lastImage: `${year}-10-21`, comparedFrom: `${year - 1}-01-05`, earlier: [],
};

/** Najnovija prvo, kao iz API-ja. */
export const sampleAlerts: readonly AlertRecord[] = [
  { id: 'north', parcelId: 'forest', title: 'Gubitak vegetacije', status: 'confirmed', date: sampleDay(21), area: 0.24, location: 'Severni deo',
    zone: zone('forest', [[36,22], [48,20], [49,27], [37,29]]), feedback: null, createdAt: `${year}-10-22T06:00:00Z`, opticalUntil: null },
  { id: 'east', parcelId: 'meadow', title: 'Verovatan gubitak vegetacije', status: 'confirmed', date: sampleDay(18), area: 0.12, location: 'Istočni deo',
    zone: zone('meadow', [[63,40], [74,36], [78,44], [66,48]]), feedback: null, createdAt: `${year}-10-19T06:00:00Z`, opticalUntil: null },
  { id: 'south', parcelId: 'orchard', title: 'Gubitak vegetacije, proveri na terenu', status: 'confirmed', date: sampleDay(15), area: 0.05, location: 'Južni deo',
    zone: zone('orchard', [[40,60], [55,62], [50,75]]), feedback: 'confirmed', createdAt: `${year}-10-16T06:00:00Z`, opticalUntil: null },
];
