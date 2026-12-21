import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, concatMap, EMPTY, first, map, type Observable, switchMap, take, tap, timer } from 'rxjs';

import { ParcelsStore } from '../parcels/parcels-store';
import { type Plan, PlanApi, type PlanSource } from './plan-api';
import { WebCheckout } from './web-checkout';

/** Posle plaćanja na vebu: čeka se webhook (`waiting`), paket je stigao (`active`) ili još kasni (`pending`). */
export type Activation = 'idle' | 'waiting' | 'active' | 'pending';

/** Webhook stiže za sekundu-dve; posle ovoliko pokušaja korisniku se kaže da se paket još aktivira. */
const attempts = 6;
const interval = 1500;

const date = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Gde se pretplatom upravlja (otkazivanje, promena paketa): tamo gde je kupljena. Za probu,
 * dodeljen paket i nepoznat izvor iz novije verzije API-ja ne prikazujemo uputstvo.
 */
const management: Readonly<Record<NonNullable<PlanSource>, string | null>> = {
  trial: null,
  manual: null,
  web: 'Pretplatom upravljaš preko linka iz mejla koji ti je Paddle poslao posle kupovine.',
  app_store: 'Pretplatom upravljaš u App Store-u na svom iPhone-u.',
  google_play: 'Pretplatom upravljaš u Google Play-u na svom Android telefonu.',
};

/** Jedan odgovor za navigaciju, podešavanja i uvoz. Živi koliko i prijavljeni radni prostor. */
@Injectable()
export class PlanStore {
  private readonly api = inject(PlanApi);
  private readonly parcels = inject(ParcelsStore);
  private readonly checkout = inject(WebCheckout);
  readonly status = rxResource({
    params: this.parcels.monitoringRevision,
    stream: () => this.api.plan(),
  });
  readonly current = computed(() => this.status.hasValue() ? this.status.value() : null);
  /** Kraj paketa za prikaz: obnovljiva pretplata se obnavlja, sve ostalo važi do datuma. */
  readonly expiry = computed(() => {
    const plan = this.current();
    if (!plan?.endsAt) return null;
    return { label: plan.renews ? 'Obnavlja se' : 'Važi do', date: date.format(new Date(plan.endsAt)), at: plan.endsAt };
  });
  /** Kupovina na vebu se nudi samo bez plaćene pretplate; ostale se menjaju tamo gde su kupljene. */
  readonly purchasable = computed(() => {
    if (!this.checkout.available || !this.status.hasValue()) return false;
    const source = this.status.value().source;
    return source === null || source === 'trial' || source === 'manual';
  });
  private readonly activationState = signal<Activation>('idle');
  /** Kasni paket koji je u međuvremenu stigao (npr. posle „Proveri ponovo”) je aktivan. */
  readonly activation = computed<Activation>(() => {
    const state = this.activationState();
    return state === 'pending' && this.current()?.source === 'web' ? 'active' : state;
  });

  readonly managedIn = computed(() => {
    const source = this.current()?.source;
    return source && Object.hasOwn(management, source) ? management[source] : null;
  });

  constructor() {
    this.checkout.completed.pipe(
      tap(() => this.activationState.set('waiting')),
      switchMap(() => this.awaitWebSubscription()),
      takeUntilDestroyed(),
    ).subscribe(active => this.activationState.set(active ? 'active' : 'pending'));
  }
  /**
   * Ponovo čita paket dok pretplata sa veba ne stigne sa servera. Paket se nikad ne postavlja
   * na osnovu Paddle događaja, samo iz odgovora API-ja.
   */
  private awaitWebSubscription(): Observable<boolean> {
    return timer(interval, interval).pipe(
      take(attempts),
      concatMap(() => this.api.plan().pipe(catchError(() => EMPTY))),
      tap((plan: Plan) => this.status.set(plan)),
      first(plan => plan.source === 'web', null),
      map(plan => plan !== null),
    );
  }
}
