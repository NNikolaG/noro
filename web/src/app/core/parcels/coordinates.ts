import type { Bounds, Point } from '../../ui/parcel-map/map-data';

/** Mesto u oblasti koju pokrivamo; dok oblast nije poznata, prolazi svako mesto na Zemlji. */
export function inArea([lon, lat]: Point, area: Bounds | null): boolean {
  const [west, south, east, north] = area ?? [-180, -90, 180, 90];
  return lon >= west && lon <= east && lat >= south && lat <= north;
}

/**
 * Koordinate kako se kopiraju sa drugih mapa: „43.8563, 19.8425”, „43,8563 19,8425” ili
 * „43°51'22.7"N 19°50'33"E”. Uobičajeno je da širina ide prva; obrnut redosled se prepoznaje po tome
 * što je samo tada mesto u oblasti. Vraća [dužina, širina], a null kad tekst nisu dve koordinate iz oblasti.
 */
export function parseCoordinates(text: string, area: Bounds | null): Point | null {
  const values = /[°º]/.test(text) ? degrees(text) : decimals(text);
  if (values?.length !== 2) return null;
  const [first, second] = values;
  const points: Point[] = [[second, first], [first, second]];
  return points.find(point => inArea(point, area)) ?? null;
}

function decimals(text: string): number[] | null {
  const clean = text.replace(/[NSEW]/gi, ' ').trim();
  if (!/^[\d.,;\s]+$/.test(clean)) return null;
  return (clean.match(/\d+(?:[.,]\d+)?/g) ?? []).map(value => Number(value.replace(',', '.')));
}

function degrees(text: string): number[] {
  const pattern = /(\d+(?:[.,]\d+)?)\s*[°º]\s*(?:(\d+(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:["″”]|''))?/g;
  return [...text.matchAll(pattern)].map(match => {
    const [d, m, s] = match.slice(1).map(part => Number((part ?? '0').replace(',', '.')));
    return d + m / 60 + s / 3600;
  });
}
