import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { PlanApi, type PlanDetails } from '../../core/billing/plan-api';
import { type Billing, type Offer, WebCheckout } from '../../core/billing/web-checkout';
import { formatHectares } from '../../ui/hectares';
import { formatDays } from '../../ui/plural';

const period: Record<Billing, string> = { year: 'godišnje', month: 'mesečno' };

/** Izbor paketa i plaćanja; samo prozor za plaćanje je Paddle-ov, paket stiže iz `GET /me/plan`. */
@Component({
  selector: 'noro-plan-purchase',
  imports: [RouterLink],
  template: `
    <header>
    <h2 id="purchase-title">Pretplata</h2>
    <fieldset class="noro-radio-group">
      <legend class="visually-hidden">Plaćanje</legend>
      <div class="noro-segments" data-fit="content">
        <label><input type="radio" name="billing" value="year" [checked]="billing() === 'year'" (change)="billing.set('year')">Godišnje</label>
        <label><input type="radio" name="billing" value="month" [checked]="billing() === 'month'" (change)="billing.set('month')">Mesečno</label>
      </div>
    </fieldset>
    </header>
    @if (radar()) {
      <p class="noro-caption">Radar otkriva promene i od oktobra do aprila, kad optički snimci to ne mogu.</p>
    }
    @if (offers.hasValue()) {
      <ul class="noro-settings">
        @for (offer of shown(); track offer.priceId) {
          <li class="noro-setting">
            <div>
              {{ offer.plan.name }} <span class="price">{{ offer.total }} {{ period[offer.billing] }}</span>
              <p>{{ terms(offer.plan) }}</p>
            </div>
            <button type="button" class="noro-button" [attr.aria-label]="'Izaberi ' + offer.plan.name" [disabled]="opening()" (click)="buy(offer)">Izaberi</button>
          </li>
        }
      </ul>
      @if (failed()) { <p role="alert">Plaćanje nije otvoreno. Proveri vezu i pokušaj ponovo.</p> }
      <p class="noro-caption">Plaćanje obrađuje Paddle. Cena uključuje porez za tvoju zemlju.</p>
      <p class="noro-caption">
        Pre kupovine pročitaj <a routerLink="/terms" target="_blank">uslove korišćenja</a>
        i <a routerLink="/privacy" target="_blank">politiku privatnosti</a>.
      </p>
    } @else if (offers.error()) {
      <p role="alert">Cene nisu učitane.</p>
      <button type="button" class="noro-button" (click)="offers.reload()">Pokušaj ponovo</button>
    } @else {
      <p class="noro-caption" role="status">Učitavanje cena…</p>
    }
  `,
  styleUrl: './settings.scss',
  styles: `
    :host { display: grid; gap: var(--noro-gap-control); }
    p { margin: 0; }
    .noro-segments label { padding-inline: var(--noro-gap-control); white-space: nowrap; }
    a { color: var(--noro-action); }
    .price { margin-inline-start: var(--noro-gap-tight); color: var(--noro-text-muted); font-variant-numeric: tabular-nums; }
  `,
})
export class PlanPurchase {
  private readonly checkout = inject(WebCheckout);
  private readonly plans = inject(PlanApi);
  private readonly auth = inject(Auth);
  protected readonly period = period;
  protected readonly billing = signal<Billing>('year');
  /** Naziv i ograničenja daje API, a cenu Paddle. Cena bez paketa u API-ju se ne nudi, kao ni paket bez cene. */
  protected readonly offers = rxResource({
    stream: () => forkJoin([this.plans.all(), this.checkout.offers()]).pipe(map(([plans, offers]) => plans.flatMap(plan =>
      offers.filter(offer => offer.code === plan.code).map(offer => ({ ...offer, plan }))))),
  });
  protected readonly shown = computed(() => this.offers.hasValue() ? this.offers.value().filter(offer => offer.billing === this.billing()) : []);
  protected readonly radar = computed(() => this.shown().some(offer => offer.plan.radar));
  protected readonly opening = signal(false);
  protected readonly failed = signal(false);

  /** „Do 50 ha, neograničen broj parcela. Optika i radar, provera na 3 dana.” */
  protected terms({ areaLimit, parcelLimit, radar, intervalDays }: PlanDetails) {
    const area = areaLimit === null ? 'Neograničena površina' : `Do ${formatHectares(areaLimit)}`;
    const parcels = parcelLimit === null ? 'neograničen broj parcela' : `broj parcela do ${parcelLimit}`;
    return `${area}, ${parcels}. ${radar ? 'Optika i radar' : 'Samo optika'}, provera na ${formatDays(intervalDays)}.`;
  }

  protected async buy(offer: Offer): Promise<void> {
    const user = this.auth.user();
    if (!user) return;
    this.opening.set(true);
    this.failed.set(false);
    try {
      await this.checkout.open(offer.priceId, user);
    } catch {
      this.failed.set(true);
    } finally {
      this.opening.set(false);
    }
  }
}
