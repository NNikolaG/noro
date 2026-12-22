import { HttpClient } from '@angular/common/http';
import { inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';

import type { SharpImagery } from '../../ui/parcel-map/imagery';
import type { components } from '../api/schema';
import { apiBase } from '../http/problem';
import { quietly } from '../http/problem-interceptor';

/** Čita se jednom, uz prvu mapu. Bez odgovora mapa radi na rezervnoj podlozi, pa se greška ne prikazuje. */
export function sharpImagery(): Signal<SharpImagery | null> {
  return toSignal(inject(HttpClient).get<{ imagery: components['schemas']['MapImagery'] | null }>(
    `${apiBase}/map/imagery`, { context: quietly() },
  ).pipe(
    map(({ imagery }) => imagery && {
      tiles: imagery.tiles, tileSize: imagery.tile_size, maxZoom: imagery.max_zoom,
      attribution: imagery.attribution, attributionUrl: imagery.attribution_url, drawing: imagery.drawing_allowed,
    }),
    catchError(() => of(null)),
  ), { initialValue: null });
}
