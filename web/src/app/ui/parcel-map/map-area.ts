import { InjectionToken, type Signal, signal } from '@angular/core';

import type { Bounds } from './map-data';

/** Oblast koju Noro pokriva. Određuje je API, pa veb nema svoje brojeve ni spisak zemalja. */
export interface MapArea {
  readonly bounds: Bounds;
  readonly places: readonly string[];
}

/** null dok odgovor ne stigne i kad ga nema: tada se ništa ne ograničava, a granicu pri čuvanju proverava API. */
export const MAP_AREA = new InjectionToken<Signal<MapArea | null>>('MAP_AREA', { factory: () => signal(null) });
