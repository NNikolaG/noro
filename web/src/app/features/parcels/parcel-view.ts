import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { catchError, EMPTY, expand, of, switchMap, timer } from 'rxjs';

import { changeShare, isStale } from '../../core/parcels/alert-change';
import type { EarlierChange, ParcelAlert } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { formatHectares } from '../../ui/hectares';
import { checkState, checkTitles, unfinished } from './check-state';

/** Koliko često se pita za nezavršen pregled dok je ekran otvoren. */
const checkInterval = 60_000;

/**
 * Šta ekran parcela prikazuje: izabrana parcela i dan iz adrese, upozorenja do tog dana i pregled parcele.
 * Živi koliko i ekran; panele, fokus i prelazak na drugi ekran vodi `Parcels`.
 */
@Injectable()
export class ParcelView {
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly api = inject(ParcelsApi);
  private readonly store = inject(ParcelsStore);

  readonly selected = computed(() => this.store.find(this.params()?.get('id')) ?? this.store.all().at(0));

  /** Nepotvrđena moguća promena se ne vidi na mapi; ostaje u istoriji upozorenja parcele. */
  private readonly current = computed(() => this.store.alerts.items().filter(a => a.status !== 'dismissed'));
  /** Koraci vremenske trake su dani upozorenja, dok API ne počne da šalje dane snimaka. */
  readonly days = computed(() => [...new Set(this.current().map(a => a.date))].sort());
  readonly index = linkedSignal(() => {
    const days = this.days();
    const index = days.indexOf(this.params()?.get('day') ?? '');
    return index < 0 ? days.length - 1 : index;
  });
  readonly day = computed<string | undefined>(() => this.days()[this.index()]);
  private readonly visibleAlerts = computed(() => {
    const day = this.day();
    return day ? this.current().filter(a => a.date <= day) : [];
  });
  readonly visibleDays = computed(() => this.visibleAlerts().map(a => a.date));
  private readonly confirmedAlerts = computed(() => this.visibleAlerts().filter(a => a.status === 'confirmed'));
  readonly changeIds = computed(() => this.confirmedAlerts().map(a => a.parcel.id));
  readonly candidateIds = computed(() => this.visibleAlerts().filter(a => a.status === 'candidate').map(a => a.parcel.id));
  /**
   * Mapa prikazuje zonu najnovijeg potvrđenog upozorenja svake parcele. Moguća promena nema zonu
   * na mapi, da tiha oznaka ne izgleda kao uzbuna (odluka 0017).
   */
  readonly mapParcels = computed(() => {
    const zones = new Map<string, NonNullable<ParcelAlert['zone']> | undefined>();
    for (const alert of this.confirmedAlerts()) {
      if (!zones.has(alert.parcel.id)) zones.set(alert.parcel.id, isStale(alert) ? undefined : alert.zone ?? undefined);
    }
    return this.store.all().map(parcel => ({ ...parcel, change: zones.get(parcel.id) }));
  });

  /** Najnovije upozorenje izabrane parcele, i kad je to moguća promena koja čeka potvrdu. */
  readonly alert = computed(() => this.visibleAlerts().find(a => a.parcel.id === this.selected()?.id));
  /** Granica je menjana posle otkrivanja promene, pa se zona odnosi na prethodnu granicu. */
  readonly stale = computed(() => {
    const alert = this.alert();
    return !!alert && isStale(alert);
  });
  /** Opis zone na mapi, za isto upozorenje čija se zona crta. */
  readonly changeSummary = computed(() => {
    const alert = this.confirmedAlerts().find(a => a.parcel.id === this.selected()?.id);
    if (!alert || isStale(alert)) return undefined;
    if (alert.area === null) return 'Mesto promene nije izmereno';
    const share = changeShare(alert);
    return formatHectares(alert.area) + (share ? ' · ' + share : '');
  });
  /** Pregled izabrane parcele. Ponovo se čita kad se promeni granica ili pauza, i dok ne bude završen. */
  readonly check = rxResource({
    params: () => {
      const parcel = this.selected();
      return parcel && { id: parcel.id, version: parcel.geometryUpdatedAt, paused: parcel.pausedBy !== null };
    },
    stream: ({ params }) => this.api.check(params.id).pipe(
      expand(check => {
        const parcel = this.store.find(params.id);
        if (!parcel || !unfinished(parcel, check)) return EMPTY;
        return timer(checkInterval).pipe(switchMap(() => this.api.check(params.id)), catchError(() => of(check)));
      }),
    ),
  });
  /** null dok pregled nije učitan: tada se ne tvrdi ni da je parcela pregledana ni da nije. */
  readonly review = computed(() => {
    const parcel = this.selected();
    if (!parcel || !this.check.hasValue()) return null;
    const check = this.check.value();
    const state = checkState(parcel, check, this.current().some(alert => alert.parcel.id === parcel.id));
    return {
      check, state, title: checkTitles[state],
      /** Izostanak upozorenja nešto znači tek posle poređenja ove granice. */
      compared: state === 'earlier' || state === 'clear' || state === 'reviewed',
      open: state === 'earlier' ? check.earlier.some(change => change.feedback === null) : state !== 'clear' && state !== 'reviewed',
    };
  });
  /** Pauza optike važi danas za celu parcelu, pa ne zavisi od dana izabranog na mapi. */
  readonly opticalUntil = computed(() => {
    const id = this.selected()?.id;
    const earlier = this.check.hasValue() ? this.check.value().earlier : [];
    return [...this.store.alerts.items().filter(alert => alert.parcel.id === id), ...earlier].map(change => change.opticalUntil);
  });
  readonly parcelDays = computed(() => {
    const id = this.selected()?.id;
    return new Set(this.current().filter(a => a.parcel.id === id).map(a => a.date));
  });

  answered(change: EarlierChange) {
    this.check.update(check => check && {
      ...check, earlier: check.earlier.map(item => item.id === change.id ? change : item),
    });
  }
}
