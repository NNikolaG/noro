import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { components } from '../api/schema';
import { apiBase } from '../http/problem';
import { ParcelsStore } from '../parcels/parcels-store';
import { Subject } from 'rxjs';

import { PlanStore } from './plan-store';
import { WebCheckout } from './web-checkout';

type PlanStatus = components['schemas']['PlanStatus'];
// Novija verzija API-ja može poslati izvor koji generisani klijent još ne poznaje.
type PlanResponse = Omit<PlanStatus, 'source'> & { source: string | null };

const status = {
  plan: { code: 'cuvar', name: 'Čuvar' },
  limits: { parcels: 10, area_ha: 50 },
  monitoring: { radar: true, interval_days: 3 },
  usage: { parcels: 3, area_ha: 4.5 },
  ends_at: '2027-01-11T12:00:00Z',
  source: 'google_play',
  renews: true,
} satisfies PlanStatus;

describe('PlanStore', () => {
  let completed: Subject<void>;

  beforeEach(() => {
    completed = new Subject<void>();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClientTesting(),
        PlanStore,
        { provide: WebCheckout, useValue: { available: true, completed } satisfies Partial<WebCheckout> },
        { provide: ParcelsStore, useValue: { monitoringRevision: signal(0) } satisfies Partial<ParcelsStore> },
      ],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function load(response: PlanResponse) {
    const store = TestBed.inject(PlanStore);
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: `${apiBase}/me/plan` }).flush(response);
    await TestBed.inject(ApplicationRef).whenStable();
    return store;
  }

  it('maps plan usage, limits and Google Play renewal from the HTTP response', async () => {
    const store = await load(status);
    expect(store.current()).toEqual({
      name: 'Čuvar', parcels: 3, area: 4.5, parcelLimit: 10, areaLimit: 50,
      parcelsLeft: 7, areaLeft: 45.5, endsAt: status.ends_at, source: 'google_play', renews: true,
      radar: true, intervalDays: 3, trialOffer: null,
    });
    expect(store.managedIn()).toContain('Google Play');
    expect(store.expiry()).toMatchObject({ label: 'Obnavlja se', at: status.ends_at });
  });

  it('keeps web management visible after automatic renewal is canceled', async () => {
    const store = await load({ ...status, source: 'web', renews: false });
    expect(store.managedIn()).toContain('Paddle');
    expect(store.expiry()).toMatchObject({ label: 'Važi do', at: status.ends_at });
  });

  it.each(['paypal', 'constructor'])('shows renewal without management for unknown source %s', async source => {
    const store = await load({ ...status, source });
    expect(store.managedIn()).toBeNull();
    expect(store.expiry()?.label).toBe('Obnavlja se');
  });

  describe('after a web payment', () => {
    afterEach(() => vi.useRealTimers());

    async function poll(response: PlanResponse) {
      await vi.advanceTimersByTimeAsync(1500);
      TestBed.inject(HttpTestingController).expectOne(`${apiBase}/me/plan`).flush(response);
      await vi.advanceTimersByTimeAsync(0);
    }

    it('offers purchase without a paid plan and waits for the webhook before showing the web plan', async () => {
      const store = await load({ ...status, source: 'trial', renews: false });
      vi.useFakeTimers();
      expect(store.purchasable()).toBe(true);

      completed.next();
      expect(store.activation()).toBe('waiting');
      await poll({ ...status, source: 'trial', renews: false });
      expect(store.activation()).toBe('waiting');
      await poll({ ...status, plan: { code: 'imanje', name: 'Imanje' }, source: 'web', renews: true });

      expect(store.activation()).toBe('active');
      expect(store.current()?.name).toBe('Imanje');
      expect(store.purchasable()).toBe(false);
      await vi.advanceTimersByTimeAsync(10_000);
    });

    it('says the plan is still activating when the webhook is late, until a later check finds it', async () => {
      const store = await load({ ...status, source: null, renews: false, ends_at: null });
      vi.useFakeTimers();
      completed.next();
      for (let attempt = 0; attempt < 6; attempt++) await poll({ ...status, source: null, renews: false, ends_at: null });
      expect(store.activation()).toBe('pending');

      store.status.reload();
      TestBed.tick();
      TestBed.inject(HttpTestingController).expectOne(`${apiBase}/me/plan`).flush({ ...status, source: 'web' });
      await vi.advanceTimersByTimeAsync(0);
      expect(store.activation()).toBe('active');
    });
  });
});
