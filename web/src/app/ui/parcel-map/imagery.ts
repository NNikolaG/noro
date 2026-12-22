import { InjectionToken, type Signal, signal } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ImageryConfig } from '../../../environments/environment-config';
import type { Backdrop } from './map-colors';
import type { Point } from './map-data';

/** Besplatna satelitska podloga za ovo okruženje; null kad je nema. */
export const IMAGERY = new InjectionToken<ImageryConfig | null>('IMAGERY', { factory: () => environment.imagery });

/** Oštra slika stiže iz API-ja, zajedno sa ključem u adresi, pa se adresa nigde ne ispisuje. */
export interface SharpImagery extends ImageryConfig {
  /** Da li granica sme da se crta preko ove slike. */
  readonly drawing: boolean;
}

/** null dok odgovor ne stigne i kad oštre slike nema: mapa tada koristi besplatnu ili uličnu podlogu. */
export const SHARP_IMAGERY = new InjectionToken<Signal<SharpImagery | null>>('SHARP_IMAGERY', { factory: () => signal(null) });

/** Dan snimanja oštre slike na mestu i nivou pločica; null kad nije poznat. */
export type ImageryDate = (point: Point, level: number) => Observable<string | null>;

/** null: datum se ne traži, pa napomena ostaje bez njega. */
export const IMAGERY_DATE = new InjectionToken<ImageryDate | null>('IMAGERY_DATE', { factory: () => null });

/** Izvor pločica na mapi; naziv je i oznaka sloja. */
export type TileSource = 'sharp' | 'satellite' | 'streets';

interface Conditions {
  /** Šta je korisnik izabrao u „Slojevi”. */
  readonly choice: Backdrop;
  readonly sharp: SharpImagery | null;
  readonly free: ImageryConfig | null;
  readonly drawing: boolean;
  /** Izvori čije pločice ne stižu. */
  readonly failed: ReadonlySet<TileSource>;
}

/**
 * Podloga koja se stvarno prikazuje. Satelit ide od oštre slike ka besplatnoj, pa ka ulicama i skici.
 * Oštra slika se ne koristi dok se crta ako to nije dozvoljeno.
 */
export function chooseBase({ choice, sharp, free, drawing, failed }: Conditions): {
  readonly backdrop: Backdrop; readonly source: TileSource | null; readonly imagery: ImageryConfig | null;
} {
  if (choice === 'satellite') {
    if (sharp && !failed.has('sharp') && (sharp.drawing || !drawing)) return { backdrop: 'satellite', source: 'sharp', imagery: sharp };
    if (free && !failed.has('satellite')) return { backdrop: 'satellite', source: 'satellite', imagery: free };
  }
  if (choice !== 'sketch' && !failed.has('streets')) return { backdrop: 'streets', source: 'streets', imagery: null };
  return { backdrop: 'sketch', source: null, imagery: null };
}
