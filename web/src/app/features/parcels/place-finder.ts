import { Component, computed, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { switchMap, timer } from 'rxjs';

import { inArea, parseCoordinates } from '../../core/parcels/coordinates';
import { type Place, PlacesApi } from '../../core/parcels/places-api';
import { Icon } from '../../ui/icon';
import { MAP_AREA } from '../../ui/parcel-map/map-area';
import type { MapView } from '../../ui/parcel-map/parcel-map';
import { Tooltip } from '../../ui/tooltip/tooltip';

const pause = 300;
const pointZoom = 16;

/** Nalazi mesto na mapi po naselju, koordinatama ili lokaciji uređaja. */
@Component({
  selector: 'noro-place-finder',
  imports: [Icon, Tooltip],
  template: `
    <form role="search" (submit)="$event.preventDefault(); first()">
      <div class="noro-field">
        <label for="place-query">Selo, potes ili koordinate</label>
        <input id="place-query" type="search" class="noro-input" autocomplete="off" spellcheck="false"
          placeholder="Dobrinja, Požega" aria-describedby="place-status" #field [value]="query()" (input)="query.set(field.value)">
      </div>
      <button type="button" class="noro-button" data-icon-only noroTooltip="Moja lokacija"
        [attr.aria-disabled]="locating()" (click)="locate()"><noro-icon name="center" /></button>
    </form>
    @if (point(); as center) {
      <button type="button" class="noro-list-item" (click)="found.emit({ center, zoom: pointZoom })">Prikaži koordinate na mapi</button>
    } @else if (results().length) {
      <ul>
        @for (place of results(); track $index) {
          <li><button type="button" class="noro-list-item" (click)="found.emit(place)">
            <span>{{ place.name }} <span class="noro-caption">{{ place.detail }}</span></span>
          </button></li>
        }
      </ul>
      <a class="noro-caption" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>
    }
    <p id="place-status" class="noro-caption" role="status">{{ message() }}</p>
  `,
  styles: `
    :host { display: grid; justify-items: start; gap: var(--noro-gap-inline); }
    form, ul { inline-size: 100%; }
    form { display: flex; align-items: end; gap: var(--noro-gap-inline); }
    .noro-field { flex: 1; min-inline-size: 0; }
    .noro-list-item { margin-inline: 0; }
    ul { margin: 0; padding: 0; list-style: none; max-block-size: 30dvh; overflow-y: auto; }
    p { margin: 0; }
    p:empty { display: none; }
  `,
})
export class PlaceFinder {
  private readonly api = inject(PlacesApi);
  private readonly area = inject(MAP_AREA);
  private readonly bounds = computed(() => this.area()?.bounds ?? null);
  readonly found = output<MapView>();
  protected readonly pointZoom = pointZoom;
  protected readonly query = signal('');
  protected readonly locating = signal(false);
  private readonly locationProblem = signal('');
  protected readonly point = computed(() => parseCoordinates(this.query(), this.bounds()));
  private readonly text = computed(() => {
    const text = this.query().trim();
    return this.point() || text.length < 2 || !/\p{L}/u.test(text) ? undefined : text;
  });
  private readonly places = rxResource({
    params: this.text,
    // Novi unos prekida prethodni zahtev, pa poziv kreće tek posle pauze u kucanju.
    stream: ({ params }) => timer(pause).pipe(switchMap(() => this.api.search(params))),
  });
  protected readonly results = computed<readonly Place[]>(() => this.places.hasValue() ? this.places.value() : []);
  protected readonly message = computed(() => {
    if (this.locationProblem()) return this.locationProblem();
    if (this.locating()) return 'Tražimo lokaciju…';
    if (this.point()) return '';
    if (this.places.error()) return 'Pretraga trenutno ne radi. Pomeri mapu ili upiši koordinate.';
    if (this.places.isLoading()) return 'Tražimo…';
    if (this.places.hasValue()) {
      return this.results().length ? `Pronađeno mesta: ${this.results().length}` : 'Nismo našli to mesto. Probaj susedno selo ili pomeri mapu.';
    }
    if (!/\d.*\d/.test(this.query())) return '';
    const places = this.area()?.places.join(', ');
    return `Upiši širinu i dužinu, npr. 43.8563, 19.8425.${places ? ` Pratimo: ${places}.` : ''}`;
  });

  /** Enter u polju otvara koordinate ili prvi rezultat. */
  protected first() {
    const center = this.point();
    const view = center ? { center, zoom: pointZoom } : this.results().at(0);
    if (view) this.found.emit(view);
  }

  protected locate() {
    if (this.locating()) return;
    this.locationProblem.set('');
    if (!('geolocation' in navigator)) {
      this.locationProblem.set('Ovaj pregledač ne daje lokaciju. Pronađi mesto pretragom.');
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.locating.set(false);
        const center: [number, number] = [coords.longitude, coords.latitude];
        if (inArea(center, this.bounds())) this.found.emit({ center, zoom: pointZoom });
        else this.locationProblem.set(`Tvoja lokacija je van oblasti koju pratimo (${this.area()?.places.join(', ')}). Pronađi mesto pretragom.`);
      },
      error => {
        this.locating.set(false);
        this.locationProblem.set(error.code === error.PERMISSION_DENIED
          ? 'Pregledač nema dozvolu za lokaciju. Pronađi mesto pretragom.'
          : 'Lokacija nije pronađena. Pronađi mesto pretragom.');
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }
}
