import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { map } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ImageryDate } from '../../ui/parcel-map/imagery';

interface Identified {
  readonly results?: readonly { readonly attributes: Readonly<Record<string, string>> }[];
}

/** Dan snimanja (YYYY-MM-DD) slike koja se vidi na tom nivou; null kad ga Esri ne navodi, npr. za grubu sliku sveta. */
export function capturedOn({ results = [] }: Identified, level: number): string | null {
  for (const { attributes } of results) {
    const [, year, month, day] = /^(\d{4})(\d{2})(\d{2})$/.exec(attributes['DATE (YYYYMMDD)'] ?? '') ?? [];
    if (year && Number(attributes['MinMapLevel']) <= level && level <= Number(attributes['MaxMapLevel'])) {
      return `${year}-${month}-${day}`;
    }
  }
  return null;
}

/**
 * Datum Esri slike na mestu. Servis je javan i bez ključa, ali je besplatan samo za nekomercijalnu
 * upotrebu, pa radi samo u razvoju (`environment.imageryDates`).
 */
export function esriImageryDate(): ImageryDate | null {
  const http = inject(HttpClient);
  if (!environment.imageryDates) return null;
  return ([lon, lat], level) => http.get<Identified>(
    'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/identify', {
      params: {
        f: 'json', geometry: `${lon},${lat}`, geometryType: 'esriGeometryPoint', sr: 4326, tolerance: 0, layers: 'all:0',
        mapExtent: [lon - 0.005, lat - 0.005, lon + 0.005, lat + 0.005].join(), imageDisplay: '800,800,96', returnGeometry: false,
      },
    },
  ).pipe(map(response => capturedOn(response, level)));
}
