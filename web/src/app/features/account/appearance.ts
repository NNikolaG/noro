import { Component, inject } from '@angular/core';

import { Theme } from '../../core/theme';

@Component({
  selector: 'noro-appearance',
  template: `
    <section>
    <header><h2>Tema</h2></header>
    <fieldset class="noro-radio-group">
      <legend class="visually-hidden">Tema</legend>
      <div class="choices">
        @for (option of theme.options; track option.value) {
          <label>
            <span class="preview" aria-hidden="true" [attr.data-mode]="option.value">
              <i></i><i></i>
            </span>
            <span class="choice">
              <input type="radio" name="theme" [value]="option.value" [checked]="theme.value() === option.value"
                (change)="theme.change(option.value)">
              {{ option.label }}
            </span>
          </label>
        }
      </div>
    </fieldset>
    <p class="hint">Sistemska tema prati izgled uređaja. Izbor se čuva u ovom pregledaču.</p>
    </section>
  `,
  styleUrl: './settings.scss',
  styles: `
    p { margin: 0; }
    .choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--noro-gap-control); }
    label { cursor: pointer; font: var(--noro-label); }
    .choice { display: flex; align-items: center; gap: var(--noro-gap-tight); min-block-size: var(--noro-control-height); }
    input { margin: 0; accent-color: var(--noro-action); }
    .preview {
      display: grid;
      aspect-ratio: 1.65;
      overflow: hidden;
      border-radius: var(--noro-control-radius);
      border: 1px solid var(--noro-divider);
    }
    label:has(:checked) .preview { outline: var(--noro-focus-width) solid var(--noro-action); }
    i {
      grid-area: 1 / 1;
      color-scheme: light;
      background:
        linear-gradient(var(--noro-action) 0 0) 7% 15% / 16% 6%,
        linear-gradient(var(--noro-pressed) 0 0) 6% 34% / 20% 12%,
        linear-gradient(var(--noro-divider) 0 0) 6% 55% / 18% 5%,
        linear-gradient(var(--noro-divider) 0 0) 6% 71% / 12% 5%,
        linear-gradient(var(--noro-canvas) 0 0) left / 30% 100%,
        linear-gradient(var(--noro-text-muted) 0 0) 49% 16% / 26% 6%,
        linear-gradient(var(--noro-divider) 0 0) 87% 39% / 58% 5%,
        linear-gradient(var(--noro-divider) 0 0) 87% 55% / 58% 5%,
        linear-gradient(var(--noro-divider) 0 0) 57% 71% / 36% 5%,
        var(--noro-surface);
      background-repeat: no-repeat;
    }
    i + i { color-scheme: dark; }
    [data-mode=light] i + i { display: none; }
    [data-mode=system] i + i { clip-path: polygon(63% 0, 100% 0, 100% 100%, 37% 100%); }
    @media (max-width: 24rem) {
      .choices { grid-template-columns: 1fr; }
      label { display: flex; align-items: center; gap: var(--noro-gap-control); }
      .preview { inline-size: 32%; }
    }
  `,
})
export class Appearance {
  protected readonly theme = inject(Theme);
}
