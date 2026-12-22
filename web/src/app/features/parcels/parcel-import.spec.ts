import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { of, throwError } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import type { User } from '../../core/auth/auth-api';
import { type Plan, PlanApi } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { ApiError } from '../../core/http/problem';
import type { ImportedBoundary, NewParcel, ParcelImport as Preview } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { sampleParcels } from '../../core/parcels/sample';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { PageToolbar } from '../../core/shell/page-toolbar';
import { Workspace } from '../../core/shell/workspace';
import { FirstParcel } from './first-parcel';
import { ParcelImport } from './parcel-import';

@Component({
  providers: [ParcelsStore, Workspace, PlanStore],
  imports: [NgTemplateOutlet, RouterOutlet],
  template: '<ng-container [ngTemplateOutlet]="toolbar.template()" /><router-outlet />',
})
class TestShell {
  readonly toolbar = inject(PageToolbar);
}

@Component({ template: '' })
class Map {}

const square = (x: number): ImportedBoundary['geometry'] =>
  ({ type: 'MultiPolygon', coordinates: [[[[x, 45], [x + 0.01, 45], [x + 0.01, 45.01], [x, 45]]]] });
const preview: Preview = {
  boundaries: [
    { name: 'Bukova šuma', geometry: square(19), outline: '', area: 4.2, problem: null },
    { name: null, geometry: square(20), outline: '', area: 2.5, problem: null },
    { name: 'Pariz', geometry: square(2), outline: '', area: 0, problem: 'Granica je van oblasti.' },
  ],
  skipped: 1,
};
const validation = (errors: Record<string, string[]>) =>
  new ApiError({ type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422, errors });

const user: User = {
  id: 'u1', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false,
  email_verified: false, created_at: '2026-12-22T09:30:00Z',
};
const free: Plan = {
  name: 'Besplatno', parcels: 0, area: 0, parcelLimit: 1, areaLimit: 10, parcelsLeft: 1, areaLeft: 10,
  endsAt: null, source: null, renews: false, radar: false, intervalDays: 7,
  trialOffer: '30 dana paketa Čuvar, za parcele do 50\u00a0ha ukupno',
};

describe('ParcelImport', () => {
  let create: ReturnType<typeof vi.fn<(parcel: NewParcel) => ReturnType<ParcelsApi['create']>>>;
  let plan: Plan;
  let read: ReturnType<typeof vi.fn<(file: File) => ReturnType<ParcelsApi['previewImport']>>>;

  beforeEach(() => {
    create = vi.fn((parcel: NewParcel) => of({ ...sampleParcels[0], id: 'id-' + parcel.name, name: parcel.name }));
    read = vi.fn(() => of(preview));
    const current = signal<User | null>(user);
    plan = { name: 'Imanje', parcels: 0, area: 0, parcelLimit: null, areaLimit: null, parcelsLeft: null, areaLeft: null, endsAt: null, source: 'manual', renews: false, radar: true, intervalDays: 3, trialOffer: null };
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '', component: TestShell, children: [
        { path: 'first', component: FirstParcel },
        { path: 'parcels/import', component: ParcelImport },
        { path: 'parcels', component: Map },
      ] }]), {
        provide: ParcelsApi,
        useValue: { list: () => of(sampleParcels), alerts: () => of([]), create, previewImport: read } satisfies Partial<ParcelsApi>,
      }, {
        provide: Auth,
        useValue: {
          user: current,
          reload: () => {
            current.set({ ...user, email_verified: true });
            return Promise.resolve(current());
          },
        } satisfies Partial<Auth>,
      }, { provide: PlanApi, useValue: { plan: () => of(plan) } satisfies Partial<PlanApi> }],
    });
  });

  async function open() {
    const harness = await RouterTestingHarness.create('/parcels/import');
    const root = harness.routeNativeElement!;
    const choose = async (file: File) => {
      const event = new Event('drop', { cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: { files: [file] } });
      root.querySelector('noro-file-picker label')!.dispatchEvent(event);
      await harness.fixture.whenStable();
    };
    const rows = () => Array.from(root.querySelectorAll('li'));
    const save = async () => {
      root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
      await harness.fixture.whenStable();
    };
    return { harness, root, choose, rows, save };
  }

  it('previews a file from the empty workspace exactly once and waits for explicit confirmation', async () => {
    const harness = await RouterTestingHarness.create('/first');
    const root = harness.routeNativeElement!;
    const drop = async (file: File) => {
      const event = new Event('drop', { cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: { files: [file] } });
      root.querySelector('noro-file-picker label')!.dispatchEvent(event);
      await harness.fixture.whenStable();
    };
    await drop(new File([''], 'plan.jpg'));
    expect(read).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Format fajla nije podržan');
    const file = new File(['{}'], 'granice.geojson');
    await drop(file);
    expect(TestBed.inject(Router).url).toBe('/parcels/import');
    expect(read).toHaveBeenCalledExactlyOnceWith(file);
    expect(root.querySelector('#import-title')?.textContent).toBe(file.name);
    expect(create).not.toHaveBeenCalled();
    root.querySelector<HTMLButtonElement>('.actions button[type=button]')!.click();
    await harness.fixture.whenStable();
    expect(root.querySelector('input[type=file]')).toBeTruthy();
    expect(root.textContent).not.toContain(file.name);
  });

  it('shows why a file cannot be read and saves the chosen boundaries with their names and land types', async () => {
    const { harness, root, choose, rows, save } = await open();
    read.mockReturnValueOnce(throwError(() => validation({ file: ['Datoteka nije KML, KMZ ni GeoJSON.'] })));
    await choose(new File(['x'], 'lose.kml'));
    expect(root.querySelector('.note[role=alert]')?.textContent).toContain('nije KML, KMZ ni GeoJSON');

    const file = new File(['{}'], 'granice.geojson');
    await choose(file);
    expect(read).toHaveBeenLastCalledWith(file);
    expect(root.textContent).toContain('Preskočeno tačaka i linija: 1');
    const names = rows().slice(0, 2).map(row => row.querySelector<HTMLInputElement>('input.noro-input')!);
    expect(names.map(input => input.value)).toEqual(['Bukova šuma', 'Parcela 2']);
    // Granica koju API ne prihvata stoji sa porukom, ali ne može da se izabere.
    const third = rows()[2].querySelector<HTMLInputElement>('input[type=checkbox]')!;
    expect(third.disabled).toBe(true);
    expect(third.checked).toBe(false);
    expect(rows()[2].textContent).toContain('van oblasti');

    names[1].value = 'Livada kod puta';
    names[1].dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(root.querySelector('button[type=submit]')?.textContent).toContain('Prati 2 parcele');
    await save();

    expect(create.mock.calls.map(([parcel]) => parcel)).toEqual([
      { name: 'Bukova šuma', landType: 'forest', geometry: preview.boundaries[0].geometry },
      { name: 'Livada kod puta', landType: 'forest', geometry: preview.boundaries[1].geometry },
    ]);
    // Više novih parcela: svaka ima svoj link, a pregled nijedne nije proglašen završenim.
    expect(root.querySelector('#import-title')?.textContent).toBe('Pregledamo tvoje parcele');
    expect(rows().map(row => row.querySelector('a')!.getAttribute('href')))
      .toEqual(['/parcels?id=id-Bukova%20%C5%A1uma', '/parcels?id=id-Livada%20kod%20puta']);
    const store = harness.routeDebugElement!.injector.get(ParcelsStore);
    expect(store.find('id-Livada kod puta')?.name).toBe('Livada kod puta');
  });

  it('names a single boundary without a list and saves its geometry unchanged', async () => {
    read.mockReturnValueOnce(of({ boundaries: [{ ...preview.boundaries[0], name: null }], skipped: 0 }));
    const { root, choose, rows, save } = await open();
    await choose(new File(['{}'], 'suma.kml'));
    expect(rows()).toEqual([]);
    expect(root.querySelector<HTMLInputElement>('#parcel-name')!.value).toBe('Šuma');
    await save();
    expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Šuma', landType: 'forest', geometry: preview.boundaries[0].geometry });
    expect(TestBed.inject(Router).url).toBe('/parcels?id=id-%C5%A0uma');
  });

  it('keeps the screen open with the reason when the API rejects one boundary, and saves only the rest on retry', async () => {
    const { harness, root, choose, rows, save } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    create.mockImplementationOnce(parcel => of({ ...sampleParcels[0], id: 'first', name: parcel.name }))
      .mockReturnValueOnce(throwError(() => validation({ geometry: ['Granica ima previše tačaka.'] })));
    await save();

    expect(TestBed.inject(Router).url).toBe('/parcels/import');
    expect(rows()[0].textContent).toContain('Sačuvano');
    expect(rows()[0].querySelector('input')).toBeNull();
    expect(rows()[1].textContent).toContain('previše tačaka');
    expect(root.querySelector('button[type=submit]')?.textContent).toContain('Pokušaj ponovo');

    await save();
    expect(create).toHaveBeenCalledTimes(3);
    expect(create.mock.calls[2][0].name).toBe('Parcela 2');
    expect(root.querySelector('#import-title')?.textContent).toBe('Pregledamo tvoje parcele');
    expect(rows()).toHaveLength(2);
  });

  it('stops when the plan or the connection stops it and marks what was not saved', async () => {
    const { choose, rows, save } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    create.mockReturnValueOnce(throwError(() => new ApiError(
      { type: '/problems/plan-limit-exceeded', title: 'Paket je popunjen', status: 403 })));
    await save();
    expect(create).toHaveBeenCalledTimes(1);
    expect(rows().slice(0, 2).every(row => row.textContent?.includes('Nije sačuvano'))).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/parcels/import');
    await save();
    expect(create.mock.calls.slice(1).map(([parcel]) => parcel.name)).toEqual(['Bukova šuma', 'Parcela 2']);
  });

  it('picks only what fits the plan and sends nothing over it', async () => {
    plan = { ...free, name: 'Čuvar', parcelLimit: 2, areaLimit: 5, parcelsLeft: 2, areaLeft: 5, source: 'manual', trialOffer: null };
    const { harness, root, choose, rows, save } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    expect(root.textContent).toContain('U paket Čuvar staje još 2 parcele do 5\u00a0ha.');
    const picks = () => rows().map(row => row.querySelector<HTMLInputElement>('.pick')!);
    // 4,2 ha + 2,5 ha prelazi 5 ha.
    expect(picks().map(pick => pick.checked)).toEqual([true, false, false]);
    picks()[1].click();
    await harness.fixture.whenStable();
    expect(rows()[1].textContent).toContain('Ne staje u paket');
    await save();
    expect(create).not.toHaveBeenCalled();

    picks()[1].click();
    await harness.fixture.whenStable();
    await save();
    expect(create.mock.calls.map(([parcel]) => parcel.name)).toEqual(['Bukova šuma']);
  });

  it('leaves out a boundary that is already followed, but lets the owner pick it again', async () => {
    const { harness, choose, rows, save } = await open();
    const store = harness.routeDebugElement!.injector.get(ParcelsStore);
    store.parcels.last.update(items => [...items!, { ...sampleParcels[0], id: 'same', boundary: preview.boundaries[0].geometry }]);
    await choose(new File(['{}'], 'granice.geojson'));
    const picks = () => rows().map(row => row.querySelector<HTMLInputElement>('.pick')!);
    expect(rows()[0].textContent).toContain('Ovu granicu već pratiš');
    expect(rows()[1].textContent).not.toContain('već pratiš');
    expect(picks().map(pick => pick.checked)).toEqual([false, true, false]);
    picks()[0].click();
    await harness.fixture.whenStable();
    await save();
    expect(create.mock.calls.map(([parcel]) => parcel.name)).toEqual(['Bukova šuma', 'Parcela 2']);
  });

  it('offers a new account the trial and picks the rest once the email is confirmed', async () => {
    plan = free;
    const { harness, root, choose, rows } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    const checked = () => rows().map(row => row.querySelector<HTMLInputElement>('.pick')!.checked);
    expect(checked()).toEqual([true, false, false]);
    plan = { ...free, name: 'Čuvar', parcelLimit: null, areaLimit: 50, parcelsLeft: null, areaLeft: 50, source: 'trial', trialOffer: null };
    root.querySelector<HTMLButtonElement>('noro-email-unlock button')!.click();
    await harness.fixture.whenStable();
    expect(checked()).toEqual([true, true, false]);
    expect(root.querySelector('noro-email-unlock')).toBeNull();
  });
});
