import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { formatHectares } from '../../ui/hectares';
import type { components } from '../api/schema';
import { quietly } from '../http/problem-interceptor';
import { apiBase } from '../http/problem';

/** Paket korisnika i koliko u njega još staje; null je bez ograničenja. */
export interface Plan {
  readonly name: string;
  readonly parcels: number;
  readonly area: number;
  readonly parcelLimit: number | null;
  readonly areaLimit: number | null;
  readonly parcelsLeft: number | null;
  /** Hektari. */
  readonly areaLeft: number | null;
  /** ISO vreme kad paket prestaje da važi; null kad nema kraja. */
  readonly endsAt: string | null;
  readonly source: PlanSource;
  /** Pretplata se sama obnavlja na kraju `endsAt`, pa je to kraj perioda, a ne paketa. */
  readonly renews: boolean;
  /** Uz optiku se meri i radar; bez njega od oktobra do aprila nema upozorenja. */
  readonly radar: boolean;
  /** Na koliko dana se traže novi snimci. */
  readonly intervalDays: number;
  /** Proba koju nalog dobija kad potvrdi email, npr. „30 dana paketa Čuvar, za parcele do 50 ha ukupno”; null kad je više ne može dobiti. */
  readonly trialOffer: string | null;
}

/** Odakle je pretplata; null je besplatan paket. API može dodati nove vrednosti, pa se ne pretpostavlja da su ovo sve. */
export type PlanSource = components['schemas']['PlanStatus']['source'];

function trialText(offer: NonNullable<components['schemas']['PlanStatus']['trial_offer']>) {
  const { parcels, area_ha: area } = offer.limits;
  const limits = [
    ...parcels === null ? [] : [`broj parcela do ${parcels}`],
    ...area === null ? [] : [`parcele do ${formatHectares(area)} ukupno`],
  ];
  const days = `${offer.days} ${offer.days % 10 === 1 && offer.days % 100 !== 11 ? 'dan' : 'dana'}`;
  return `${days} paketa ${offer.plan.name}${limits.length ? `, za ${limits.join(' i ')}` : ''}`;
}

const left = (limit: number | null, used: number) => limit === null ? null : Math.max(0, limit - used);

/** Ograničenja paketa se ne pišu u kod: paketi se menjaju u bazi, bez novog izdanja veba. */
@Service()
export class PlanApi {
  private readonly http = inject(HttpClient);

  plan(): Observable<Plan> {
    return this.http.get<components['schemas']['PlanStatus']>(`${apiBase}/me/plan`, { context: quietly() }).pipe(map(status => ({
      name: status.plan.name,
      parcels: status.usage.parcels,
      area: status.usage.area_ha,
      parcelLimit: status.limits.parcels,
      areaLimit: status.limits.area_ha,
      parcelsLeft: left(status.limits.parcels, status.usage.parcels),
      areaLeft: left(status.limits.area_ha, status.usage.area_ha),
      endsAt: status.ends_at,
      source: status.source,
      renews: status.renews,
      radar: status.monitoring.radar,
      intervalDays: status.monitoring.interval_days,
      trialOffer: status.trial_offer ? trialText(status.trial_offer) : null,
    })));
  }
}

/**
 * Koje od izabranih površina (redom) ne staju u ostatak paketa. API proverava isto i odbija
 * parcelu koja ne staje, pa se ovim samo unapred pokazuje šta neće proći.
 */
export function overflow(plan: Plan, areas: readonly number[]): ReadonlySet<number> {
  const over = new Set<number>();
  let parcels = 0;
  let area = 0;
  areas.forEach((size, index) => {
    const fits = (plan.parcelsLeft === null || parcels + 1 <= plan.parcelsLeft)
      && (plan.areaLeft === null || area + size <= plan.areaLeft + 1e-9);
    if (!fits) { over.add(index); return; }
    parcels += 1;
    area += size;
  });
  return over;
}
