import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { Auth } from '../../core/auth/auth';
import { type Billing, type Offer, WebCheckout } from '../../core/billing/web-checkout';

const period: Record<Billing, string> = { year: 'godišnje', month: 'mesečno' };

/** Izbor paketa i plaćanja; samo prozor za plaćanje je Paddle-ov, paket stiže iz `GET /me/plan`. */
@Component({
  selector: 'noro-plan-purchase',
  imports: [RouterLink],
  template: `
    <h3>Pretplata</h3>
    <p class="noro-caption">Plaćeni paketi uz optiku koriste i radar tokom cele godine, a nove snimke proveravamo na 3 dana.</p>
    <fieldset class="noro-radio-group">
      <legend>Plaćanje</legend>
      <div class="noro-segments">
        <label><input type="radio" name="billing" value="year" [checked]="billing() === 'year'" (change)="billing.set('year')">Godišnje</label>
        <label><input type="radio" name="billing" value="month" [checked]="billing() === 'month'" (change)="billing.set('month')">Mesečno</label>
      </div>
    </fieldset>
    @if (offers.hasValue()) {
      <ul>
        @for (offer of shown(); track offer.priceId) {
          <li>
            <span class="name">{{ offer.name }}</span>
            <span class="price">{{ offer.total }} {{ period[offer.billing] }}</span>
            <button type="button" class="noro-button" data-variant="primary" [disabled]="opening()" (click)="buy(offer)">
              Izaberi {{ offer.name }}
            </button>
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
  styles: `
    :host { display: grid; gap: var(--noro-gap-stack); }
    h3, p { margin: 0; }
    h3 { font: var(--noro-panel-title); }
    ul { display: grid; gap: var(--noro-gap-stack); margin: 0; padding: 0; list-style: none; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--noro-gap-inline); font: var(--noro-label); }
    a { color: var(--noro-action); }
    .price { color: var(--noro-text-muted); font-variant-numeric: tabular-nums; }
    button { margin-inline-start: auto; }
  `,
})
export class PlanPurchase {
  private readonly checkout = inject(WebCheckout);
  private readonly auth = inject(Auth);
  protected readonly period = period;
  protected readonly billing = signal<Billing>('year');
  protected readonly offers = rxResource({ stream: () => this.checkout.offers() });
  protected readonly shown = computed(() => this.offers.hasValue() ? this.offers.value().filter(offer => offer.billing === this.billing()) : []);
  protected readonly opening = signal(false);
  protected readonly failed = signal(false);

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
