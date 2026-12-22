import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { applyEach, disabled, form, FormField, FormRoot } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';

import { EmailReminder } from '../../core/auth/email-reminder';
import { Notices } from '../../core/notices';
import { landTypeOptions } from '../../core/parcels/parcel';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { Workspace } from '../../core/shell/workspace';
import { Icon } from '../../ui/icon';
import { bounds, type MapParcel } from '../../ui/parcel-map/map-data';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { FieldFeedback } from '../../ui/field-feedback';
import { FilePicker } from '../../ui/file-picker/file-picker';
import { HectaresPipe } from '../../ui/hectares';
import { plural } from '../../ui/plural';
import { Select } from '../../ui/select/select';
import { boundaryFormats } from './boundary-formats';
import { BoundaryImport } from './boundary-import';
import { EmailUnlock } from './email-unlock';
import { ParcelFields, parcelNameRules } from './parcel-fields';

/** „Prati 1 parcelu”, „Prati 3 parcele”, „Prati 5 parcela”. */
function followLabel(count: number) {
  if (!count) return 'Prati parcele';
  return `Prati ${count} ${plural(count, 'parcelu', 'parcele', 'parcela')}`;
}

/**
 * Uvoz granica iz datoteke: API pročita datoteku bez čuvanja, korisnik proveri granice na mapi,
 * izabere ih i da im ime i vrstu zemljišta, pa se svaka čuva kao nova parcela. Jedna ispravna
 * granica ide pravo na ime i vrstu, bez spiska.
 */
@Component({
  selector: 'noro-parcel-import',
  providers: [BoundaryImport],
  imports: [
    EmailReminder, EmailUnlock, FieldFeedback, FilePicker, FormField, FormRoot, HectaresPipe, Icon, NgTemplateOutlet, PageToolbarContent,
    ParcelFields, ParcelMap, RouterLink, Select,
  ],
  templateUrl: './parcel-import.html',
  styleUrl: './parcel-import.scss',
  host: { class: 'noro-map-screen', '[class.wide]': `batch.step() === 'many'` },
})
export class ParcelImport {
  private readonly store = inject(ParcelsStore);
  private readonly router = inject(Router);
  private readonly notices = inject(Notices);
  private readonly map = viewChild.required(ParcelMap);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  protected readonly batch = inject(BoundaryImport);
  protected readonly back = inject(Workspace).map;
  protected readonly landTypes = landTypeOptions;
  protected readonly formats = boundaryFormats;
  protected readonly form = form(this.batch.model, path => {
    applyEach(path.rows, row => {
      disabled(row, { when: ({ valueOf }) => valueOf(row.locked) });
      parcelNameRules(row.name, ({ valueOf }) => valueOf(row.selected));
    });
  }, {
    submission: { action: () => this.save() },
  });

  protected readonly action = computed(() => this.batch.failures().size ? 'Pokušaj ponovo'
    : this.batch.step() === 'single' ? 'Prati ovu parcelu' : followLabel(this.batch.chosen()));

  /** Granica istaknuta na mapi i u spisku. */
  protected readonly active = signal<number | null>(null);
  private readonly mapReady = signal(false);
  private readonly shapes = computed(() => this.batch.boundaries().map<MapParcel | null>((item, index) => {
    if (item.problem !== null) return null;
    const [[west, south], [east, north]] = bounds([{ boundary: item.geometry }]);
    return {
      id: String(index), place: null, outline: item.outline, boundary: item.geometry, mark: String(index + 1),
      center: [(west + east) / 2, (south + north) / 2],
    };
  }));
  protected readonly mapped = computed<readonly MapParcel[]>(() => {
    const step = this.batch.step();
    if (step === 'pick') return this.store.all();
    const picked = new Set(this.batch.picked());
    const saved = this.batch.saved();
    return this.shapes().flatMap<MapParcel>((shape, index) => {
      if (!shape || (step === 'done' && !saved.has(index))) return [];
      if (step !== 'many') return [{ ...shape, mark: undefined }];
      return [{ ...shape, muted: !picked.has(index) && !saved.has(index) }];
    });
  });

  constructor() {
    // Datoteka stiže samo tokom prelaska sa praznog spiska, bez upisa u istoriju pregledača.
    const info = this.router.currentNavigation()?.extras.info;
    if (info instanceof File) this.batch.file.set(info);
    effect(() => {
      const step = this.batch.step();
      // Pre izbora datoteke kadrira postojeće parcele; bez njih mapa ostaje na Srbiji.
      if (!this.mapReady() || (step === 'pick' && !this.store.parcels.ready())) return;
      untracked(() => this.showAll());
    });
    let first = true;
    effect(() => {
      this.batch.step();
      const heading = this.heading();
      if (!first) heading?.nativeElement.focus({ preventScroll: true });
      first = false;
    });
  }

  protected showAll() {
    this.active.set(null);
    const shapes = this.mapped();
    if (shapes.length) this.map().show(bounds(shapes));
  }

  protected ready() {
    this.mapReady.set(true);
  }

  protected show(index: number) {
    const shape = this.shapes()[index];
    if (!shape) return;
    this.active.set(index);
    this.map().show(bounds([shape]));
  }

  /** Klik na granicu na mapi vodi do njenog reda u spisku. */
  protected locate(id: string) {
    if (this.batch.step() !== 'many') return;
    this.active.set(Number(id));
    const row = this.list()?.nativeElement.querySelector<HTMLElement>(`[data-row="${id}"]`);
    row?.scrollIntoView({ block: 'nearest' });
    row?.querySelector<HTMLElement>('.number')?.focus({ preventScroll: true });
  }

  protected restart() {
    this.batch.restart();
    this.active.set(null);
  }

  private async save() {
    const id = await this.batch.save();
    if (id && await this.router.navigate(['/parcels'], { queryParams: { id } })) {
      this.notices.success('Parcela je sačuvana.');
    }
    return undefined;
  }
}
