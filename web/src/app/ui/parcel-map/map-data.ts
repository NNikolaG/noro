import type { FeatureCollection, LineString, Point as GeoPoint, MultiPolygon, Polygon } from 'geojson';

export type Point = [number, number];

export interface MapParcel {
  id: string;
  outline: string;
  name?: string;
  place: string | null;
  center: Point;
  boundary: Point[] | MultiPolygon;
  change?: Point[] | MultiPolygon;
  /** Broj reda u spisku pored mape; stoji na granici pri svakom uveličanju, umesto naziva. */
  mark?: string;
  /** Granica koja nije izabrana: isprekidana linija bez ispune. */
  muted?: boolean;
}

export function mapData(parcels: readonly MapParcel[]): FeatureCollection<Polygon | MultiPolygon> {
  return {
    type: 'FeatureCollection',
    features: parcels.flatMap(parcel => {
      const feature = (ring: Point[] | MultiPolygon, kind: string) => ({
        type: 'Feature' as const,
        properties: { id: parcel.id, kind, ...parcel.muted && { muted: true } },
        geometry: Array.isArray(ring) ? { type: 'Polygon' as const, coordinates: [ring] } : ring,
      });
      const shapes = [feature(parcel.boundary, 'parcel')];
      if (parcel.change) shapes.push(feature(parcel.change, 'change'));
      return shapes;
    }),
  };
}

export function bounds(parcels: readonly Pick<MapParcel, 'boundary'>[]): [Point, Point] {
  const min: Point = [Infinity, Infinity];
  const max: Point = [-Infinity, -Infinity];
  for (const { boundary } of parcels) {
    const polygons = Array.isArray(boundary) ? [[boundary]] : boundary.coordinates;
    for (const [outer] of polygons) {
      for (const [x, y] of outer) {
        min[0] = Math.min(min[0], x);
        min[1] = Math.min(min[1], y);
        max[0] = Math.max(max[0], x);
        max[1] = Math.max(max[1], y);
      }
    }
  }
  return [min, max];
}

/** Srbija, Bosna i Hercegovina, Hrvatska, Crna Gora, Severna Makedonija i Bugarska, sa malo prostora uz ivicu. */
export const region = { min: [13, 40.4], max: [29.1, 47] } as const;

/** Područje u kom se mapa pomera; širi se samo kad je neka granica van regiona, da ostane dostupna. */
export function reach(shapes: readonly Pick<MapParcel, 'boundary'>[]): [Point, Point] {
  const [min, max] = bounds(shapes);
  const around = 0.4;
  return [
    [Math.min(region.min[0], min[0] - around), Math.min(region.min[1], min[1] - around)],
    [Math.max(region.max[0], max[0] + around), Math.max(region.max[1], max[1] + around)],
  ];
}

// Lokalna mreža sa približnim razmakom u metrima oko izabrane parcele.
export function grid([lon, lat]: Point, spacing = 50): FeatureCollection<LineString> {
  const dy = spacing / 111_320;
  const dx = dy / Math.cos(lat * Math.PI / 180);
  const point = (x: number, y: number) => [lon + x * dx, lat + y * dy];
  const line = (i: number, start: number[], end: number[]) => ({
    type: 'Feature' as const,
    properties: { major: i % 5 === 0 },
    geometry: { type: 'LineString' as const, coordinates: [start, end] },
  });
  const features = [];
  for (let i = -40; i <= 40; i++) {
    features.push(line(i, point(i, -40), point(i, 40)), line(i, point(-40, i), point(40, i)));
  }
  return { type: 'FeatureCollection', features };
}

export function mapPoints(parcels: readonly MapParcel[]): FeatureCollection<GeoPoint> {
  return {
    type: 'FeatureCollection',
    features: parcels.filter(p => !p.mark).map(p => ({
      type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: p.center },
    })),
  };
}

/** Korak razmere od 1, 2 ili 5 jedinica koji staje u raspoloživu širinu. */
export function scaleStep(distance: number) {
  const base = 10 ** Math.floor(Math.log10(distance));
  return base * (distance >= 5 * base ? 5 : distance >= 2 * base ? 2 : 1);
}
