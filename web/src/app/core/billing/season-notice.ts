import { Component, inject } from '@angular/core';

import { PlanStore } from './plan-store';

/**
 * Bez radara od oktobra do aprila nema novih upozorenja, pa njihov izostanak ne znači da je parcela
 * mirna. Kad paket nije učitan, to se kaže uslovno umesto da se prećuti.
 */
@Component({
  selector: 'noro-season-notice',
  template: `
    @if (plan.current(); as item) {
      @if (!item.radar) {
        <p>Tvoj paket koristi samo optičke snimke. Od oktobra do aprila nema upozorenja o novim promenama, a seča iz tog perioda može da se primeti tek od maja.</p>
      }
    } @else if (plan.status.error()) {
      <p>Podaci o paketu nisu učitani. Ako tvoj paket nema radar, od oktobra do aprila nema upozorenja o novim promenama, a seča iz tog perioda može da se primeti tek od maja.</p>
    }
  `,
  styles: `
    :host { display: block; color: var(--noro-text-muted); font: var(--noro-caption); }
    :host:not(:has(p)) { display: none; }
    p { margin: 0; }
  `,
})
export class SeasonNotice {
  protected readonly plan = inject(PlanStore);
}
