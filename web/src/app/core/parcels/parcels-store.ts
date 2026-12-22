import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { type Observable, tap } from 'rxjs';

import type { Point } from '../../ui/parcel-map/map-data';
import type { AlertFeedback, AlertRecord, NewParcel, Parcel, ParcelAlert } from './parcel';
import { isUnanswered } from './alert-change';
import { ParcelsApi } from './parcels-api';

// Greška pri osvežavanju ne sme da ukloni poslednji uspešan odgovor, čak ni prazan.
function collection<T>(load: () => Observable<readonly T[]>) {
  const last = signal<readonly T[] | null>(null);
  const resource = rxResource({ stream: () => load().pipe(tap(items => last.set(items))) });
  return {
    last,
    items: computed(() => last() ?? []),
    ready: computed(() => last() !== null),
    loading: resource.isLoading,
    error: resource.error,
    reload: () => resource.reload(),
  };
}

/** Podaci žive samo dok je otvoren radni prostor prijavljenog korisnika. */
@Injectable()
export class ParcelsStore {
  private readonly api = inject(ParcelsApi);
  private readonly records = collection(() => this.api.alerts());
  readonly parcels = collection(() => this.api.list());
  // Izmena granice ili pauze menja potrošnju. Kod grupnog uvoza osvežavamo tek na kraju.
  readonly monitoringRevision = signal(0);
  readonly all = this.parcels.items;
  private readonly byId = computed(() => new Map(this.all().map(parcel => [parcel.id, parcel])));

  /** Upozorenja sa svojom parcelom, najnovija prvo. Upozorenje bez učitane parcele se ne prikazuje. */
  readonly alerts = {
    ...this.records,
    items: computed<readonly ParcelAlert[]>(() => this.records.items().flatMap(record => {
      const parcel = this.byId().get(record.parcelId);
      return parcel ? [{ ...record, parcel }] : [];
    })),
  };

  /** Potvrđena upozorenja bez odgovora, za karticu i broj u navigaciji; moguća promena ne pali bedž (odluka 0017). */
  readonly unanswered = computed(() => this.alerts.items().filter(isUnanswered));

  find(id: string | null | undefined): Parcel | undefined {
    return id ? this.byId().get(id) : undefined;
  }

  /** Pravi parcelu i dodaje je u spisak, koji ostaje poređan po imenu kao iz API-ja. */
  create(parcel: NewParcel): Observable<Parcel> {
    return this.api.create(parcel).pipe(tap(saved => this.parcels.last.update(items =>
      [...items ?? [], saved].sort((a, b) => a.name.localeCompare(b.name, 'sr-Latn')))));
  }

  /** Čuva granicu i menja parcelu onom koju vrati API (sa očišćenom granicom i novom površinom). */
  saveBoundary(id: string, boundary: readonly Point[]): Observable<Parcel> {
    return this.api.updateBoundary(id, boundary).pipe(tap(saved => this.replace(saved)));
  }

  /** Pauzira ili nastavlja praćenje i menja parcelu onom koju vrati API. */
  setMonitoring(id: string, active: boolean): Observable<Parcel> {
    return this.api.setMonitoring(id, active).pipe(tap(saved => this.replace(saved)));
  }

  /** Kačenje ne menja potrošnju, pa se paket ne čita ponovo. */
  setPinned(id: string, pinned: boolean): Observable<Parcel> {
    return this.api.setPinned(id, pinned).pipe(tap(saved => this.swap(saved)));
  }

  /** Čuva odgovor i menja upozorenje onim koje vrati API, pa se broj u navigaciji odmah smanji. */
  answer(id: string, feedback: AlertFeedback): Observable<AlertRecord> {
    return this.api.setFeedback(id, feedback).pipe(tap(saved =>
      this.records.last.update(items => items?.map(item => item.id === saved.id ? saved : item) ?? null)));
  }

  private replace(saved: Parcel) {
    this.monitoringRevision.update(value => value + 1);
    this.swap(saved);
  }

  private swap(saved: Parcel) {
    this.parcels.last.update(items => items?.map(item => item.id === saved.id ? saved : item) ?? null);
  }

  reload() {
    this.monitoringRevision.update(value => value + 1);
    this.parcels.reload();
    this.records.reload();
  }
}
