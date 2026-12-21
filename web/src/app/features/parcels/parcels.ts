import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, linkedSignal, signal, viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, EMPTY, expand, of, switchMap, timer } from 'rxjs';

import { FirstParcel } from './first-parcel';
import { ParcelList } from './parcel-list';
import { PanelResizer } from '../../ui/panel-resizer';
import { panelDefault, panelMaximum, panelMinimum, panelWidth } from './panel-width';
import { Icon } from '../../ui/icon';
import { SeasonNotice } from '../../core/billing/season-notice';
import { SatelliteSource } from '../../ui/satellite-source';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import type { EarlierChange, Parcel, ParcelAlert } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { CollectionStatus } from '../../ui/collection-status';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { formatHectares, HectaresPipe } from '../../ui/hectares';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { BoundaryDraft } from './boundary';
import { outerRings } from '../../core/parcels/sketch';
import { BoundaryEditor } from './boundary-editor';
import { checkState, checkTitles, unfinished } from './check-state';
import { ParcelCheckCard } from './parcel-check';
import { ParcelTimeline } from './parcel-timeline';
import { DayPipe } from '../../ui/day';
import { Notices } from '../../core/notices';
import { ApiError, problemMessage } from '../../core/http/problem';

const percent = new Intl.NumberFormat('sr-Latn', { style: 'percent', maximumSignificantDigits: 2 });

function staleZone(alert: ParcelAlert) {
  return Date.parse(alert.createdAt) < Date.parse(alert.parcel.geometryUpdatedAt);
}

/** Koliko često se pita za nezavršen pregled dok je ekran otvoren. */
const checkInterval = 60_000;

type Panel = 'list' | 'details';

@Component({
  selector: 'noro-parcels',
  imports: [
    FirstParcel, CollectionStatus, ParcelList, PanelResizer, Icon, NgTemplateOutlet, RouterLink, ParcelMap,
    ParcelCheckCard, ParcelTimeline, BoundaryEditor, HectaresPipe, PageToolbarContent, DayPipe,
    SatelliteSource, SeasonNotice,
  ],
  templateUrl: './parcels.html',
  styleUrl: './parcels.scss',
})
export class Parcels {
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  private readonly closeSheet = viewChild.required<ElementRef<HTMLButtonElement>>('closeSheet');
  private readonly api = inject(ParcelsApi);
  protected readonly store = inject(ParcelsStore);
  protected readonly parcels = this.store.all;
  protected readonly data = this.store.parcels;
  protected readonly alerts = this.store.alerts;
  protected readonly mapReady = signal(false);
  protected readonly draft = linkedSignal<string | undefined, BoundaryDraft | null>({
    source: computed(() => this.selected()?.id), computation: () => null,
  });
  protected readonly compact = signal(false);
  protected readonly initial = panelDefault;
  protected readonly minimum = panelMinimum;
  protected readonly limit = signal(panelMaximum);
  protected readonly listWidth = panelWidth('noro-parcel-list-width', this.limit);
  protected readonly detailsWidth = panelWidth('noro-parcel-details-width', this.limit);
  protected readonly panel = signal<Panel | null>(null);
  protected readonly workspace = inject(Workspace);
  protected readonly showList = this.workspace.showList;
  protected readonly showDetails = this.workspace.showDetails;
  private readonly notices = inject(Notices);
  protected readonly saving = signal(false);
  protected readonly switching = signal(false);
  /** Nepotvrđena moguća promena se ne vidi na mapi; ostaje u istoriji upozorenja parcele. */
  private readonly current = computed(() => this.alerts.items().filter(a => a.status !== 'dismissed'));
  /** Koraci vremenske trake su dani upozorenja, dok API ne počne da šalje dane snimaka. */
  protected readonly days = computed(() => [...new Set(this.current().map(a => a.date))].sort());
  protected readonly index = linkedSignal(() => {
    const days = this.days();
    const index = days.indexOf(this.params()?.get('day') ?? '');
    return index < 0 ? days.length - 1 : index;
  });
  protected readonly day = computed<string | undefined>(() => this.days()[this.index()]);
  protected readonly visibleAlerts = computed(() => {
    const day = this.day();
    return day ? this.current().filter(a => a.date <= day) : [];
  });
  protected readonly visibleDays = computed(() => this.visibleAlerts().map(a => a.date));
  private readonly confirmedAlerts = computed(() => this.visibleAlerts().filter(a => a.status === 'confirmed'));
  protected readonly changeIds = computed(() => this.confirmedAlerts().map(a => a.parcel.id));
  protected readonly candidateIds = computed(() => this.visibleAlerts().filter(a => a.status === 'candidate').map(a => a.parcel.id));
  /**
   * Mapa prikazuje zonu najnovijeg potvrđenog upozorenja svake parcele. Moguća promena nema zonu
   * na mapi, da tiha oznaka ne izgleda kao uzbuna (odluka 0017).
   */
  protected readonly mapParcels = computed(() => {
    const zones = new Map<string, NonNullable<ParcelAlert['zone']> | undefined>();
    for (const alert of this.confirmedAlerts()) {
      if (!zones.has(alert.parcel.id)) zones.set(alert.parcel.id, staleZone(alert) ? undefined : alert.zone ?? undefined);
    }
    return this.parcels().map(parcel => ({ ...parcel, change: zones.get(parcel.id) }));
  });
  protected readonly query = this.workspace.search;
  protected readonly selected = computed(() => this.store.find(this.params()?.get('id')) ?? this.parcels().at(0));
  /** Uređivač čuva jedan spoljni prsten. Ostali delovi i unutrašnji prstenovi bi se izgubili. */
  protected readonly editable = computed(() => {
    const polygons = this.selected()?.boundary.coordinates;
    return polygons?.length === 1 && polygons[0].length === 1;
  });
  /** Najnovije upozorenje izabrane parcele, i kad je to moguća promena koja čeka potvrdu. */
  protected readonly alert = computed(() => this.visibleAlerts().find(a => a.parcel.id === this.selected()?.id));
  /** Granica je menjana posle otkrivanja promene, pa se zona odnosi na prethodnu granicu. */
  protected readonly stale = computed(() => {
    const alert = this.alert();
    return !!alert && staleZone(alert);
  });
  /** Opis zone na mapi, za isto upozorenje čija se zona crta. */
  protected readonly changeSummary = computed(() => {
    const alert = this.confirmedAlerts().find(a => a.parcel.id === this.selected()?.id);
    if (!alert || staleZone(alert)) return undefined;
    if (alert.area === null) return 'Mesto promene nije izmereno';
    const share = alert.parcel.area > 0 ? ' · ' + percent.format(alert.area / alert.parcel.area) : '';
    return formatHectares(alert.area) + share;
  });
  /** Pregled izabrane parcele. Ponovo se čita kad se promeni granica ili pauza, i dok ne bude završen. */
  protected readonly check = rxResource({
    params: () => {
      const parcel = this.selected();
      return parcel && { id: parcel.id, version: parcel.geometryUpdatedAt, paused: parcel.pausedBy !== null };
    },
    stream: ({ params }) => this.api.check(params.id).pipe(
      expand(check => {
        const parcel = this.store.find(params.id);
        if (!parcel || !unfinished(parcel, check)) return EMPTY;
        return timer(checkInterval).pipe(switchMap(() => this.api.check(params.id)), catchError(() => of(check)));
      }),
    ),
  });
  /** null dok pregled nije učitan: tada se ne tvrdi ni da je parcela pregledana ni da nije. */
  protected readonly review = computed(() => {
    const parcel = this.selected();
    if (!parcel || !this.check.hasValue()) return null;
    const check = this.check.value();
    const state = checkState(parcel, check, this.current().some(alert => alert.parcel.id === parcel.id));
    return {
      check, state, title: checkTitles[state],
      /** Izostanak upozorenja nešto znači tek posle poređenja ove granice. */
      compared: state === 'earlier' || state === 'clear' || state === 'reviewed',
      open: state === 'earlier' ? check.earlier.some(change => change.feedback === null) : state !== 'clear' && state !== 'reviewed',
    };
  });
  protected readonly parcelDays = computed(() => {
    const id = this.selected()?.id;
    return new Set(this.current().filter(a => a.parcel.id === id).map(a => a.date));
  });

  constructor() {
    effect(() => {
      const current = this.selected();
      if (current) this.workspace.remember(current, this.day() ?? null);
      else {
        this.mapReady.set(false);
        this.panel.set(null);
      }
    });
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => {
        const width = entry.contentRect.width / parseFloat(getComputedStyle(document.documentElement).fontSize);
        const compact = width < 62;
        // Mapi ostaje najmanje 26 rem i kada su oba panela otvorena.
        this.limit.set(Math.max(panelDefault, Math.min(panelMaximum, Math.floor((width - 26) / 2))));
        if (!compact && this.compact() && this.panel()) this.sheet().nativeElement.close();
        this.compact.set(compact);
      });
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected async action(value: string, id: string) {
    if (value === 'alerts') {
      await this.router.navigate(['/alerts'], { queryParams: { parcel: id } });
      return;
    }
    if (this.selected()?.id !== id) {
      await this.router.navigate([], { queryParams: { id }, queryParamsHandling: 'merge' });
    }
    if (this.compact()) {
      this.panel.set('details');
      this.closeSheet().nativeElement.focus();
    } else {
      this.showDetails.set(true);
    }
  }

  protected toggle(panel: Panel) {
    if (this.compact()) {
      this.panel.set(panel);
      this.sheet().nativeElement.showModal();
    } else {
      const state = panel === 'list' ? this.showList : this.showDetails;
      state.update(value => !value);
    }
  }

  protected answered(change: EarlierChange) {
    this.check.update(check => check && {
      ...check, earlier: check.earlier.map(item => item.id === change.id ? change : item),
    });
  }

  protected edit() {
    if (this.sheet().nativeElement.open) this.sheet().nativeElement.close();
    const current = this.selected();
    if (current && this.editable()) this.draft.set(new BoundaryDraft(outerRings(current.boundary)[0]));
  }

  protected chooseVertex(index: number) {
    this.draft()?.active.update(active => active === index ? null : index);
  }

  protected confirm() {
    const draft = this.draft();
    const result = draft?.result();
    const id = this.selected()?.id;
    if (!result || !id || this.saving()) return;
    this.saving.set(true);
    this.store.saveBoundary(id, result.boundary).subscribe({
      next: () => {
        this.saving.set(false);
        if (this.draft() === draft) this.draft.set(null);
      },
      // Ostale greške prikazuje problemInterceptor; nacrt ostaje otvoren za ispravku.
      error: (error: unknown) => {
        this.saving.set(false);
        if (error instanceof ApiError && error.is('validation-failed')) {
          this.notices.error(error.problem.errors?.['geometry']?.[0] ?? problemMessage(error.problem));
        }
      },
    });
  }

  /** Nastavak koji ne staje u paket API odbija, a poruku sa razlogom prikazuje problemInterceptor. */
  protected setMonitoring(parcel: Parcel) {
    if (this.switching()) return;
    this.switching.set(true);
    const resume = parcel.pausedBy !== null;
    this.store.setMonitoring(parcel.id, resume).subscribe({
      next: () => {
        this.switching.set(false);
        this.notices.success(resume ? 'Praćenje je nastavljeno.' : 'Praćenje je pauzirano.');
      },
      error: () => this.switching.set(false),
    });
  }

  protected selectDate(index: number) {
    this.index.set(index);
    void this.router.navigate([], {
      queryParams: { day: this.days()[index] }, queryParamsHandling: 'merge', replaceUrl: true,
    });
  }

  protected pick(id: string) {
    this.query.set('');
    void this.router.navigate(['/parcels'], { queryParams: { id }, queryParamsHandling: 'merge' });
  }
}
