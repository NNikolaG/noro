import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, signal, viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { FirstParcel } from './first-parcel';
import { ParcelList } from './parcel-list';
import { PanelResizer } from '../../ui/panel-resizer';
import { panelDefault, panelMaximum, panelMinimum, panelWidth } from './panel-width';
import { Icon } from '../../ui/icon';
import { SeasonNotice } from '../../core/billing/season-notice';
import { SatelliteSource } from '../../ui/satellite-source';
import { AlertAnswer, alertAnswers } from '../../core/parcels/alert-answer';
import { OpticalPause } from '../../core/parcels/optical-pause';
import { isUnanswered } from '../../core/parcels/alert-change';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import type { Parcel } from '../../core/parcels/parcel';
import { CollectionStatus } from '../../ui/collection-status';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { HectaresPipe } from '../../ui/hectares';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { BoundaryEdit } from './boundary-edit';
import { BoundaryEditor } from './boundary-editor';
import { ParcelCheckCard } from './parcel-check';
import { ParcelProperties } from './parcel-properties';
import { ParcelTimeline } from './parcel-timeline';
import { ParcelView } from './parcel-view';
import { DayPipe, formatDay } from '../../ui/day';

type Panel = 'list' | 'details';

@Component({
  selector: 'noro-parcels',
  imports: [
    AlertAnswer, FirstParcel, CollectionStatus, ParcelList, PanelResizer, Icon, NgTemplateOutlet, RouterLink, ParcelMap,
    ParcelCheckCard, ParcelProperties, ParcelTimeline, BoundaryEditor, HectaresPipe, PageToolbarContent, DayPipe,
    OpticalPause, SatelliteSource, SeasonNotice,
  ],
  providers: [ParcelView, BoundaryEdit],
  templateUrl: './parcels.html',
  styleUrl: './parcels.scss',
})
export class Parcels {
  private readonly router = inject(Router);
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  private readonly closeSheet = viewChild.required<ElementRef<HTMLButtonElement>>('closeSheet');
  protected readonly store = inject(ParcelsStore);
  protected readonly view = inject(ParcelView);
  protected readonly boundary = inject(BoundaryEdit);
  protected readonly selected = this.view.selected;
  protected readonly parcels = this.store.all;
  protected readonly data = this.store.parcels;
  protected readonly alerts = this.store.alerts;
  protected readonly mapReady = signal(false);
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
  protected readonly switching = signal(false);
  protected readonly answers = alertAnswers;
  protected readonly query = this.workspace.search;
  /** Na uskom ekranu su detalji zatvoreni, pa jedan red ispod mape kaže šta u njima čeka korisnika. */
  protected readonly prompt = computed(() => {
    const alert = this.view.alert();
    if (alert && isUnanswered(alert)) return { icon: 'warning' as const, title: alert.title };
    const review = this.view.review();
    return review?.open ? { icon: 'satellite' as const, title: review.title } : null;
  });
  /** Pregled stoji iznad svojstava kad i sam nešto pita ili kad nema upozorenja koje bi bilo važnije. */
  protected readonly checkFirst = computed(() => {
    const review = this.view.review();
    return !!review?.open && (review.state === 'earlier' || !this.view.alert());
  });
  /**
   * Čitaču ekrana posle izbora parcele ili datuma i posle završenog pregleda: samo ishod, ne ceo panel.
   * Dok podaci stižu ćuti, da se ista parcela ne najavi dvaput.
   */
  protected readonly announcement = computed(() => {
    const parcel = this.selected();
    if (!parcel || !this.alerts.ready() || this.view.check.isLoading()) return '';
    const alert = this.view.alert();
    const outcome = alert ? `${alert.title}, ${formatDay(alert.date)}` : this.view.review()?.title;
    return outcome ? `${parcel.name}: ${outcome}` : parcel.name;
  });

  constructor() {
    effect(() => {
      if (this.selected()) return;
      this.mapReady.set(false);
      this.panel.set(null);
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
    if (value === 'pin' || value === 'unpin') {
      // Ishod prikazuje problemInterceptor.
      this.store.setPinned(id, value === 'pin').subscribe({ error: () => undefined });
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

  protected edit() {
    if (this.sheet().nativeElement.open) this.sheet().nativeElement.close();
    this.boundary.start();
  }

  /** Ishod prikazuje problemInterceptor, i kad API odbije nastavak koji ne staje u paket. */
  protected setMonitoring(parcel: Parcel) {
    if (this.switching()) return;
    this.switching.set(true);
    this.store.setMonitoring(parcel.id, parcel.pausedBy !== null).subscribe({
      next: () => this.switching.set(false),
      error: () => this.switching.set(false),
    });
  }

  protected selectDate(index: number) {
    this.view.index.set(index);
    void this.router.navigate([], {
      queryParams: { day: this.view.days()[index] }, queryParamsHandling: 'merge', replaceUrl: true,
    });
  }

  protected pick(id: string) {
    this.query.set('');
    void this.router.navigate(['/parcels'], { queryParams: { id }, queryParamsHandling: 'merge' });
  }
}
