import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, type Observable } from 'rxjs';

import type { Point } from '../../ui/parcel-map/map-data';
import type { components } from '../api/schema';
import { apiBase } from '../http/problem';
import { quietly } from '../http/problem-interceptor';

export interface Place {
  readonly name: string;
  /** Vrsta mesta i opština, da se razlikuju mesta istog imena. */
  readonly detail: string;
  readonly center: Point;
  /** Selo i zaselak se otvaraju dovoljno blizu da crtanje odmah može da počne; za grad je to preusko. */
  readonly zoom: number;
}

type Kind = components['schemas']['Place']['kind'];

const kinds: Readonly<Record<Kind, readonly [label: string, zoom: number]>> = {
  city: ['Grad', 11], town: ['Varoš', 12], suburb: ['Deo grada', 14.6], village: ['Selo', 14.6], hamlet: ['Zaselak', 15],
  locality: ['Potes', 14.6], peak: ['Vrh', 14.6],
};

@Service()
export class PlacesApi {
  private readonly http = inject(HttpClient);

  /** Naselja, potesi i vrhovi po početku imena; grešku prikazuje polje za pretragu. */
  search(query: string): Observable<readonly Place[]> {
    return this.http.get<{ data: readonly components['schemas']['Place'][] }>(`${apiBase}/places`, {
      params: { query }, context: quietly(),
    }).pipe(map(({ data }) => data.map(place => {
      const [label, zoom] = kinds[place.kind] ?? ['Naselje', 14.6];
      const [lon, lat] = place.center.coordinates;
      return {
        name: place.name, zoom, center: [lon, lat],
        detail: place.municipality ? `${label}, opština ${place.municipality}` : label,
      };
    })));
  }
}
