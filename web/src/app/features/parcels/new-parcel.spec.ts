import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import type { User } from '../../core/auth/auth-api';
import { type Plan, PlanApi } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import type { NewParcel as NewParcelData } from '../../core/parcels/parcel';
import { readDraft, saveDraft } from '../../core/parcels/parcel-draft';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { sampleParcels } from '../../core/parcels/sample';
import { Workspace } from '../../core/shell/workspace';
import type { Point } from '../../ui/parcel-map/map-data';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { NewParcel } from './new-parcel';

@Component({ template: '' })
class Stub {}

const user: User = {
  id: 'u1', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false,
  email_verified: false, created_at: '2026-12-22T09:30:00Z',
};
const free: Plan = {
  name: 'Besplatno', parcels: 0, area: 0, parcelLimit: 1, areaLimit: 10, parcelsLeft: 1, areaLeft: 10,
  endsAt: null, source: null, renews: false, radar: false, intervalDays: 7,
  trialOffer: '30 dana paketa Čuvar, za parcele do 50\u00a0ha ukupno',
};
const trial: Plan = { ...free, name: 'Čuvar', parcelLimit: null, areaLimit: 50, parcelsLeft: null, areaLeft: 50, source: 'trial', trialOffer: null };
/** Oko 3,6 ha i oko 14 ha. */
const small: Point[] = [[19.84, 43.85], [19.8425, 43.85], [19.8425, 43.8516], [19.84, 43.8516]];
const large: Point[] = [[19.84, 43.85], [19.845, 43.85], [19.845, 43.8532], [19.84, 43.8532]];

describe('NewParcel', () => {
  const create = vi.fn();
  let plan: Plan;
  let verified: boolean;

  async function open() {
    const current = signal<User | null>(user);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'parcels/new', component: NewParcel }, { path: 'parcels', component: Stub }]),
        Workspace, ParcelsStore, PlanStore,
        { provide: Auth, useValue: {
          user: current,
          reload: () => {
            current.set({ ...user, email_verified: verified });
            return Promise.resolve(current());
          },
        } satisfies Partial<Auth> },
        { provide: PlanApi, useValue: { plan: () => of(plan) } satisfies Partial<PlanApi> },
        { provide: ParcelsApi, useValue: { list: () => of([]), alerts: () => of([]), create } satisfies Partial<ParcelsApi> },
      ],
    });
    const harness = await RouterTestingHarness.create('/parcels/new');
    const root = harness.routeNativeElement!;
    const map: ParcelMap = harness.routeDebugElement!.query(By.directive(ParcelMap)).componentInstance;
    const button = (text: string) => Array.from(root.querySelectorAll('button')).find(item => item.textContent?.trim() === text)!;
    const click = async (text: string) => {
      button(text).click();
      await harness.fixture.whenStable();
    };
    return { harness, root, map, button, click };
  }

  beforeEach(() => {
    plan = free;
    verified = false;
    create.mockReset().mockImplementation((parcel: NewParcelData) => of({ ...sampleParcels[0], id: 'new', name: parcel.name }));
  });
  afterEach(() => localStorage.clear());

  it('goes from the map to a saved parcel, drawing only when close enough', async () => {
    const { harness, root, map, button, click } = await open();
    expect(button('Počni crtanje')).toBeUndefined();
    map.viewed.emit({ center: small[0], zoom: 16 });
    await harness.fixture.whenStable();
    await click('Počni crtanje');

    for (const point of small) {
      map.placed.emit(point);
      map.placed.emit(point); // drugi klik iz dvoklika
    }
    await harness.fixture.whenStable();
    expect(map.draft()).toEqual(small);
    expect(readDraft('u1')?.points).toEqual(small);
    expect(readDraft('someone-else')).toBeNull();

    map.vertex.emit(0);
    await harness.fixture.whenStable();
    const name = root.querySelector<HTMLInputElement>('#new-parcel-name')!;
    expect(name.value).toBe('Šuma');
    name.value = ' Bukvik ';
    name.dispatchEvent(new Event('input'));
    await click('Prati ovu parcelu');
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/parcels?id=new'));
    expect(create).toHaveBeenCalledWith({
      name: 'Bukvik', landType: 'forest', geometry: { type: 'MultiPolygon', coordinates: [[[...small, small[0]]]] },
    });
    expect(readDraft('u1')).toBeNull();
  });

  it('names the vertex to move when the boundary crosses itself', async () => {
    saveDraft('u1', { points: [small[0], small[2], small[1], small[3]], name: 'Šuma', landType: 'forest', closed: false });
    const { harness, root, map, button } = await open();
    expect(root.textContent).toContain('Granica prelazi preko sebe');
    expect(button('Gotovo').disabled).toBe(true);
    const wrong = map.invalidVertex()!;
    map.dragged.emit({ index: 1, point: small[1] });
    map.dragged.emit({ index: 2, point: small[2] });
    await harness.fixture.whenStable();
    expect(wrong).not.toBeNull();
    expect(map.invalidVertex()).toBeNull();
    expect(button('Gotovo').disabled).toBe(false);
  });

  it('keeps a parcel that needs the trial and saves it once the email is confirmed', async () => {
    saveDraft('u1', { points: large, name: 'Hrastik', landType: 'forest', closed: true });
    const { root, click } = await open();
    expect(root.textContent).toContain('ne staje u paket Besplatno');
    await click('Prati ovu parcelu');
    expect(create).not.toHaveBeenCalled();

    await click('Email je potvrđen');
    expect(root.textContent).toContain('ne staje u paket');

    verified = true;
    plan = trial;
    await click('Email je potvrđen');
    expect(root.textContent).not.toContain('ne staje u paket');
    await click('Prati ovu parcelu');
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/parcels?id=new'));
    expect(create.mock.calls[0][0].name).toBe('Hrastik');
  });
});
