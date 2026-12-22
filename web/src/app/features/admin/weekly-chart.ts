import { Component, computed, input } from '@angular/core';
import { DayPipe } from '../../ui/day';

export interface Week {
  readonly start: string;
  readonly value: number;
}

/** Stubac po nedelji sa brojem na vrhu. Tekuća nedelja je svetlija jer još traje. */
@Component({
  selector: 'noro-weekly-chart',
  imports: [DayPipe],
  template: `
    <ol [attr.aria-label]="label()">
      @for (week of weeks(); track week.start; let last = $last, odd = $odd) {
        <li [class.current]="last" [title]="'Nedelja od ' + (week.start | day:'until') + (last ? ', još traje' : '') + ': ' + week.value">
          <span class="track">
            <span [class.none]="!week.value">{{ week.value }}</span>
            <i aria-hidden="true" [style.--share]="week.value / top()"></i>
          </span>
          <time [attr.datetime]="week.start" [class.extra]="!odd">{{ week.start | day:'short' }}</time>
        </li>
      }
    </ol>
  `,
  styles: `
    ol { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      gap: var(--noro-gap-tight);
      padding-block: var(--noro-gap-inline);
      border-radius: var(--noro-control-radius);
      font: var(--noro-caption);
      font-variant-numeric: tabular-nums;
      @media (hover: hover) and (pointer: fine) { &:hover { background: var(--noro-hover); } }
    }
    .none, time { color: var(--noro-metadata); }
    time { white-space: nowrap; }
    .track {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: end;
      inline-size: 100%;
      block-size: 11rem;
      border-block-end: 1px solid var(--noro-divider);
      span { flex: none; }
    }
    i {
      flex: none;
      /* Visina broja se oduzima od svih stubaca, da odnosi ostanu tačni. */
      block-size: calc((100% - 1.25rem) * var(--share));
      inline-size: min(1.5rem, 60%);
      border-radius: .25rem .25rem 0 0;
      background: var(--noro-action);
    }
    .current i { opacity: .55; }
    @media (max-width: 52rem) { .extra { visibility: hidden; } .current time { justify-self: end; } }
    @media (forced-colors: active) { i { background: CanvasText; } }
  `,
})
export class WeeklyChart {
  readonly label = input.required<string>();
  readonly weeks = input.required<readonly Week[]>();
  protected readonly top = computed(() => Math.max(1, ...this.weeks().map(week => week.value)));
}
