import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { type Observable, of, throwError } from 'rxjs';

import { type Plan, PlanApi } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { apiInterceptor } from '../../core/http/api-interceptor';
import { problemInterceptor } from '../../core/http/problem-interceptor';
import { Notices } from '../../core/notices';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import type { AlertRecord, ParcelCheck } from '../../core/parcels/parcel';
import { sampleAlerts, sampleCheck, sampleParcels } from '../../core/parcels/sample';
import { Workspace } from '../../core/shell/workspace';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { Parcels } from './parcels';

const plan: Plan = {
  name: 'Paket', parcels: 1, area: 2, parcelLimit: null, areaLimit: 50, parcelsLeft: null, areaLeft: 48,
  endsAt: null, source: 'manual', renews: false, radar: true, intervalDays: 3, trialOffer: null,
};

describe('Parcels', () => {
  const setFeedback = vi.fn();

  async function open(parcels = sampleParcels, alerts: readonly AlertRecord[] = sampleAlerts, response = of(plan), check: () => Observable<ParcelCheck> = () => of(sampleCheck)) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), Workspace, ParcelsStore, PlanStore,
        { provide: PlanApi, useValue: { plan: () => response } satisfies Partial<PlanApi> },
        provideHttpClient(withInterceptors([problemInterceptor, apiInterceptor])), provideHttpClientTesting(),
        // Čitanja su zadata, a ostali pozivi idu kroz pravi klijent i interceptore.
        { provide: ParcelsApi, useFactory: () => Object.assign(new ParcelsApi(), { list: () => of(parcels), alerts: () => of(alerts), check, setFeedback }) },
      ],
    });
    const fixture = TestBed.createComponent(Parcels);
    await fixture.whenStable();
    const map: ParcelMap = fixture.debugElement.query(By.directive(ParcelMap)).componentInstance;
    return { fixture, map };
  }

  it('retains the alert history but hides obsolete zones, including those on other parcels', async () => {
    const { fixture, map } = await open(sampleParcels.map(parcel => ({
      ...parcel, geometryUpdatedAt: '2200-01-01T00:00:00Z',
    })));
    expect(map.parcels().every(p => !p.change)).toBe(true);
    expect(map.changeSummary()).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('prethodnu granicu');
  });

  it('shows the latest change and marks the selected parcel’s dates', async () => {
    const { fixture, map } = await open();
    expect(map.changeSummary()).toContain('0,12');
    const marked = fixture.debugElement.queryAll(By.css('.dates .event'));
    expect(marked.length).toBe(new Set(sampleAlerts.filter(a => a.parcelId === map.selected()!.id).map(a => a.date)).size);
  });

  it('does not present the whole parcel as the change zone when the zone was not measured', async () => {
    const unmeasured = sampleAlerts.map(alert => ({ ...alert, area: null, zone: null, location: 'Cela parcela' }));
    const { fixture, map } = await open(sampleParcels, unmeasured);
    expect(map.parcels().every(p => !p.change)).toBe(true);
    expect(map.changeSummary()).toBe('Mesto promene nije izmereno');
    const notice: HTMLElement = fixture.nativeElement.querySelector('.notice');
    expect(notice.textContent).not.toContain(' ha');
  });

  it.each([
    ['optical-only plan', of({ ...plan, radar: false }), 'Tvoj paket koristi samo optičke snimke'],
    ['unavailable plan', throwError(() => new Error('offline')), 'Ako tvoj paket nema radar'],
    ['plan with radar', of(plan), null],
  ])('does not let missing alerts look like a quiet parcel: %s', async (_name, response, expected) => {
    const { fixture } = await open(sampleParcels, [], response);
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Nema zabeleženih upozorenja');
    if (expected) expect(text).toContain(expected);
    else expect(text).not.toContain('od oktobra');
  });

  it.each<[string, string, Plan, string | null]>([
    ['with radar', '2199-09-10', plan, 'samo radar'],
    ['without radar', '2199-09-10', { ...plan, radar: false }, 'ne možemo da otkrijemo'],
    ['after the pause has ended', '2023-01-05', plan, null],
  ])('warns that optical images cannot find a new change on a changed parcel: %s', async (_name, opticalUntil, current, expected) => {
    const { fixture } = await open(sampleParcels, sampleAlerts.map(alert => ({ ...alert, opticalUntil })), of(current));
    const text: string = fixture.nativeElement.textContent;
    if (expected) expect(text).toContain(expected);
    else expect(text).not.toContain('nemaju sa čim da se uporede');
  });

  const earlier = {
    id: 'before', kind: 'vegetation_loss', from: '2025-08-03', to: '2025-08-13', area: 0.4, location: 'Severni deo', feedback: null, opticalUntil: null,
  };
  it.each<[string, Partial<ParcelCheck>, string]>([
    ['nothing was checked yet', { status: 'pending', checkedAt: null, images: 0, firstImage: null, lastImage: null, comparedFrom: null }, 'Prvi pregled još traje'],
    ['there is nothing to compare with', { status: 'insufficient', comparedFrom: null }, 'Još nema dovoljno snimaka'],
    ['the boundary changed after the check', { checkedAt: '2020-01-01T00:00:00Z', earlier: [earlier] }, 'Čeka se pregled nove granice'],
  ])('does not claim a quiet parcel when %s', async (_name, change, title) => {
    const { fixture } = await open(sampleParcels, [], of(plan), () => of({ ...sampleCheck, ...change }));
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain(title);
    expect(text).not.toContain('Nema zabeleženih upozorenja');
    expect(text).not.toContain('Nismo našli');
    expect(text).not.toContain('nestao deo rastinja');
  });

  it('claims nothing about the check when it could not be loaded', async () => {
    const { fixture } = await open(sampleParcels, [], of(plan), () => throwError(() => new Error('offline')));
    expect(fixture.nativeElement.textContent).toContain('Stanje pregleda nije učitano');
    expect(fixture.nativeElement.textContent).not.toContain('Nema zabeleženih upozorenja');
  });

  it('asks about an earlier change and keeps the saved answer', async () => {
    const { fixture } = await open(sampleParcels, [], of(plan), () => of({ ...sampleCheck, earlier: [earlier] }));
    const card: HTMLElement = fixture.nativeElement.querySelector('noro-parcel-check');
    const option = (label: string) => Array.from(card.querySelectorAll('label'))
      .find(item => item.textContent?.trim() === label)!.querySelector('input')!;
    setFeedback.mockReturnValueOnce(throwError(() => new Error('offline')));
    option('Nije tačno').click();
    await fixture.whenStable();
    expect(card.querySelector('input:checked')).toBeNull();
    setFeedback.mockReturnValueOnce(of({ ...sampleAlerts[0], id: earlier.id, feedback: 'confirmed' }));
    option('Nisam znao').click();
    await fixture.whenStable();
    expect(setFeedback).toHaveBeenLastCalledWith('before', 'confirmed');
    expect(option('Nisam znao').checked).toBe(true);
  });

  it('does not offer single-ring editing when a parcel has a hole', async () => {
    const parcel = sampleParcels[0];
    const { fixture, map } = await open([{ ...parcel, boundary: {
      type: 'MultiPolygon', coordinates: [[parcel.boundary.coordinates[0][0], sampleAlerts[1].zone!.coordinates[0][0]]],
    } }]);
    map.available.emit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('unutrašnji prsten');
    expect(fixture.nativeElement.textContent).not.toContain('Uredi granicu');
  });

  it('keeps an edited boundary open with the reason when the API refuses it, then saves the correction', async () => {
    const [parcel] = sampleParcels;
    const { fixture, map } = await open([parcel], []);
    const root: HTMLElement = fixture.nativeElement;
    const button = (label: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.trim() === label);
    const backend = TestBed.inject(HttpTestingController);
    const answer = (body: object, status: number) => backend
      .expectOne({ method: 'PATCH', url: `/api/v1/parcels/${parcel.id}` }).flush(body, { status, statusText: String(status) });
    const [[west, south], , [east, north]] = parcel.boundary.coordinates[0][0];

    map.available.emit();
    await fixture.whenStable();
    button('Uredi granicu')!.click();
    await fixture.whenStable();
    expect(button('Potvrdi granicu')!.disabled).toBe(true);
    button('Crtaj iznova')!.click();
    for (const point of [[west, south], [east, south], [east, north]] as const) map.placed.emit([...point]);
    await fixture.whenStable();
    button('Potvrdi granicu')!.click();
    answer({
      type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422,
      errors: { geometry: ['Parcela je veća od 1.000 ha.'] },
    }, 422);
    await fixture.whenStable();
    expect(TestBed.inject(Notices).current()).toEqual({ message: 'Parcela je veća od 1.000 ha.', tone: 'error' });
    expect(map.draft()).toHaveLength(3);

    button('Potvrdi granicu')!.click();
    answer({
      id: parcel.id, name: parcel.name, land_type: parcel.landType, area_ha: 1.5, place: null, center: { type: 'Point', coordinates: [west, south] },
      monitoring_status: 'active',
      geometry: parcel.boundary, geometry_updated_at: '2026-12-22T10:00:00Z', monitoring_paused_by: null, monitoring_limited: false,
    }, 200);
    await fixture.whenStable();
    expect(map.draft()).toBeNull();
    expect(TestBed.inject(ParcelsStore).find(parcel.id)?.area).toBe(1.5);
    backend.verify();
  });
});
