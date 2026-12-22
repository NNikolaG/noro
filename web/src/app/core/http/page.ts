import type { components } from '../api/schema';

/** Stranica liste iz API-ja; sledeća se traži kursorom iz `meta`. */
export interface Page<T> {
  readonly data: readonly T[];
  readonly meta: Readonly<components['schemas']['PageMeta']>;
}
