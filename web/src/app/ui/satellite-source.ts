import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Obavezan navod uz prikaz satelitskih rezultata (licenca za Copernicus Sentinel podatke). Godina je
 * godina snimka, a za više snimaka raspon. Link vodi na objašnjenje u uslovima, tačka 9.
 */
@Component({
  selector: 'noro-satellite-source',
  imports: [RouterLink],
  template: `Sadrži izmenjene Copernicus Sentinel podatke {{ years() }}.
    <a routerLink="/terms" fragment="tacka-9" target="_blank">O podacima</a>`,
  styles: `
    :host { display: block; color: var(--noro-text-muted); font: var(--noro-caption); }
    a { color: inherit; text-decoration: underline; white-space: nowrap; }
  `,
})
export class SatelliteSource {
  /** Dani snimaka, YYYY-MM-DD, bilo kojim redom; bez njih stoji tekuća godina. */
  readonly days = input<readonly string[]>([]);
  protected readonly years = computed(() => {
    const years = this.days().map(day => day.slice(0, 4)).sort();
    const first = years.at(0) ?? String(new Date().getFullYear());
    const last = years.at(-1) ?? first;
    return first === last ? first : `${first}–${last}`;
  });
}
