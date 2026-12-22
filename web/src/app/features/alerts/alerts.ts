import { afterNextRender, afterRenderEffect, Component, computed, ElementRef, inject, Injector, viewChildren } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink, Scroll } from '@angular/router';
import { filter, take } from 'rxjs';

import { AlertPreview } from './alert-preview';
import { Tooltip } from '../../ui/tooltip/tooltip';
import { Select } from '../../ui/select/select';
import { Icon } from '../../ui/icon';
import { SeasonNotice } from '../../core/billing/season-notice';
import { SatelliteSource } from '../../ui/satellite-source';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { CollectionStatus } from '../../ui/collection-status';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { HectaresPipe } from '../../ui/hectares';
import { DayPipe } from '../../ui/day';

@Component({
  selector: 'noro-alerts',
  imports: [CollectionStatus, AlertPreview, Tooltip, Select, Icon, RouterLink, HectaresPipe, DayPipe, PageToolbarContent, SatelliteSource, SeasonNotice],
  template: `
    <ng-template noroPageToolbar>
      <h1>Upozorenja</h1>
      @if (parcels.items().length || filter()) {
        <noro-select class="compact" label="Parcela" [options]="options()"
          [value]="filter() ?? 'all'" (valueChange)="filterBy($event)" />
      }
    </ng-template>
    @if (!parcels.ready() || parcels.error()) {
      <noro-collection-status [state]="parcels" loadingMessage="Učitavanje parcela…"
        errorMessage="Parcele nisu učitane." staleMessage="Parcele nisu osvežene." />
    }
    @if (parcels.ready()) {
      <noro-collection-status [state]="alerts" loadingMessage="Učitavanje upozorenja…"
        errorMessage="Upozorenja nisu učitana." staleMessage="Osvežavanje nije uspelo. Prikazana su prethodna upozorenja." />
    }
    @if (parcels.ready() && alerts.ready()) {
      <ul>
        @for (item of items(); track item.id; let index = $index) {
          @let open = preview() === item.id;
          <!-- eslint-disable-next-line @angular-eslint/template/interactive-supports-focus -- Hvata tastere linka i pregleda u redu; sam red ne prima fokus. -->
          <li #entry (keydown)="navigate($event, index)" [class.open]="open" [class.dismissed]="item.status === 'dismissed'" (focusin)="workspace.lastAlert.set(item.id)">
            <a #row class="noro-list-item" [state]="{sourceAlert: item.id}" routerLink="/parcels" [queryParams]="{id: item.parcel.id, day: item.date}">
              @let status = item.status === 'candidate' ? 'Čeka potvrdu' : item.status === 'dismissed' ? 'Nije potvrđeno'
                : item.feedback ? 'Odgovoreno' : 'Bez odgovora';
              <span class="status" [class.quiet]="item.feedback || item.status !== 'confirmed'" role="img" [attr.aria-label]="status" [title]="status">
                <noro-icon [name]="item.status === 'candidate' ? 'pending' : item.status === 'dismissed' ? 'unconfirmed' : item.feedback ? 'checkedCircle' : 'warning'" />
              </span>
              <span class="title">{{ item.title }}</span>
              <span class="meta">
                @if (!filter()) { {{ item.parcel.name }} · }{{ item.location }}
                @if (item.status === 'candidate') { · čeka potvrdu sledećim snimkom } @else if (item.status === 'dismissed') { · nije potvrđeno }
              </span>
              <span class="area">@if (item.area !== null) { {{ item.area | hectares }} }</span>
              <span class="day">{{ item.date | day:'short' }}</span>
            </a>
            <button class="noro-button" data-variant="ghost" data-icon-only type="button"
              [noroTooltip]="(open ? 'Zatvori pregled' : 'Brzi pregled') + ' · ' + item.parcel.name"
              [attr.aria-expanded]="open" [attr.aria-controls]="open ? 'preview-' + item.id : null"
              (click)="expand(index, !open)">
              <noro-icon name="next" />
            </button>
            @if (open) {
              <noro-alert-preview [id]="'preview-' + item.id" [item]="item" />
            }
          </li>
        } @empty {
          <li class="empty">
            <div class="noro-empty">
              @if (!parcels.items().length) {
                <strong role="status">Ovde ćeš videti promene na parcelama koje pratiš.</strong>
                <a class="noro-button" routerLink="/parcels">Dodaj prvu parcelu</a>
              } @else if (filter()) {
                <strong role="status">Ovde stižu upozorenja za izabranu parcelu. Da li je već pregledana, piše u njenim detaljima.</strong>
                <button type="button" class="noro-button" (click)="filterBy('all')">Prikaži sve parcele</button>
              } @else {
                <strong role="status">Ovde stižu upozorenja o novim promenama. Da li je parcela već pregledana, piše u njenim detaljima.</strong>
                <a class="noro-button" [routerLink]="workspace.map()">Otvori mapu</a>
              }
            </div>
          </li>
        }
      </ul>
      @if (parcels.items().length) {
        <div class="notes" [class.centered]="!items().length">
          <noro-season-notice />
          @if (items().length) { <noro-satellite-source [days]="days()" /> }
        </div>
      }
    }
  `,
  styles: `
    h1 { margin: 0; font: var(--noro-panel-title); }
    :host { display: block; container-type: inline-size; }
    noro-select { margin-inline-start: var(--noro-gap-inline); }
    ul {
      display: grid;
      grid-template-columns: auto auto 1fr auto auto auto;
      column-gap: var(--noro-gap-control);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li, a.noro-list-item {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      column-gap: inherit;
    }
    li { border-block-end: 1px solid var(--noro-hairline); padding-inline: var(--noro-gap-inline); }
    li a.noro-list-item { border-radius: 0; }
    li, a, button { scroll-margin-block-start: calc(var(--noro-header-height) + var(--noro-gap-inline)); }
    li { align-items: center; }
    li.open { background: var(--noro-row-selected); }
    .title, .meta { overflow-wrap: anywhere; }
    button { color: var(--noro-metadata); }
    button[aria-expanded="true"] noro-icon { transform: rotate(90deg); }
    noro-alert-preview { grid-column: 1 / -1; }
    button noro-icon, noro-alert-preview { transition: none; }
    /* Kretanje strelicama ostaje trenutno; prelaz je samo za klik. */
    @media (prefers-reduced-motion: no-preference) {
      li:not(:has(:focus-visible)) {
        button noro-icon { transition: transform var(--noro-motion-popup); }
        noro-alert-preview {
          transition: opacity var(--noro-motion-popup);
          @starting-style { opacity: 0; }
        }
      }
    }
    a.noro-list-item {
      grid-column: 1 / -2;
      text-decoration: none;
      padding-block: var(--noro-gap-inline);
      row-gap: var(--noro-gap-tight);
    }
    .status { display: flex; color: var(--noro-warning); }
    .quiet { color: var(--noro-metadata); }
    .dismissed .title { color: var(--noro-text-muted); }
    .meta, .area, .day { color: var(--noro-metadata); font: var(--noro-caption); }
    .area, .day { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .day { padding-inline-start: var(--noro-gap-control); }
    li.empty { display: block; border: 0; }
    .notes {
      display: grid;
      gap: var(--noro-gap-inline);
      padding: var(--noro-gap-stack);
      &.centered { padding-block-start: 0; text-align: center; }
    }
    @container (max-width: 40rem) {
      ul { grid-template-columns: auto minmax(0, 1fr) auto auto; column-gap: var(--noro-gap-tight); }
      .meta { grid-area: 2 / 2; }
      .area { grid-area: 2 / 3; }
      .day { padding: 0; }
    }
  `,
})
export class Alerts {
  private readonly router = inject(Router);
  private readonly store = inject(ParcelsStore);
  protected readonly parcels = this.store.parcels;
  protected readonly alerts = this.store.alerts;
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly filter = computed(() => this.params()?.get('parcel') || null);
  protected readonly options = computed(() => {
    const names = new Map(this.store.all().map(parcel => [parcel.id, parcel.name]));
    for (const { parcel } of this.alerts.items()) {
      if (!names.has(parcel.id)) names.set(parcel.id, parcel.name);
    }
    const id = this.filter();
    if (id && !names.has(id)) {
      names.set(id, 'Izabrana parcela');
    }
    return [
      { value: 'all', label: 'Sve parcele' },
      ...Array.from(names, ([value, label]) => ({ value, label })),
    ];
  });
  /**
   * Nepotvrđena moguća promena ostaje samo u istoriji parcele (lista filtrirana po parceli), da glavna
   * lista ne raste od lažnih kandidata.
   */
  protected readonly items = computed(() => {
    const parcel = this.filter();
    return this.alerts.items().filter(a => parcel ? a.parcel.id === parcel : a.status !== 'dismissed');
  });

  protected readonly days = computed(() => this.items().map(item => item.date));

  protected readonly workspace = inject(Workspace);
  protected readonly preview = this.workspace.preview;
  private readonly rows = viewChildren<ElementRef<HTMLAnchorElement>>('row');

  private readonly entries = viewChildren<ElementRef<HTMLLIElement>>('entry');
  private readonly injector = inject(Injector);

  constructor() {
    const restore = afterRenderEffect(() => {
      if (!this.parcels.ready() || !this.alerts.ready()) return;
      restore.destroy();
      const index = this.items().findIndex(item => item.id === this.workspace.lastAlert());
      if (index >= 0) this.reveal(index);
    });
    // Ruter može da vrati stranicu na vrh posle prvog iscrtavanja.
    const scroll = toSignal(this.router.events.pipe(filter(event => event instanceof Scroll), take(1)));
    afterRenderEffect(() => {
      if (!scroll()) return;
      const index = this.rows().findIndex(row => row.nativeElement === document.activeElement);
      if (index >= 0) this.reveal(index, false);
    });
  }

  protected navigate(event: KeyboardEvent, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Strelice u pregledu pripadaju njegovim kontrolama (izbor odgovora); Escape i dalje zatvara pregled.
    if (event.key !== 'Escape' && (event.target as Element).closest('noro-alert-preview')) return;
    const last = this.items().length - 1;
    const open = this.preview() === this.items()[index].id;
    let target = index;
    switch (event.key) {
      case 'ArrowUp': target = Math.max(0, index - 1); break;
      case 'ArrowDown': target = Math.min(last, index + 1); break;
      case 'Home': target = 0; break;
      case 'End': target = last; break;
      case 'ArrowRight': this.expand(index, true); break;
      case 'ArrowLeft':
      case 'Escape':
        if (!open) return;
        this.expand(index, false);
        this.rows()[index].nativeElement.focus();
        break;
      default: return;
    }
    event.preventDefault();
    if (target === index) return;
    if (open) {
      this.expand(target, true);
      this.rows()[target].nativeElement.focus({ preventScroll: true });
    } else this.reveal(target);
  }

  protected expand(index: number, open: boolean) {
    const id = this.items()[index].id;
    this.preview.set(open ? id : null);
    this.workspace.lastAlert.set(id);
    if (open) {
      afterNextRender(() => {
        if (this.preview() === id) this.reveal(this.items().findIndex(item => item.id === id), false);
      }, { injector: this.injector });
    }
  }

  private reveal(index: number, focus = true) {
    if (focus) this.rows()[index]?.nativeElement.focus({ preventScroll: true });
    this.entries()[index]?.nativeElement.scrollIntoView?.({ block: 'nearest' });
  }

  protected filterBy(value: string) {
    void this.router.navigate(['/alerts'], { queryParams: { parcel: value === 'all' ? null : value } });
  }
}
