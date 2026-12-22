import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { PlanStore } from '../../core/billing/plan-store';
import { SeasonNotice } from '../../core/billing/season-notice';
import { Workspace } from '../../core/shell/workspace';
import { HectaresPipe } from '../../ui/hectares';
import { formatDays } from '../../ui/plural';
import { Icon } from '../../ui/icon';
import { PlanPurchase } from './plan-purchase';

@Component({
  selector: 'noro-plan-settings',
  imports: [HectaresPipe, Icon, PlanPurchase, RouterLink, SeasonNotice],
  template: `
    @if (plan.current(); as item) {
      <header>
        <h2>{{ item.name }}</h2>
        @if (plan.expiry(); as end) { <p>{{ end.label }} <time [attr.datetime]="end.at">{{ end.date }}</time></p> }
      </header>
      <dl>
        <div>
          <dt>Praćene parcele</dt>
          <dd>{{ item.parcels }} <span>@if (item.parcelLimit === null) { · bez ograničenja } @else { od {{ item.parcelLimit }} }</span></dd>
          @if (item.parcelLimit !== null && item.parcelLimit > 0) {
            <dd class="track"><meter aria-label="Praćene parcele" [max]="item.parcelLimit" [value]="item.parcels"></meter></dd>
          }
        </div>
        <div>
          <dt>Površina</dt>
          <dd>{{ item.area | hectares }} <span>@if (item.areaLimit === null) { · bez ograničenja } @else { od {{ item.areaLimit | hectares }} }</span></dd>
          @if (item.areaLimit !== null && item.areaLimit > 0) {
            <dd class="track"><meter aria-label="Površina u hektarima" [max]="item.areaLimit" [value]="item.area"></meter></dd>
          }
        </div>
        <div>
          <dt>Satelitski snimci</dt>
          <dd>{{ item.radar ? 'Optika i radar' : 'Samo optika' }}</dd>
        </div>
        <div>
          <dt>Provera novih snimaka</dt>
          <dd>Na {{ formatDays(item.intervalDays) }}</dd>
        </div>
      </dl>
      <noro-season-notice />
      @if (item.radar && item.source === 'trial') {
        <p class="noro-caption">
          Radar je deo probnog perioda i prestaje kad proba istekne, ako do tada ne kupiš paket.
          Posle toga koristimo samo optičke snimke, pa od oktobra do aprila nema upozorenja o novim promenama.
        </p>
      }
      <p class="noro-caption">
        @if (item.areaLeft === 0 || item.parcelsLeft === 0) { Paket je popunjen. }
        Pauzirane parcele ne zauzimaju mesto u paketu.
      </p>
      @if (plan.managedIn(); as where) { <p class="noro-caption">{{ where }}</p> }
      <p class="activation" role="status">
        @switch (plan.activation()) {
          @case ('waiting') { Plaćanje je primljeno. Paket se aktivira… }
          @case ('active') { Paket {{ item.name }} je aktivan. }
          @case ('pending') {
            Plaćanje je primljeno, paket se aktivira. To može potrajati minut.
            <button type="button" class="link" (click)="plan.status.reload()">Proveri ponovo</button>
          }
        }
      </p>
      @if (plan.purchasable()) { <noro-plan-purchase /> }
      <a class="noro-button" data-variant="ghost" [routerLink]="workspace.map()">Pregledaj parcele <noro-icon name="next" /></a>
    } @else if (plan.status.error()) {
      <p role="alert">Podaci o paketu nisu učitani.</p>
      <button type="button" class="noro-button" (click)="plan.status.reload()">Pokušaj ponovo</button>
    } @else {
      <p class="noro-caption" role="status">Učitavanje paketa…</p>
    }
  `,
  styleUrl: './settings.scss',
  styles: `
    dl, dd, p { margin: 0; }
    dl { display: grid; gap: var(--noro-gap-control); font: var(--noro-label); }
    dl div { display: flex; flex-wrap: wrap; gap: var(--noro-gap-inline); }
    dd { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
    dd span { color: var(--noro-text-muted); }
    .track { flex-basis: 100%; }
    meter {
      display: block;
      inline-size: 100%;
      block-size: var(--noro-progress-height);
      appearance: none;
      border: 0;
      border-radius: var(--noro-pill-radius);
      background: var(--noro-progress-track);
      &::-webkit-meter-bar { border: 0; background: transparent; block-size: 100%; }
      &::-webkit-meter-optimum-value { background: var(--noro-progress-fill); }
      &::-moz-meter-bar { background: var(--noro-progress-fill); }
    }
    .noro-button { justify-self: start; }
    .activation:empty { display: none; }
    a { margin-inline-start: calc(-1 * var(--noro-control-padding)); text-decoration: none; gap: var(--noro-gap-inline); }
  `,
})
export class PlanSettings {
  protected readonly formatDays = formatDays;
  protected readonly plan = inject(PlanStore);
  protected readonly workspace = inject(Workspace);
}
