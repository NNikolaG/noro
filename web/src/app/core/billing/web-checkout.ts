import { inject, InjectionToken, Service } from '@angular/core';
import { initializePaddle, type Paddle } from '@paddle/paddle-js';
import { defer, from, map, type Observable, Subject, switchMap } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { PaddleConfig } from '../../../environments/environment-config';
import type { User } from '../auth/auth-api';

export type Billing = 'year' | 'month';

/** Cena paketa na vebu: sa porezom po zemlji kupca, formatirana kod Paddle-a. */
export interface Offer {
  /** Stalni kod paketa iz API-ja. */
  readonly code: string;
  readonly billing: Billing;
  readonly priceId: string;
  readonly total: string;
}

/** Paddle za ovo okruženje; null je bez kupovine na vebu. */
export const PADDLE_CONFIG = new InjectionToken<PaddleConfig | null>('PADDLE_CONFIG', { factory: () => environment.paddle });
/** Učitava Paddle.js sa Paddle CDN-a; testovi ga zamenjuju da ne idu na mrežu. */
export const LOAD_PADDLE = new InjectionToken('LOAD_PADDLE', { factory: () => initializePaddle });

/**
 * Kupovina na vebu preko Paddle-a (odluka 0016). Paddle.js se učitava sa Paddle CDN-a tek kad
 * zatreba. Paket posle plaćanja upisuje webhook na API-ju; klijent ga ne postavlja sam, nego
 * ponovo čita `GET /me/plan`.
 */
@Service()
export class WebCheckout {
  private readonly config = inject(PADDLE_CONFIG);
  private readonly initialize = inject(LOAD_PADDLE);
  /** Kupovina na vebu postoji samo kad je Paddle podešen za ovo okruženje. */
  readonly available = this.config !== null;
  private readonly completions = new Subject<void>();
  /** Paddle je potvrdio plaćanje; paket još ne mora biti aktivan. */
  readonly completed: Observable<void> = this.completions.asObservable();
  private paddle: Promise<Paddle> | null = null;

  offers(): Observable<readonly Offer[]> {
    const plans = this.config?.plans ?? [];
    const wanted = plans.flatMap(plan => (['year', 'month'] as const).map(billing => ({ code: plan.code, billing, priceId: plan[billing] })));
    return defer(() => this.load()).pipe(
      switchMap(paddle => from(paddle.PricePreview({ items: wanted.map(({ priceId }) => ({ priceId, quantity: 1 })) }))),
      map(preview => {
        const totals = new Map(preview.data.details.lineItems.map(item => [item.price.id, item.formattedTotals.total]));
        return wanted.flatMap(offer => {
          const total = totals.get(offer.priceId);
          return total === undefined ? [] : [{ ...offer, total }];
        });
      }),
    );
  }

  /** Otvara Paddle prozor za plaćanje; `user_id` vezuje pretplatu za nalog na API-ju. */
  async open(priceId: string, user: User): Promise<void> {
    const paddle = await this.load();
    paddle.Checkout.open({
      items: [{ priceId, quantity: 1 }],
      customer: { email: user.email },
      customData: { user_id: user.id },
    });
  }

  private load(): Promise<Paddle> {
    const config = this.config;
    if (!config) return Promise.reject(new Error('Kupovina na vebu nije podešena.'));
    this.paddle ??= this.initialize({
      environment: config.environment,
      token: config.token,
      eventCallback: event => {
        if ((event.name as string | undefined) === 'checkout.completed') this.completions.next();
      },
    }).then(paddle => {
      if (!paddle) throw new Error('Paddle.js nije učitan.');
      return paddle;
    }).catch((error: unknown) => {
      // Neuspelo učitavanje (mreža, blokator) ne zaključava: sledeći pokušaj učitava ponovo.
      this.paddle = null;
      throw error;
    });
    return this.paddle;
  }
}
