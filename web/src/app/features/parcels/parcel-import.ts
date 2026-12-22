import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, ElementRef, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { applyEach, disabled, form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { EmailReminder } from '../../core/auth/email-reminder';
import { overflow, type Plan } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { Notices } from '../../core/notices';
import { ApiError } from '../../core/http/problem';
import { type ImportedBoundary, type LandType, landTypes } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { Workspace } from '../../core/shell/workspace';
import { Icon } from '../../ui/icon';
import { bounds, type MapParcel } from '../../ui/parcel-map/map-data';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { FieldFeedback } from '../../ui/field-feedback';
import { FilePicker } from '../../ui/file-picker/file-picker';
import { formatHectares, HectaresPipe } from '../../ui/hectares';
import { Select } from '../../ui/select/select';
import { boundaryFormats } from './boundary-formats';
import { EmailUnlock } from './email-unlock';

interface Row {
  selected: boolean;
  name: string;
  landType: LandType;
  /** Granica koju API ne prihvata ili koja je već sačuvana; ne nudi se za čuvanje. */
  locked: boolean;
}

type Step = 'pick' | 'single' | 'many' | 'done';

const landTypeOptions = Object.entries(landTypes).map(([value, label]) => ({ value: value as LandType, label }));

const isOne = (count: number) => count % 10 === 1 && count % 100 !== 11;
const isFew = (count: number) => count % 10 >= 2 && count % 10 <= 4 && !(count % 100 >= 12 && count % 100 <= 14);

/** „Prati 1 parcelu”, „Prati 3 parcele”, „Prati 5 parcela”. */
function followLabel(count: number) {
  if (!count) return 'Prati parcele';
  return `Prati ${count} ${isOne(count) ? 'parcelu' : isFew(count) ? 'parcele' : 'parcela'}`;
}

/** „U paket Besplatno staje još 1 parcela do 10 ha.”; prazno kad paket nema ograničenja. */
export function planRoom({ name, parcelsLeft, areaLeft }: Plan): string {
  if (parcelsLeft === 0 || areaLeft === 0) return `Paket ${name} je popunjen.`;
  const parcels = parcelsLeft === null ? '' : ` još ${parcelsLeft} ${isFew(parcelsLeft) ? 'parcele' : 'parcela'}`;
  const area = areaLeft === null ? '' : `${parcels ? ' do' : ' još'} ${formatHectares(areaLeft)}`;
  return parcels || area ? `U paket ${name} staje${parcels}${area}.` : '';
}

/** Ista granica posle zaokruživanja: isti delovi i prstenovi, a svaka tačka na manje od desetak centimetara. */
function sameBoundary(a: ImportedBoundary['geometry'], b: ImportedBoundary['geometry']) {
  const first = a.coordinates.flat();
  const second = b.coordinates.flat();
  return first.length === second.length && first.every((ring, at) => {
    const other = second[at];
    return ring.length === other.length
      && ring.every(([x, y], index) => Math.abs(x - other[index][0]) < 1e-6 && Math.abs(y - other[index][1]) < 1e-6);
  });
}

/**
 * Uvoz granica iz datoteke: API pročita datoteku bez čuvanja, korisnik proveri granice na mapi,
 * izabere ih i da im ime i vrstu zemljišta, pa se svaka čuva kao nova parcela. Jedna ispravna
 * granica ide pravo na ime i vrstu, bez spiska.
 */
@Component({
  selector: 'noro-parcel-import',
  imports: [
    EmailReminder, EmailUnlock, FieldFeedback, FilePicker, FormField, FormRoot, HectaresPipe, Icon, NgTemplateOutlet, PageToolbarContent, ParcelMap,
    RouterLink, Select,
  ],
  templateUrl: './parcel-import.html',
  styleUrl: './parcel-import.scss',
  host: { class: 'noro-map-screen', '[class.wide]': `step() === 'many'` },
})
export class ParcelImport {
  private readonly api = inject(ParcelsApi);
  private readonly store = inject(ParcelsStore);
  private readonly router = inject(Router);
  private readonly notices = inject(Notices);
  private readonly map = viewChild.required(ParcelMap);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  protected readonly back = inject(Workspace).map;
  protected readonly landTypes = landTypeOptions;
  protected readonly formats = boundaryFormats;
  // Datoteka stiže samo tokom prelaska sa praznog spiska, bez upisa u istoriju pregledača.
  protected readonly file = signal<File | null>(this.initialFile());

  private initialFile() {
    const info = this.router.currentNavigation()?.extras.info;
    return info instanceof File ? info : null;
  }

  protected readonly preview = rxResource({
    params: () => this.file() ?? undefined,
    stream: ({ params }) => this.api.previewImport(params),
  });
  protected readonly boundaries = computed(() => this.preview.hasValue() ? this.preview.value().boundaries : []);
  protected readonly skipped = computed(() => this.preview.hasValue() ? this.preview.value().skipped : 0);
  protected readonly usable = computed(() => this.boundaries().filter(item => item.problem === null).length);

  /** Poruka API-ja za datoteku koja ne može da se pročita; ostale greške prikazuje problemInterceptor. */
  protected readonly fileError = computed(() => {
    const error = this.preview.error();
    if (!(error instanceof ApiError)) return error ? 'Datoteka nije pročitana. Pokušaj ponovo.' : '';
    return error.is('validation-failed')
      ? error.problem.errors?.['file']?.[0] ?? error.problem.detail ?? 'Datoteka nije pročitana.'
      : 'Datoteka nije pročitana. Pokušaj ponovo.';
  });

  protected readonly plan = inject(PlanStore).status;
  /** Paket i postojeće parcele su bar jednom stigli (ili nisu uspeli); osvežavanje posle toga ne sme da poništi izbor. */
  private readonly planKnown = linkedSignal<boolean, boolean>({
    source: () => (this.plan.hasValue() || this.plan.error() !== undefined)
      && (this.store.parcels.ready() || this.store.parcels.error() !== undefined),
    computation: (known, previous) => known || (previous?.value ?? false),
  });

  /** Sačuvane parcele po redu granice u datoteci i poruke za one koje nisu sačuvane. */
  protected readonly saved = signal<ReadonlyMap<number, string>>(new Map());
  protected readonly failures = signal<ReadonlyMap<number, string>>(new Map());
  protected readonly saving = signal<number | null>(null);
  private readonly finished = signal(false);

  protected readonly step = computed<Step>(() => {
    if (!this.preview.hasValue()) return 'pick';
    if (this.finished()) return 'done';
    return this.boundaries().length === 1 && this.usable() === 1 ? 'single' : 'many';
  });

  /** Granice koje se poklapaju sa parcelom iz naloga; mogu da se izaberu, ali se unapred ne biraju. */
  protected readonly followed = computed<ReadonlySet<number>>(() => {
    const saved = new Set(this.saved().values());
    const parcels = this.store.all().filter(parcel => !saved.has(parcel.id));
    return new Set(this.boundaries().flatMap((item, index) =>
      item.problem === null && parcels.some(parcel => sameBoundary(item.geometry, parcel.boundary)) ? [index] : []));
  });

  private readonly model = linkedSignal<{ rows: Row[] }>(() => {
    const boundaries = this.boundaries();
    this.planKnown();
    const followed = untracked(this.followed);
    const fresh = boundaries.flatMap((item, index) => item.problem === null && !followed.has(index) ? [index] : []);
    // Unapred je izabrano samo ono što se još ne prati i staje u paket.
    const over = untracked(() => this.beyondPlan(fresh));
    const single = boundaries.length === 1;
    return {
      rows: boundaries.map(({ name, problem }, index) => ({
        selected: problem === null && (single || (!followed.has(index) && !over.has(index))),
        name: name ?? (single ? landTypes.forest : `Parcela ${index + 1}`),
        landType: 'forest',
        locked: problem !== null,
      })),
    };
  });

  protected readonly form = form(this.model, path => {
    applyEach(path.rows, row => {
      disabled(row, { when: ({ valueOf }) => valueOf(row.locked) });
      required(row.name, { message: 'Unesi ime parcele.', when: ({ valueOf }) => valueOf(row.selected) });
      maxLength(row.name, 100, { message: 'Ime može imati najviše 100 znakova.' });
    });
  }, {
    submission: { action: () => this.save() },
  });

  private readonly pending = computed(() => this.model().rows.flatMap((row, index) => row.locked ? [] : [index]));
  private readonly fresh = computed(() => this.pending().filter(index => !this.followed().has(index)));
  private readonly picked = computed(() => this.pending().filter(index => this.model().rows[index].selected), {
    // Izmena imena ne sme ponovo da crta sve granice na mapi.
    equal: (before, after) => before.join() === after.join(),
  });
  protected readonly chosen = computed(() => this.picked().length);
  protected readonly chosenArea = computed(() => this.picked().reduce((sum, index) => sum + this.boundaries()[index].area, 0));
  protected readonly action = computed(() => this.failures().size ? 'Pokušaj ponovo'
    : this.step() === 'single' ? 'Prati ovu parcelu' : followLabel(this.chosen()));
  protected readonly otherLand = computed(() => this.picked().some(index => this.model().rows[index].landType !== 'forest'));
  /** Zajednička vrsta izabranih parcela; prazno kad se razlikuju. */
  protected readonly commonType = computed(() => {
    const types = new Set(this.picked().map(index => this.model().rows[index].landType));
    return types.size === 1 ? [...types][0] : '';
  });

  protected readonly room = computed(() => this.plan.hasValue() ? planRoom(this.plan.value()) : '');
  /** Izabrane granice (po redu u datoteci) koje ne staju u ostatak paketa. */
  protected readonly overPlan = computed(() => this.beyondPlan(this.picked()));
  /** Bar jedna granica iz datoteke ne staje, pa se nudi način da stane. */
  protected readonly limited = computed(() => this.overPlan().size > 0 || this.beyondPlan(this.fresh()).size > 0);
  protected readonly trialOffer = computed(() => this.plan.hasValue() ? this.plan.value().trialOffer : null);
  private readonly unlocking = signal(false);

  private beyondPlan(indexes: readonly number[]): ReadonlySet<number> {
    if (!this.plan.hasValue()) return new Set();
    const over = overflow(this.plan.value(), indexes.map(index => this.boundaries()[index].area));
    return new Set([...over].map(at => indexes[at]));
  }

  /** Granica istaknuta na mapi i u spisku. */
  protected readonly active = signal<number | null>(null);
  private readonly mapReady = signal(false);
  private readonly shapes = computed(() => this.boundaries().map<MapParcel | null>((item, index) => {
    if (item.problem !== null) return null;
    const [[west, south], [east, north]] = bounds([{ boundary: item.geometry }]);
    return {
      id: String(index), place: null, outline: item.outline, boundary: item.geometry, mark: String(index + 1),
      center: [(west + east) / 2, (south + north) / 2],
    };
  }));
  protected readonly mapped = computed<readonly MapParcel[]>(() => {
    const step = this.step();
    if (step === 'pick') return this.store.all();
    const picked = new Set(this.picked());
    const saved = this.saved();
    return this.shapes().flatMap<MapParcel>((shape, index) => {
      if (!shape || (step === 'done' && !saved.has(index))) return [];
      if (step !== 'many') return [{ ...shape, mark: undefined }];
      return [{ ...shape, muted: !picked.has(index) && !saved.has(index) }];
    });
  });
  protected readonly created = computed(() => [...this.saved()].map(([index, id]) => ({
    id, name: this.model().rows[index].name, area: this.boundaries()[index].area,
  })));

  constructor() {
    effect(() => {
      const step = this.step();
      // Pre izbora datoteke kadrira postojeće parcele; bez njih mapa ostaje na Srbiji.
      if (!this.mapReady() || (step === 'pick' && !this.store.parcels.ready())) return;
      untracked(() => this.showAll());
    });
    let first = true;
    effect(() => {
      this.step();
      const heading = this.heading();
      if (!first) heading?.nativeElement.focus({ preventScroll: true });
      first = false;
    });
    effect(() => {
      // Posle potvrde emaila paket je veći, pa se bira i ono što do tada nije stajalo.
      if (!this.unlocking() || this.plan.isLoading()) return;
      untracked(() => {
        this.unlocking.set(false);
        const fresh = new Set(this.fresh());
        const over = this.beyondPlan([...fresh]);
        this.update((row, index) => fresh.has(index) ? { ...row, selected: !over.has(index) } : row);
      });
    });
  }

  private update(change: (row: Row, index: number) => Row) {
    this.model.update(({ rows }) => ({ rows: rows.map(change) }));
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
    if (this.step() !== 'many') return;
    this.active.set(Number(id));
    const row = this.list()?.nativeElement.querySelector<HTMLElement>(`[data-row="${id}"]`);
    row?.scrollIntoView({ block: 'nearest' });
    row?.querySelector<HTMLElement>('.number')?.focus({ preventScroll: true });
  }

  protected setAll(landType: string) {
    const picked = new Set(this.picked());
    this.update((row, index) => picked.has(index) ? { ...row, landType: landType as LandType } : row);
  }

  protected unlocked() {
    this.plan.reload();
    this.unlocking.set(true);
  }

  protected restart() {
    this.file.set(null);
    this.saved.set(new Map());
    this.failures.set(new Map());
    this.finished.set(false);
    this.active.set(null);
  }

  /** Čuva izabrane granice jednu po jednu; kad paket ili veza zaustave čuvanje, ostale ne šalje. */
  private async save() {
    const queue = this.picked();
    if (!queue.length || this.overPlan().size) return undefined;
    const failures = new Map<number, string>();
    this.failures.set(failures);
    for (const [at, index] of queue.entries()) {
      const row = this.model().rows[index];
      this.saving.set(index);
      try {
        const parcel = await firstValueFrom(this.store.create({
          name: row.name.trim(), landType: row.landType, geometry: this.boundaries()[index].geometry,
        }));
        this.saved.update(saved => new Map(saved).set(index, parcel.id));
        this.update((item, position) => position === index ? { ...item, locked: true } : item);
      } catch (error) {
        if (!(error instanceof ApiError)) {
          this.saving.set(null);
          throw error;
        }
        if (error.is('validation-failed')) {
          const messages = error.problem.errors ?? {};
          failures.set(index, messages['name']?.[0] ?? messages['geometry']?.[0] ?? error.problem.detail ?? 'Granica nije sačuvana.');
          continue;
        }
        // Razlog je već prikazao problemInterceptor.
        for (const rest of queue.slice(at)) failures.set(rest, 'Nije sačuvano.');
        break;
      }
    }
    this.saving.set(null);
    this.failures.set(new Map(failures));
    const created = this.created();
    if (created.length || failures.size) this.plan.reload();
    if (failures.size) return undefined;
    if (created.length > 1) this.finished.set(true);
    else if (await this.router.navigate(['/parcels'], { queryParams: { id: created[0].id } })) {
      this.notices.success('Parcela je sačuvana.');
    }
    return undefined;
  }
}
