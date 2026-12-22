import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AlertList } from './alert-list';
import { Select } from '../../ui/select/select';
import { SeasonNotice } from '../../core/billing/season-notice';
import { SatelliteSource } from '../../ui/satellite-source';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { CollectionStatus } from '../../ui/collection-status';
import { Workspace } from '../../core/shell/workspace';
import { PageToolbarContent } from '../../core/shell/page-toolbar';

@Component({
  selector: 'noro-alerts',
  imports: [CollectionStatus, AlertList, Select, RouterLink, PageToolbarContent, SatelliteSource, SeasonNotice],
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
      <noro-alert-list [items]="items()" [showParcel]="!filter()">
        @if (!items().length) {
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
        }
      </noro-alert-list>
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
    .noro-empty button { color: var(--noro-metadata); }
    .notes {
      display: grid;
      gap: var(--noro-gap-inline);
      padding: var(--noro-gap-stack);
      &.centered { padding-block-start: 0; text-align: center; }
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

  protected filterBy(value: string) {
    void this.router.navigate(['/alerts'], { queryParams: { parcel: value === 'all' ? null : value } });
  }
}
