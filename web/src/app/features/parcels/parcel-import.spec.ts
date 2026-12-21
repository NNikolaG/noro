import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { of, throwError } from 'rxjs';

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

describe('ParcelImport', () => {
  let create: ReturnType<typeof vi.fn<(parcel: NewParcel) => ReturnType<ParcelsApi['create']>>>;
  let plan: Plan;
  let read: ReturnType<typeof vi.fn<(file: File) => ReturnType<ParcelsApi['previewImport']>>>;

  beforeEach(() => {
    create = vi.fn((parcel: NewParcel) => of({ ...sampleParcels[0], id: 'id-' + parcel.name, name: parcel.name }));
    read = vi.fn(() => of(preview));
    plan = { name: 'Imanje', parcels: 0, area: 0, parcelLimit: null, areaLimit: null, parcelsLeft: null, areaLeft: null, endsAt: null, source: 'manual', renews: false, radar: true, intervalDays: 3 };
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '', component: TestShell, children: [
        { path: 'first', component: FirstParcel },
        { path: 'parcels/import', component: ParcelImport },
        { path: 'parcels', component: Map },
      ] }]), {
        provide: ParcelsApi,
        useValue: { list: () => of(sampleParcels), alerts: () => of([]), create, previewImport: read } satisfies Partial<ParcelsApi>,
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
    expect(root.querySelector('[role=alert]')?.textContent).toContain('nije KML, KMZ ni GeoJSON');

    const file = new File(['{}'], 'granice.geojson');
    await choose(file);
    expect(read).toHaveBeenLastCalledWith(file);
    expect(root.textContent).toContain('Preskočeno je tačaka i linija: 1');
    const names = rows().map(row => row.querySelector<HTMLInputElement>('input.noro-input')!);
    expect(names.map(input => input.value)).toEqual(['Bukova šuma', 'Parcela 2', 'Pariz']);
    // Granica koju API ne prihvata stoji sa porukom, ali ne može da se izabere.
    const third = rows()[2].querySelector<HTMLInputElement>('input[type=checkbox]')!;
    expect(third.disabled).toBe(true);
    expect(third.checked).toBe(false);
    expect(rows()[2].textContent).toContain('van oblasti');

    names[1].value = 'Livada kod puta';
    names[1].dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(root.querySelector('button[type=submit]')?.textContent).toContain('Sačuvaj parcele: 2');
    await save();

    expect(create.mock.calls.map(([parcel]) => parcel)).toEqual([
      { name: 'Bukova šuma', landType: 'forest', geometry: preview.boundaries[0].geometry },
      { name: 'Livada kod puta', landType: 'forest', geometry: preview.boundaries[1].geometry },
    ]);
    expect(TestBed.inject(Router).url).toBe('/parcels?id=id-Bukova%20%C5%A1uma');
    const store = harness.routeDebugElement!.injector.get(ParcelsStore);
    expect(store.find('id-Livada kod puta')?.name).toBe('Livada kod puta');
  });

  it('opens only valid boundaries and keeps the choice independent of the map', async () => {
    const { harness, root, rows, choose } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    const dialog = root.querySelector('dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
    const sketches = rows().map(row => row.querySelector<HTMLButtonElement>('.sketch')!);
    expect(sketches[2].disabled).toBe(true);
    const pick = rows()[0].querySelector<HTMLInputElement>('.pick')!;
    pick.click();
    sketches[0].click();
    await harness.fixture.whenStable();
    expect(root.querySelector('dialog[open] #map-title')?.textContent).toContain('Bukova šuma');
    expect(root.querySelector('noro-parcel-map')).toBeTruthy();
    root.querySelector<HTMLButtonElement>('dialog button')!.click();
    await harness.fixture.whenStable();
    expect(root.querySelector('noro-parcel-map')).toBeNull();
    expect(pick.checked).toBe(false);
    expect(root.querySelector('button[type=submit]')?.textContent).toContain('Sačuvaj 1 parcelu');
  });

  it('keeps the screen open with the reason when the API rejects one boundary, and saves only the rest on retry', async () => {
    const { harness, root, choose, rows, save } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    create.mockImplementationOnce(parcel => of({ ...sampleParcels[0], id: 'first', name: parcel.name }))
      .mockReturnValueOnce(throwError(() => validation({ geometry: ['Granica ima previše tačaka.'] })));
    await save();

    expect(TestBed.inject(Router).url).toBe('/parcels/import');
    expect(rows()[0].textContent).toContain('Sačuvano');
    expect(rows()[0].querySelector<HTMLInputElement>('input[type=checkbox]')!.disabled).toBe(true);
    expect(rows()[1].textContent).toContain('previše tačaka');
    expect(root.querySelector('button[type=submit]')?.textContent).toContain('Sačuvaj 1 parcelu');

    await save();
    expect(create).toHaveBeenCalledTimes(3);
    expect(create.mock.calls[2][0].name).toBe('Parcela 2');
    expect(TestBed.inject(Router).url).toBe('/parcels?id=id-Parcela%202');
  });

  it('stops after a plan limit without sending the remaining boundaries', async () => {
    const { choose, save } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    create.mockReturnValueOnce(throwError(() => new ApiError(
      { type: '/problems/plan-limit-exceeded', title: 'Paket je popunjen', status: 403 })));
    await save();
    expect(create).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(Router).url).toBe('/parcels/import');
  });

  it('shows what still fits the plan and saves only once the choice fits', async () => {
    plan = { name: 'Čuvar', parcels: 0, area: 0, parcelLimit: 2, areaLimit: 5, parcelsLeft: 2, areaLeft: 5, endsAt: null, source: 'manual', renews: false, radar: true, intervalDays: 3 };
    const { harness, root, choose, rows, save } = await open();
    await choose(new File(['{}'], 'granice.geojson'));
    expect(root.querySelector('header')?.textContent).toContain('U paket Čuvar staje još 2 parcele do 5\u00a0ha.');
    // 4,2 ha + 2,5 ha prelazi 5 ha: druga granica ne staje, pa se ništa ne šalje.
    expect(rows()[1].textContent).toContain('Ne staje u paket');
    await save();
    expect(create).not.toHaveBeenCalled();

    rows()[1].querySelector<HTMLInputElement>('.pick')!.click();
    await harness.fixture.whenStable();
    expect(rows()[1].textContent).not.toContain('Ne staje u paket');
    await save();
    expect(create.mock.calls.map(([parcel]) => parcel.name)).toEqual(['Bukova šuma']);
  });
});
