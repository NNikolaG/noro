import { Component, computed, inject, input } from '@angular/core';

import { formatDay } from '../../ui/day';
import { PlanStore } from '../billing/plan-store';

/**
 * Posle promene koju je video optički snimak optika parcelu neko vreme ne ocenjuje. Vlasnik to mora
 * da zna, jer izostanak upozorenja tada ne znači da je parcela mirna. Kad rok prođe, napomene nema.
 */
@Component({
  selector: 'noro-optical-pause',
  template: `
    @if (end(); as day) {
      <p>
        Parcela sada izgleda drugačije, pa optički snimci otprilike do {{ day }} nemaju sa čim da se uporede.
        @if (plan.current(); as item) {
          @if (item.radar) { Novu promenu do tada može da otkrije samo radar. }
          @else { Tvoj paket nema radar, pa novu promenu do tada ne možemo da otkrijemo. }
        } @else { Novu promenu do tada može da otkrije samo radar, ako ga tvoj paket ima. }
      </p>
    }
  `,
  styles: `
    :host { display: block; color: var(--noro-text-muted); font: var(--noro-caption); }
    :host:not(:has(p)) { display: none; }
    p { margin: 0; }
  `,
})
export class OpticalPause {
  protected readonly plan = inject(PlanStore);
  /** `opticalUntil` promena na jednoj parceli; važi najkasniji dan. */
  readonly until = input.required<readonly (string | null)[]>();
  protected readonly end = computed(() => {
    const today = new Date().toISOString().slice(0, 10);
    const last = this.until().filter(day => day !== null).sort().at(-1);
    return last && last > today ? formatDay(last, 'until') : null;
  });
}
