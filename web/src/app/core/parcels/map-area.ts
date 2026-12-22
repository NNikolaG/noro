import { HttpClient } from '@angular/common/http';
import { inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';

import type { MapArea } from '../../ui/parcel-map/map-area';
import type { components } from '../api/schema';
import { apiBase } from '../http/problem';
import { quietly } from '../http/problem-interceptor';

/** Čita se jednom po prijavi. Bez odgovora mapa radi bez ograničenja, pa se greška ne prikazuje. */
export function mapArea(): Signal<MapArea | null> {
  return toSignal(inject(HttpClient).get<components['schemas']['MapArea']>(`${apiBase}/map/area`, { context: quietly() }).pipe(
    map(({ bounds: [west, south, east, north], places }): MapArea => ({
      bounds: [west, south, east, north], places: places.map(place => place.name),
    })),
    catchError(() => of(null)),
  ), { initialValue: null });
}
