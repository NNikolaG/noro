import { type Point, region } from '../../ui/parcel-map/map-data';

/** Mesto koje mapa može da prikaže; API prima i malo šire (createParcel). */
export function inRegion([lon, lat]: Point): boolean {
  return lon >= region.min[0] && lon <= region.max[0] && lat >= region.min[1] && lat <= region.max[1];
}

/**
 * Koordinate kako se kopiraju sa drugih mapa: „43.8563, 19.8425”, „43,8563 19,8425” ili
 * „43°51'22.7"N 19°50'33"E”. Opsezi širine i dužine se u našoj oblasti ne preklapaju, pa redosled
 * ne mora da bude poznat. Vraća [dužina, širina], a null kad tekst nisu dve koordinate iz oblasti.
 */
export function parseCoordinates(text: string): Point | null {
  const values = /[°º]/.test(text) ? degrees(text) : decimals(text);
  if (values?.length !== 2) return null;
  const [first, second] = values;
  const points: Point[] = [[second, first], [first, second]];
  return points.find(inRegion) ?? null;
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
