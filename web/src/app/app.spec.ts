import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { App } from './app';
import { Auth } from './core/auth/auth';
import type { User } from './core/auth/auth-api';
import { PlanApi } from './core/billing/plan-api';
import { PlanStore } from './core/billing/plan-store';
import type { AlertFeedback } from './core/parcels/parcel';
import { ParcelsApi } from './core/parcels/parcels-api';
import { sampleAlerts, sampleCheck, sampleDay, sampleParcels } from './core/parcels/sample';
import { of, throwError } from 'rxjs';
import { Theme } from './core/theme';

const user: User = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5b', name: 'Petar Petrović', email: 'petar@example.com',
  role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z',
};

/** Prijavljen korisnik bez API-ja; tok prijave proverava api-interceptor.spec.ts. */
const signedInAuth: Partial<Auth> = {
  user: signal(user),
  status: signal('signed-in'),
  signedIn: signal(true),
  current: () => Promise.resolve(user),
};

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes), { provide: Auth, useValue: signedInAuth },
        { provide: PlanApi, useValue: { plan: () => of({
          name: 'Čuvar', parcels: 3, area: 5, parcelLimit: 10, areaLimit: 50,
          parcelsLeft: 7, areaLeft: 45, endsAt: '2027-01-11T12:00:00Z', source: 'manual', renews: false,
          radar: true, intervalDays: 3, trialOffer: null,
        }) } satisfies Partial<PlanApi> },
        { provide: ParcelsApi, useValue: { list: () => of(sampleParcels), alerts: () => of(sampleAlerts), check: () => of(sampleCheck) } satisfies Partial<ParcelsApi> },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('opens the design gallery separately', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/design');
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('aside a[href="/design/tokens"]')).toBeTruthy();
    expect(compiled.querySelector('h1')?.textContent).toContain('Kontrole');
  });

  it('loads a component by URL and marks only the current sidebar link', async () => {
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/design/components/button');
    await fixture.whenStable();
    expect(root.querySelector('h1')?.textContent).toBe('Dugme');
    expect(root.querySelectorAll('aside [aria-current="page"]')).toHaveLength(1);
    expect(root.querySelectorAll('noro-specimen button')).toHaveLength(4);
    root.querySelector<HTMLInputElement>('noro-specimen input[role="switch"]')!.click();
    await fixture.whenStable();
    expect(root.querySelectorAll('noro-specimen button:disabled')).toHaveLength(4);
    await router.navigateByUrl('/design/tokens');
    await fixture.whenStable();
    expect(root.querySelector('noro-token-gallery')).toBeTruthy();
    expect(root.querySelector('noro-specimen')).toBeNull();
  });

  it('returns to protected screens after login and rejects unrelated destinations', async () => {
    const router = TestBed.inject(Router);
    const current = vi.spyOn(TestBed.inject(Auth), 'current');
    try {
      current.mockResolvedValue(null);
      await router.navigateByUrl('/design');
      expect(current).not.toHaveBeenCalled();
      await router.navigateByUrl('/app/alerts?parcel=forest');
      expect(router.parseUrl(router.url).queryParams['next']).toBe('/alerts?parcel=forest');
      await router.navigateByUrl('/design');
      current.mockResolvedValue(user);
      for (const [next, expected] of [
        ['/alerts?parcel=forest', '/alerts?parcel=forest'],
        ['/app/account/plan', '/account/plan'],
        ['//example.com', '/parcels'],
        ['/login', '/parcels'],
      ]) {
        await router.navigate(['/login'], { queryParams: { next } });
        expect(router.url).toBe(expected);
      }
    } finally {
      current.mockRestore();
    }
  });

  it('opens the draft legal pages without signing in and without internal notes', async () => {
    const current = vi.spyOn(TestBed.inject(Auth), 'current').mockResolvedValue(null);
    try {
      const fixture = TestBed.createComponent(App);
      const root: HTMLElement = fixture.nativeElement;
      const router = TestBed.inject(Router);
      for (const [path, title] of [['/privacy', 'Politika privatnosti'], ['/terms', 'Uslovi korišćenja']]) {
        await router.navigateByUrl(path);
        await fixture.whenStable();
        expect(router.url).toBe(path);
        expect(root.querySelector('h1')?.textContent).toContain(title);
        expect(root.querySelector('main .noro-alert')?.textContent).toContain('nacrt');
        expect(root.textContent).not.toMatch(/ADVOKAT|KNJIGOVOĐA|predlog:/);
      }
      expect(root.querySelector('noro-terms a[href="/privacy"]')).toBeTruthy();
    } finally {
      current.mockRestore();
    }
  });

  it('preserves old workspace links including filters and fragments', async () => {
    const router = TestBed.inject(Router);
    for (const path of ['/alerts?parcel=forest', '/parcels?id=meadow&day=2026-10-15#map', '/account/plan']) {
      await router.navigateByUrl('/app' + path);
      expect(router.url).toBe(path);
    }
    await router.navigateByUrl('/app');
    expect(router.url).toBe('/parcels');
  });

  it('opens parcels by URL and keeps the shell while switching to alerts', async () => {
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(router.url).toBe('/parcels');
    const shell = root.querySelector('noro-shell');
    expect(shell).toBeTruthy();
    const plan = root.querySelector('aside .plan')!;
    expect(plan.textContent).toContain('Čuvar');
    expect(plan.getAttribute('aria-label')).toContain('3 od 10');
    expect(root.querySelector('aside .ending')?.textContent).toContain('Važi do');
    const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'livada';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelectorAll('noro-parcels nav a')).toHaveLength(1);
    await router.navigateByUrl('/parcels?id=forest');
    await fixture.whenStable();
    expect(root.querySelector('header h1')?.textContent).toBe('Crni bor');
    await router.navigateByUrl('/alerts?parcel=forest');
    await fixture.whenStable();
    expect(root.querySelector('noro-shell')).toBe(shell);
    expect(root.querySelectorAll('noro-alerts li')).toHaveLength(1);
    expect(root.querySelector('noro-alerts .title')?.textContent).toBe('Gubitak vegetacije');
  });

  it('leads from a waiting alert to its question and drops the card once answered', async () => {
    const setFeedback = vi.fn((id: string, feedback: AlertFeedback) => of({ ...sampleAlerts.find(alert => alert.id === id)!, feedback }));
    TestBed.inject(ParcelsApi).setFeedback = setFeedback;
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    const cards = () => Array.from(root.querySelectorAll<HTMLAnchorElement>('aside .card'));

    await router.navigateByUrl('/alerts');
    await fixture.whenStable();
    expect(cards()).toHaveLength(0);

    await router.navigateByUrl('/account/plan');
    await fixture.whenStable();
    expect(cards()).toHaveLength(2);
    cards()[0].click();
    await fixture.whenStable();
    expect(router.url).toBe('/parcels?id=forest&day=' + sampleDay(21));
    root.querySelector<HTMLInputElement>('#parcel-details fieldset input[value="own_activity"]')!.click();
    await fixture.whenStable();
    expect(setFeedback).toHaveBeenCalledWith('north', 'own_activity');
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain('Gornja livada');
  });

  it('keeps pinned parcels first in the list, each parcel once', async () => {
    TestBed.inject(ParcelsApi).setPinned = (id, pinned) => of({
      ...sampleParcels.find(parcel => parcel.id === id)!, pinnedAt: pinned ? '2026-12-22T10:00:00Z' : null,
    });
    const plan = vi.spyOn(TestBed.inject(PlanApi), 'plan');
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/parcels');
    await fixture.whenStable();
    const list = fixture.debugElement.query(By.css('noro-parcel-list'));
    const names = () => Array.from(root.querySelectorAll('noro-parcel-list .name'), item => item.textContent);
    const initial = names();
    const last = sampleParcels.at(-1)!;

    list.triggerEventHandler('action', { value: 'pin', id: last.id });
    await fixture.whenStable();
    expect(names()).toEqual([last.name, ...initial.filter(name => name !== last.name)]);
    expect(Array.from(root.querySelectorAll('noro-parcel-list h2'), item => item.textContent)).toEqual(['Zakačene', 'Ostale']);

    list.triggerEventHandler('action', { value: 'unpin', id: last.id });
    await fixture.whenStable();
    expect(names()).toEqual(initial);
    expect(root.querySelector('noro-parcel-list h2')).toBeNull();
    // Kačenje ne menja potrošnju.
    expect(plan).toHaveBeenCalledTimes(1);
  });

  it('shares usage across settings and returns to the selected map day or filtered inbox', async () => {
    const load = vi.spyOn(TestBed.inject(PlanApi), 'plan');
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    for (const url of ['/parcels?id=meadow&day=2026-10-15', '/alerts?parcel=forest']) {
      await router.navigateByUrl(url);
      await fixture.whenStable();
      root.querySelector<HTMLAnchorElement>('aside .plan')!.click();
      await fixture.whenStable();
      expect(router.url).toBe('/account/plan');
      expect(root.querySelector('main [aria-current=page]')?.textContent).toBe('Paket');
      expect(Array.from(root.querySelectorAll('meter'), meter => [meter.value, meter.max]))
        .toEqual([[3, 10], [5, 50]]);
      await router.navigateByUrl('/account/appearance');
      await fixture.whenStable();
      expect(root.querySelector('header a')?.getAttribute('href')).toBe(url);
      root.querySelector<HTMLAnchorElement>('header a')!.click();
      await fixture.whenStable();
      expect(router.url).toBe(url);
    }
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('applies the selected theme through the existing workspace preference', async () => {
    const fixture = TestBed.createComponent(App);
    const theme = TestBed.inject(Theme);
    const initial = theme.value();
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/account/appearance');
    await fixture.whenStable();
    try {
      for (const mode of ['dark', 'light', 'system']) {
        fixture.nativeElement.querySelector('main input[value="' + mode + '"]').click();
        await fixture.whenStable();
        expect(theme.value()).toBe(mode);
        expect(document.documentElement.dataset['theme']).toBe(mode === 'system' ? undefined : mode);
      }
    } finally {
      theme.change(initial);
    }
  });

  it('retries unavailable usage and shows unlimited plans without empty meters or expiry', async () => {
    vi.spyOn(TestBed.inject(PlanApi), 'plan')
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of({
        name: 'Imanje', parcels: 11, area: 38.5, parcelLimit: null, areaLimit: null,
        parcelsLeft: null, areaLeft: null, endsAt: null, source: null, renews: false, radar: false, intervalDays: 7, trialOffer: null,
      }));
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/account/plan');
    await fixture.whenStable();
    expect(root.querySelector('main [role=alert]')?.textContent).toContain('nisu učitani');
    root.querySelector<HTMLButtonElement>('main button')!.click();
    await fixture.whenStable();
    expect(root.querySelector('aside .plan')?.textContent).toContain('Imanje');
    expect(root.querySelector('main dl')?.textContent).toContain('38,5');
    expect(root.querySelector('main dl')?.textContent).toContain('bez ograničenja');
    expect(root.querySelector('main meter, main time')).toBeNull();
  });

  it('updates renewal and management details when switching from App Store to a manual plan', async () => {
    const plan = { name: 'Čuvar', parcels: 1, area: 2, parcelLimit: 10, areaLimit: 50, parcelsLeft: 9, areaLeft: 48, radar: true, intervalDays: 3, trialOffer: null };
    vi.spyOn(TestBed.inject(PlanApi), 'plan')
      .mockReturnValueOnce(of({ ...plan, endsAt: '2027-01-11T12:00:00Z', source: 'app_store', renews: true }))
      .mockReturnValue(of({ ...plan, endsAt: '2027-01-11T12:00:00Z', source: 'manual', renews: false }));
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    await TestBed.inject(Router).navigateByUrl('/account/plan');
    await fixture.whenStable();
    expect(root.querySelector('aside .ending')).toBeNull();
    expect(root.querySelector('main header')?.textContent).toContain('Obnavlja se');
    expect(root.querySelector('main')?.textContent).toContain('App Store-u');
    fixture.debugElement.query(By.css('noro-shell')).injector.get(PlanStore).status.reload();
    await fixture.whenStable();
    expect(root.querySelector('main header')?.textContent).toContain('Važi do');
    expect(root.querySelector('aside .ending')?.textContent).toContain('Važi do');
    expect(root.querySelector('main')?.textContent).not.toContain('upravljaš');
  });

  it('updates alert visibility by day without replacing the map or losing the selection', async () => {
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/parcels?id=meadow');
    await fixture.whenStable();
    const map = root.querySelector('noro-parcel-map');
    const click = async (label: string) => {
      root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
      await fixture.whenStable();
    };
    await click('15. oktobar');
    expect(root.querySelector('.notice')).toBeNull();
    await click('Sledeći datum');
    expect(root.querySelector('.notice')?.textContent).toContain('Verovatan gubitak vegetacije');
    await click('Detalji parcele');
    expect(root.querySelector('#parcel-details')).toBeNull();
    await click('Detalji parcele');
    expect(root.querySelector('h1')?.textContent).toBe('Gornja livada');
    expect(root.querySelector('noro-parcel-map')).toBe(map);
  });

  it('shows a possible change quietly and keeps an unconfirmed one only in the parcel history', async () => {
    const [north, east] = sampleAlerts;
    vi.spyOn(TestBed.inject(ParcelsApi), 'alerts').mockReturnValue(of([
      { ...north, id: 'candidate', parcelId: 'orchard', title: 'Moguća promena', status: 'candidate', date: sampleDay(24) },
      { ...east, id: 'dismissed', title: 'Moguća promena', status: 'dismissed', date: sampleDay(20) },
      north, east,
    ]));
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    const router = TestBed.inject(Router);
    fixture.detectChanges();

    await router.navigateByUrl('/alerts');
    await fixture.whenStable();
    // Bedž broji samo potvrđena upozorenja bez odgovora.
    expect(root.querySelector('nav[aria-label="Glavna navigacija"] a[href="/alerts"] span')?.textContent).toBe('2');
    const rows = Array.from(root.querySelectorAll('noro-alerts li'), row => row.textContent ?? '');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('Moguća promena');
    expect(rows[0]).toContain('čeka potvrdu');
    expect(rows.some(row => row.includes('nije potvrđeno'))).toBe(false);

    await router.navigateByUrl('/alerts?parcel=meadow');
    await fixture.whenStable();
    expect(Array.from(root.querySelectorAll('noro-alerts li'), row => row.textContent).join()).toContain('nije potvrđeno');

    await router.navigateByUrl('/parcels?id=orchard');
    await fixture.whenStable();
    expect(root.querySelector('.notice')?.textContent).toContain('Čeka potvrdu');
    expect(root.querySelector('noro-parcel-list [aria-label="Moguća promena, čeka potvrdu"]')).not.toBeNull();
  });
});
