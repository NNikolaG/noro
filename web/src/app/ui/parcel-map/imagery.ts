import { InjectionToken } from '@angular/core';

import { environment } from '../../../environments/environment';
import type { ImageryConfig } from '../../../environments/environment-config';

/** Satelitska podloga za ovo okruženje; null dok provajder nije izabran, pa se sloj ne nudi. */
export const IMAGERY = new InjectionToken<ImageryConfig | null>('IMAGERY', { factory: () => environment.imagery });
