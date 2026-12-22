import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { of, Subject, throwError } from 'rxjs';

import { type Plan, PlanApi } from './core/billing/plan-api';
import { PlanStore } from './core/billing/plan-store';
import { ApiError } from './core/http/problem';
import type { AlertRecord, Parcel } from './core/parcels/parcel';
import { ParcelsApi } from './core/parcels/parcels-api';
import { sampleAlerts, sampleCheck, sampleDay, sampleParcels } from './core/parcels/sample';
import type { Point } from './ui/parcel-map/map-data';
import { ParcelsStore } from './core/parcels/parcels-store';
import { Workspace } from './core/shell/workspace';
import { PageToolbar } from './core/shell/page-toolbar';
import { Alerts } from './features/alerts/alerts';
import { Parcels } from './features/parcels/parcels';

const plan: Plan = {
  name: 'Čuvar', parcels: 3, area: 5, parcelLimit: null, areaLimit: 50, parcelsLeft: null, areaLeft: 45,
  endsAt: null, source: 'manual', renews: false, radar: true, intervalDays: 3, trialOffer: null,
};

@Component({
  providers: [Workspace, ParcelsStore, PlanStore],
  imports: [NgTemplateOutlet, RouterOutlet],
  template: '<ng-container [ngTemplateOutlet]="toolbar.template()" /><router-outlet />',
})
class TestShell {
  readonly workspace = inject(Workspace);
  readonly toolbar = inject(PageToolbar);
}

@Component({ template: '' })
class Start {}

describe('Workspace navigation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '', component: TestShell, children: [
        { path: 'account', component: Start },
        { path: 'alerts', component: Alerts },
        { path: 'parcels', component: Parcels },
      ] }]), { provide: PlanApi, useValue: { plan: () => of(plan) } satisfies Partial<PlanApi> }, {
        provide: ParcelsApi,
        useValue: {
          list: () => of(sampleParcels),
          alerts: () => of(sampleAlerts),
          check: () => of(sampleCheck),
          updateBoundary: () => of(sampleParcels[0]),
          setMonitoring: () => of(sampleParcels[0]),
          setFeedback: (id, feedback) => of({ ...sampleAlerts.find(alert => alert.id === id)!, feedback }),
        } satisfies Partial<ParcelsApi>,
      }],
    });
  });

  it('waits for parcels, retries a failed load and handles an empty result', async () => {
    const request = new Subject<readonly Parcel[]>();
    const list = vi.spyOn(TestBed.inject(ParcelsApi), 'list')
      .mockReturnValueOnce(request).mockReturnValueOnce(of([]));
    const harness = await RouterTestingHarness.create('/parcels');
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.noro-skeleton')).toBeTruthy();
    expect(root.querySelector('noro-parcel-map')).toBeNull();
    request.error(new Error('offline'));
    await harness.fixture.whenStable();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Parcele nisu učitane');
    root.querySelector<HTMLButtonElement>('noro-collection-status button')!.click();
    await harness.fixture.whenStable();
    expect(list).toHaveBeenCalledTimes(2);
    expect(root.textContent).toContain('Dodaj prvu parcelu');
    expect(root.querySelector('noro-parcel-map')).toBeNull();
  });

  it('keeps the same map, a saved boundary and date after a failed refresh and recovery', async () => {
    const api = TestBed.inject(ParcelsApi);
    const list = vi.spyOn(api, 'list');
    vi.spyOn(api, 'updateBoundary').mockReturnValueOnce(of({ ...sampleParcels[1], area: 10 }));
    const harness = await RouterTestingHarness.create(`/parcels?id=forest&day=${sampleDay(15)}`);
    const root = harness.routeNativeElement!;
    const map = root.querySelector('noro-parcel-map');
    const store = harness.routeDebugElement!.injector.get(ParcelsStore);
    store.saveBoundary('forest', sampleParcels[1].boundary.coordinates[0][0] as Point[]).subscribe();
    expect(store.find('forest')?.area).toBe(10);
    // Server od sada vraća sačuvanu granicu; jedno osvežavanje ne uspe.
    list.mockReturnValue(of(sampleParcels.map(parcel => parcel.id === 'forest' ? { ...parcel, area: 10 } : parcel)));
    list.mockReturnValueOnce(throwError(() => new Error('offline')));
    store.reload();
    await harness.fixture.whenStable();
    expect(root.querySelector('[role=alert]')?.textContent).toContain('prethodne parcele');
    expect(root.querySelector('noro-parcel-map')).toBe(map);
    store.reload();
    await harness.fixture.whenStable();
    expect(root.querySelector('[role=alert]')).toBeNull();
    expect(root.querySelector('noro-parcel-map')).toBe(map);
    expect(root.querySelector('output')?.textContent).toContain('Do 15. oktobra');
    expect(store.find('forest')?.area).toBe(10);
  });

  it('distinguishes pending alerts from empty results and preserves the preview across retries', async () => {
    const request = new Subject<readonly AlertRecord[]>();
    const load = vi.spyOn(TestBed.inject(ParcelsApi), 'alerts').mockReturnValueOnce(request);
    const harness = await RouterTestingHarness.create('/parcels?id=meadow');
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Učitavanje upozorenja');
    expect(root.textContent).not.toContain('Nema zabeleženih');
    await harness.navigateByUrl('/alerts?parcel=meadow');
    expect(load).toHaveBeenCalledTimes(1);
    request.next(sampleAlerts);
    request.complete();
    await harness.fixture.whenStable();
    expect(root.querySelectorAll('noro-alerts li')).toHaveLength(1);
    root.querySelector<HTMLButtonElement>('noro-alerts li button')!.click();
    harness.detectChanges();
    const preview = root.querySelector('noro-alert-preview');
    expect(preview).toBeTruthy();
    const store = harness.routeDebugElement!.injector.get(ParcelsStore);
    load.mockReturnValueOnce(throwError(() => new Error('offline')));
    store.alerts.reload();
    await harness.fixture.whenStable();
    expect(root.querySelector('noro-alert-preview')).toBe(preview);
    expect(root.querySelector('[role=alert]')?.textContent).toContain('prethodna upozorenja');
    root.querySelector<HTMLButtonElement>('noro-collection-status button')!.click();
    await harness.fixture.whenStable();
    expect(root.querySelector('noro-alert-preview')).toBe(preview);
    await harness.navigateByUrl('/alerts?parcel=field');
    expect(root.textContent).toContain('Ovde stižu upozorenja za izabranu parcelu');
  });

  it('moves an open preview with the keyboard and closes it without leaving the row', async () => {
    const harness = await RouterTestingHarness.create('/alerts');
    const root = harness.routeNativeElement!;
    const rows = root.querySelectorAll<HTMLAnchorElement>('noro-alerts li a');
    const press = (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      harness.detectChanges();
    };
    rows[0].focus();
    press('ArrowRight');
    expect(root.querySelector('#preview-north')).toBeTruthy();
    press('ArrowDown');
    expect(document.activeElement).toBe(rows[1]);
    expect(root.querySelector('#preview-east')).toBeTruthy();
    press('Escape');
    expect(root.querySelector('noro-alert-preview')).toBeNull();
    expect(document.activeElement).toBe(rows[1]);
  });

  it('waits for parcel geometry and avoids comparing changes against a newer boundary', async () => {
    const request = new Subject<readonly Parcel[]>();
    vi.spyOn(TestBed.inject(ParcelsApi), 'list').mockReturnValueOnce(request);
    const harness = await RouterTestingHarness.create('/alerts');
    const root = harness.routeNativeElement!;
    expect(root.textContent).not.toContain('Nema zabeleženih upozorenja');
    request.next(sampleParcels.map(parcel => ({ ...parcel, geometryUpdatedAt: '2099-01-01T00:00:00Z' })));
    request.complete();
    await harness.fixture.whenStable();
    root.querySelector<HTMLButtonElement>('noro-alerts li button')!.click();
    harness.detectChanges();
    const preview = root.querySelector('noro-alert-preview')!;
    expect(preview.textContent).toContain('prethodnu granicu');
    expect(preview.textContent).not.toContain('%');
    expect(preview.querySelector('svg')).toBeNull();
  });

  it('moves focus within filtered results without changing the selected parcel', async () => {
    const harness = await RouterTestingHarness.create('/parcels?id=forest&day=' + sampleDay(18));
    const root = harness.routeNativeElement!;
    const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    search.value = 'kolasin';
    search.dispatchEvent(new Event('input'));
    harness.detectChanges();
    const rows = root.querySelectorAll('#parcel-list nav a');
    expect(rows.length).toBe(2);
    const press = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key }));
    search.focus();
    press('ArrowDown');
    expect(document.activeElement).toBe(rows[0]);
    press('End');
    expect(document.activeElement).toBe(rows[1]);
    press('Home');
    press('ArrowUp');
    expect(document.activeElement).toBe(search);
    expect(TestBed.inject(Router).url).toBe('/parcels?id=forest&day=' + sampleDay(18));
  });

  it('remembers the preview and last date per parcel while the inbox filter stays the same', async () => {
    const harness = await RouterTestingHarness.create('/alerts?parcel=meadow');
    const workspace = harness.routeDebugElement!.injector.get(Workspace);
    const root = harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('noro-alerts li button')!.click();
    harness.detectChanges();
    expect(root.querySelector('noro-alert-preview')?.textContent).toContain('2,5%');
    await TestBed.inject(Router).navigateByUrl('/parcels?id=meadow&day=' + sampleDay(18), { state: { sourceAlert: 'east' } });
    await harness.navigateByUrl('/parcels?id=meadow&day=' + sampleDay(15));
    await harness.navigateByUrl('/parcels?id=forest');
    expect(workspace.recent().map(({id, day}) => [id, day])).toEqual([['forest', sampleDay(21)], ['meadow', sampleDay(15)]]);
    await harness.navigateByUrl(workspace.inbox().toString());
    expect(root.querySelector('noro-alert-preview')).not.toBeNull();
    expect(document.activeElement).toBe(root.querySelector('noro-alerts li a'));
    await harness.navigateByUrl('/alerts');
    expect(root.querySelector('noro-alert-preview')).toBeNull();
    expect(workspace.lastAlert()).toBeNull();
  });

  it('resumes both views through account navigation and clears stale context on a new selection', async () => {
    const harness = await RouterTestingHarness.create('/alerts?parcel=meadow');
    const workspace = harness.routeDebugElement!.injector.get(Workspace);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/parcels?id=meadow&day=' + sampleDay(18), { state: { sourceAlert: 'east' } });
    workspace.search.set('livada');
    workspace.showDetails.set(false);
    await harness.navigateByUrl('/parcels?id=meadow&day=' + sampleDay(15));
    await harness.navigateByUrl('/account');
    expect(workspace.destination('/alerts').toString()).toBe('/alerts?parcel=meadow');
    expect(workspace.destination('/parcels').toString()).toBe('/parcels?id=meadow&day=' + sampleDay(15));
    await harness.navigateByUrl(workspace.map().toString());
    const root = harness.routeNativeElement!;
    expect(root.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('livada');
    expect(root.querySelector('#parcel-details')).toBeNull();
    expect(root.querySelector('a[aria-label="Nazad na upozorenja"]')?.getAttribute('href'))
      .toBe('/alerts?parcel=meadow');
    await harness.navigateByUrl('/parcels?id=forest');
    expect(workspace.sourceAlert()).toBeNull();
    expect(workspace.search()).toBe('');
    await harness.navigateByUrl('/alerts');
    expect(workspace.inbox().toString()).toBe('/alerts');
  });

  it('saves an answer from the preview and restores the saved one when saving fails', async () => {
    const harness = await RouterTestingHarness.create('/alerts?parcel=meadow');
    const root = harness.routeNativeElement!;
    const store = harness.routeDebugElement!.injector.get(ParcelsStore);
    const save = vi.spyOn(TestBed.inject(ParcelsApi), 'setFeedback');
    await harness.fixture.whenStable();
    const status = () => root.querySelector('noro-alerts a [role="img"]')?.getAttribute('aria-label');
    expect(status()).toBe('Bez odgovora');
    expect(store.unanswered()).toBe(2);
    root.querySelector<HTMLButtonElement>('noro-alerts li button')!.click();
    await harness.fixture.whenStable();
    const option = (label: string) => Array.from(root.querySelectorAll('noro-alert-preview label'))
      .find(item => item.textContent?.trim() === label)!.querySelector('input')!;
    option('Lažna uzbuna').click();
    await harness.fixture.whenStable();
    expect(save).toHaveBeenCalledWith(sampleAlerts[1].id, 'false_alarm');
    expect(store.unanswered()).toBe(1);
    expect(status()).toBe('Odgovoreno');
    expect(option('Lažna uzbuna').checked).toBe(true);
    save.mockReturnValueOnce(throwError(() => new Error('offline')));
    option('Moja seča').click();
    await harness.fixture.whenStable();
    expect(option('Lažna uzbuna').checked).toBe(true);
    expect(option('Moja seča').checked).toBe(false);
  });

  it('renders the toolbar and date when entering an existing shell and changing parcels', async () => {
    const harness = await RouterTestingHarness.create('/alerts');
    await harness.navigateByUrl('/parcels?id=meadow&day=' + sampleDay(18));
    const root = harness.routeNativeElement!;
    expect(root.querySelector('h1')?.textContent).toBe('Gornja livada');
    expect(root.querySelector('output')?.textContent).toContain('Do 18. oktobra');
    // Do 18. oktobra upozorenja imaju livada i voćnjak (15. oktobra).
    expect(root.querySelectorAll('nav [role="img"]')).toHaveLength(2);
    await harness.navigateByUrl('/parcels?id=forest&day=invalid');
    expect(root.querySelector('h1')?.textContent).toBe('Crni bor');
    expect(root.querySelector('output')?.textContent).toContain('Do 21. oktobra');
  });

  it('lets the user choose which parcel the plan covers by pausing one and resuming another', async () => {
    const api = TestBed.inject(ParcelsApi);
    const paused = { ...sampleParcels[1], pausedBy: 'plan' as const };
    vi.spyOn(api, 'list').mockReturnValue(of(sampleParcels.map(parcel => parcel.id === paused.id ? paused : parcel)));
    const full = new ApiError({ type: '/problems/plan-limit-exceeded', title: 'Paket je popunjen', status: 403 });
    const monitoring = vi.spyOn(api, 'setMonitoring')
      .mockReturnValueOnce(throwError(() => full))
      .mockReturnValueOnce(of({ ...sampleParcels[0], pausedBy: 'user' }))
      .mockReturnValueOnce(of({ ...paused, pausedBy: null }));
    const harness = await RouterTestingHarness.create(`/parcels?id=${paused.id}`);
    const root = harness.routeNativeElement!;
    const details = () => root.querySelector('section.details')!;
    const toggle = async () => {
      Array.from(details().querySelectorAll('button')).find(button => /praćenje/.test(button.textContent!))!.click();
      await harness.fixture.whenStable();
    };
    expect(details().textContent).toContain('Ne staje u paket');

    await toggle();
    expect(monitoring).toHaveBeenLastCalledWith(paused.id, true);
    expect(details().textContent).toContain('Pauzirano');

    await harness.navigateByUrl(`/parcels?id=${sampleParcels[0].id}`);
    await toggle();
    expect(monitoring).toHaveBeenLastCalledWith(sampleParcels[0].id, false);
    expect(details().textContent).toContain('Pauzirano');
    expect(details().textContent).not.toContain('Ne staje u paket');

    await harness.navigateByUrl(`/parcels?id=${paused.id}`);
    await toggle();
    expect(monitoring).toHaveBeenLastCalledWith(paused.id, true);
    expect(details().textContent).toContain('Aktivno');
  });
});
