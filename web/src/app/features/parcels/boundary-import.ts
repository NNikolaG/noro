import { computed, effect, inject, Injectable, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { overflow, type Plan } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { ApiError, fieldMessage } from '../../core/http/problem';
import { type LandType, landTypes } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { formatHectares } from '../../ui/hectares';
import { plural } from '../../ui/plural';
import { sameBoundary } from './boundary';

export interface ImportRow {
  selected: boolean;
  name: string;
  landType: LandType;
  /** Granica koju API ne prihvata ili koja je već sačuvana; ne nudi se za čuvanje. */
  locked: boolean;
}

type Step = 'pick' | 'single' | 'many' | 'done';

/** „U paket Besplatno staje još 1 parcela do 10 ha.”; prazno kad paket nema ograničenja. */
function planRoom({ name, parcelsLeft, areaLeft }: Plan): string {
  if (parcelsLeft === 0 || areaLeft === 0) return `Paket ${name} je popunjen.`;
  const parcels = parcelsLeft === null ? '' : ` još ${parcelsLeft} ${plural(parcelsLeft, 'parcela', 'parcele', 'parcela')}`;
  const area = areaLeft === null ? '' : `${parcels ? ' do' : ' još'} ${formatHectares(areaLeft)}`;
  return parcels || area ? `U paket ${name} staje${parcels}${area}.` : '';
}

/**
 * Jedan uvoz granica: pročitana datoteka, izbor i imena parcela, ostatak paketa i čuvanje.
 * Živi koliko i ekran uvoza; mapu, fokus i prelazak na drugi ekran vodi `ParcelImport`.
 */
@Injectable()
export class BoundaryImport {
  private readonly api = inject(ParcelsApi);
  private readonly store = inject(ParcelsStore);

  readonly file = signal<File | null>(null);
  readonly preview = rxResource({
    params: () => this.file() ?? undefined,
    stream: ({ params }) => this.api.previewImport(params),
  });
  readonly boundaries = computed(() => this.preview.hasValue() ? this.preview.value().boundaries : []);
  readonly skipped = computed(() => this.preview.hasValue() ? this.preview.value().skipped : 0);
  readonly usable = computed(() => this.boundaries().filter(item => item.problem === null).length);

  /** Poruka API-ja za datoteku koja ne može da se pročita; ostale greške prikazuje problemInterceptor. */
  readonly fileError = computed(() => {
    const error = this.preview.error();
    if (!(error instanceof ApiError)) return error ? 'Datoteka nije pročitana. Pokušaj ponovo.' : '';
    return error.is('validation-failed')
      ? fieldMessage(error.problem, 'file') ?? error.problem.detail ?? 'Datoteka nije pročitana.'
      : 'Datoteka nije pročitana. Pokušaj ponovo.';
  });

  readonly plan = inject(PlanStore).status;
  /** Paket i postojeće parcele su bar jednom stigli (ili nisu uspeli); osvežavanje posle toga ne sme da poništi izbor. */
  private readonly planKnown = linkedSignal<boolean, boolean>({
    source: () => (this.plan.hasValue() || this.plan.error() !== undefined)
      && (this.store.parcels.ready() || this.store.parcels.error() !== undefined),
    computation: (known, previous) => known || (previous?.value ?? false),
  });

  /** Sačuvane parcele po redu granice u datoteci i poruke za one koje nisu sačuvane. */
  readonly saved = signal<ReadonlyMap<number, string>>(new Map());
  readonly failures = signal<ReadonlyMap<number, string>>(new Map());
  readonly saving = signal<number | null>(null);
  private readonly finished = signal(false);

  readonly step = computed<Step>(() => {
    if (!this.preview.hasValue()) return 'pick';
    if (this.finished()) return 'done';
    return this.boundaries().length === 1 && this.usable() === 1 ? 'single' : 'many';
  });

  /** Granice koje se poklapaju sa parcelom iz naloga; mogu da se izaberu, ali se unapred ne biraju. */
  readonly followed = computed<ReadonlySet<number>>(() => {
    const saved = new Set(this.saved().values());
    const parcels = this.store.all().filter(parcel => !saved.has(parcel.id));
    return new Set(this.boundaries().flatMap((item, index) =>
      item.problem === null && parcels.some(parcel => sameBoundary(item.geometry, parcel.boundary)) ? [index] : []));
  });

  /** Red za svaku granicu iz datoteke; nova datoteka pravi redove iznova. */
  readonly model = linkedSignal<{ rows: ImportRow[] }>(() => {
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

  private readonly pending = computed(() => this.model().rows.flatMap((row, index) => row.locked ? [] : [index]));
  private readonly fresh = computed(() => this.pending().filter(index => !this.followed().has(index)));
  readonly picked = computed(() => this.pending().filter(index => this.model().rows[index].selected), {
    // Izmena imena ne sme ponovo da crta sve granice na mapi.
    equal: (before, after) => before.join() === after.join(),
  });
  readonly chosen = computed(() => this.picked().length);
  readonly chosenArea = computed(() => this.picked().reduce((sum, index) => sum + this.boundaries()[index].area, 0));
  readonly otherLand = computed(() => this.picked().some(index => this.model().rows[index].landType !== 'forest'));
  /** Zajednička vrsta izabranih parcela; prazno kad se razlikuju. */
  readonly commonType = computed(() => {
    const types = new Set(this.picked().map(index => this.model().rows[index].landType));
    return types.size === 1 ? [...types][0] : '';
  });

  readonly room = computed(() => this.plan.hasValue() ? planRoom(this.plan.value()) : '');
  /** Izabrane granice (po redu u datoteci) koje ne staju u ostatak paketa. */
  readonly overPlan = computed(() => this.beyondPlan(this.picked()));
  /** Bar jedna granica iz datoteke ne staje, pa se nudi način da stane. */
  readonly limited = computed(() => this.overPlan().size > 0 || this.beyondPlan(this.fresh()).size > 0);
  readonly trialOffer = computed(() => this.plan.hasValue() ? this.plan.value().trialOffer : null);
  private readonly unlocking = signal(false);

  private beyondPlan(indexes: readonly number[]): ReadonlySet<number> {
    if (!this.plan.hasValue()) return new Set();
    const over = overflow(this.plan.value(), indexes.map(index => this.boundaries()[index].area));
    return new Set([...over].map(at => indexes[at]));
  }

  readonly created = computed(() => [...this.saved()].map(([index, id]) => ({
    id, name: this.model().rows[index].name, area: this.boundaries()[index].area,
  })));

  constructor() {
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

  private update(change: (row: ImportRow, index: number) => ImportRow) {
    this.model.update(({ rows }) => ({ rows: rows.map(change) }));
  }

  setAll(landType: string) {
    const picked = new Set(this.picked());
    this.update((row, index) => picked.has(index) ? { ...row, landType: landType as LandType } : row);
  }

  unlocked() {
    this.plan.reload();
    this.unlocking.set(true);
  }

  restart() {
    this.file.set(null);
    this.saved.set(new Map());
    this.failures.set(new Map());
    this.finished.set(false);
  }

  /**
   * Čuva izabrane granice jednu po jednu; kad paket ili veza zaustave čuvanje, ostale ne šalje.
   * Vraća parcelu kad je sačuvana samo ona, pa može odmah da se otvori.
   */
  async save(): Promise<string | null> {
    const queue = this.picked();
    if (!queue.length || this.overPlan().size) return null;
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
          failures.set(index, fieldMessage(error.problem, 'name', 'geometry') ?? error.problem.detail ?? 'Granica nije sačuvana.');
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
    if (failures.size) return null;
    if (created.length === 1) return created[0].id;
    this.finished.set(true);
    return null;
  }
}
