import type { MapParcel, Point } from './map-data';

/** Vidljivi deo mape u pikselima i položaj tačke na njemu. */
export interface MapCanvas {
  readonly width: number;
  readonly height: number;
  readonly rem: number;
  project(point: Point): { x: number; y: number };
}

/** Brojevi granica u vidljivom delu mape. */
export function placeMarks(parcels: readonly MapParcel[], { width, height, rem, project }: MapCanvas) {
  const marks: { id: string; text: string; muted: boolean; x: number; y: number }[] = [];
  for (const { id, mark, muted, center } of parcels) {
    if (!mark) continue;
    const { x, y } = project(center);
    if (x < 0 || y < 0 || x > width || y > height) continue;
    // Na velikoj visini se brojevi preklapaju; ostaje prvi, a ostali se vide kad se mapa uveća.
    if (marks.some(other => Math.hypot(other.x - x, other.y - y) < 1.5 * rem)) continue;
    marks.push({ id, text: mark, muted: muted === true, x, y });
  }
  return marks;
}

/**
 * Nazivi parcela koji ne prekrivaju jedan drugog ni komande u uglovima mape; ranija parcela ima prednost.
 * `summary`: na dnu mape stoji komanda promene, pa naziv ne sme ispod nje.
 */
export function placeLabels(parcels: readonly MapParcel[], { width, height, rem, project }: MapCanvas, summary: boolean) {
  const labels: { id: string; name: string; x: number; y: number }[] = [];
  for (const parcel of parcels) {
    const name = parcel.name ?? parcel.place;
    if (!name || parcel.mark) continue;
    const { x, y } = project(parcel.center);
    if (x < 0 || y < 0 || x > width || y > height - 3 * rem) continue;
    const left = Math.min(width - 4 * rem, Math.max(4 * rem, x));
    if ((left < 11 * rem && y < 3 * rem) || (left > width - 9 * rem && y < 12 * rem)) continue;
    if (summary && y > height - 8 * rem && Math.abs(left - width / 2) < 11 * rem) continue;
    if (labels.some(label => Math.abs(label.x - left) < 8 * rem && Math.abs(label.y - y) < 2 * rem)) continue;
    labels.push({ id: parcel.id, name, x: left, y });
    if (labels.length === 30) break;
  }
  return labels;
}
