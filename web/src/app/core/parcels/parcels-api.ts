import { HttpClient } from '@angular/common/http';
import type { MultiPolygon } from 'geojson';
import { inject, Service } from '@angular/core';
import { EMPTY, expand, map, type Observable, reduce } from 'rxjs';

import type { components } from '../api/schema';
import type { Page } from '../http/page';
import { apiBase } from '../http/problem';
import { notify, quietly, withoutForm } from '../http/problem-interceptor';
import type { Point } from '../../ui/parcel-map/map-data';
import { landTypes } from './parcel';
import type {
  AlertFeedback, AlertRecord, AlertStatus, EarlierChange, ImportedBoundary, NewParcel, Parcel, ParcelCheck, ParcelImport,
} from './parcel';
import { sketchShape } from './sketch';

type Schemas = components['schemas'];

const positions: Record<Schemas['Alert']['position'], string> = {
  north: 'Severni deo', north_east: 'Severoistočni deo', east: 'Istočni deo', south_east: 'Jugoistočni deo',
  south: 'Južni deo', south_west: 'Jugozapadni deo', west: 'Zapadni deo', north_west: 'Severozapadni deo',
  center: 'Sredina parcele',
};

// Nove vrste (npr. požar) mogu da stignu pre novog izdanja veba, pa nepoznata vrsta ima opšti naziv.
// „Moguća promena” je rezervisana za kandidata (odluka 0017), pa slaba pouzdanost traži proveru na terenu.
const kinds: Record<string, readonly [high: string, medium: string, low: string]> = {
  vegetation_loss: ['Gubitak vegetacije', 'Verovatan gubitak vegetacije', 'Gubitak vegetacije, proveri na terenu'],
  fire: ['Požar', 'Verovatan požar', 'Požar, proveri na terenu'],
};
const otherKind = ['Promena na parceli', 'Verovatna promena', 'Promena, proveri na terenu'] as const;
/** Kandidat i odbačen kandidat se uvek zovu isto; vrsta i pouzdanost se vide tek posle potvrde. */
const candidateTitle = 'Moguća promena';
const confidence = { high: 0, medium: 1, low: 2 } as const;

function multiPolygon(geometry: Schemas['MultiPolygon']): MultiPolygon {
  return { type: 'MultiPolygon', coordinates: geometry.coordinates };
}

function toParcel(parcel: Schemas['Parcel']): Parcel {
  const boundary = multiPolygon(parcel.geometry);
  return {
    id: parcel.id,
    name: parcel.name,
    type: landTypes[parcel.land_type] ?? 'Zemljište',
    landType: parcel.land_type,
    area: parcel.area_ha,
    place: parcel.place,
    center: [parcel.center.coordinates[0], parcel.center.coordinates[1]],
    outline: sketchShape(boundary),
    boundary,
    pausedBy: parcel.monitoring_status === 'paused' ? parcel.monitoring_paused_by ?? 'user' : null,
    limited: parcel.monitoring_limited,
    geometryUpdatedAt: parcel.geometry_updated_at,
    pinnedAt: parcel.pinned_at,
  };
}

/**
 * Samo izričit kandidat je tih. Odgovor bez statusa (API pre odluke 0017) ili sa nepoznatim
 * statusom je upozorenje kao ranije, da se prava promena nikad ne prikaže kao nepotvrđena.
 */
function statusOf(alert: Schemas['Alert']): AlertStatus {
  const status: string | undefined = alert.status;
  return status === 'candidate' || status === 'dismissed' ? status : 'confirmed';
}

/**
 * Detektor optiku ponovo ocenjuje 365 + 30 dana posle prvog sumnjivog snimka (odluka 0013). Taj dan
 * API ne šalje, pa se računa od snimka potvrde: rok može biti koji dan duži, ali nikad kraći.
 */
function opticalUntil(observedTo: string): string {
  const day = new Date(observedTo.slice(0, 10) + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + 395);
  return day.toISOString().slice(0, 10);
}

function toAlert(alert: Schemas['Alert']): AlertRecord {
  const titles = kinds[alert.kind] ?? otherKind;
  const status = statusOf(alert);
  // Bez izmerene zone geometrija je granica parcele, a površina njena površina: to nije promena.
  // Nepoznata vrednost se tretira isto, da veb nikad ne tvrdi više nego što API zna.
  const measured = alert.zone === 'detected';
  return {
    id: alert.id,
    parcelId: alert.parcel.id,
    title: status === 'confirmed' ? titles[confidence[alert.confidence] ?? 2] : candidateTitle,
    status,
    date: alert.observed_to.slice(0, 10),
    area: measured ? alert.area_ha : null,
    location: measured ? positions[alert.position] ?? 'Na parceli' : 'Cela parcela',
    zone: measured ? multiPolygon(alert.geometry) : null,
    feedback: alert.feedback,
    createdAt: alert.created_at,
    opticalUntil: status === 'confirmed' && alert.evidence.includes('optical') ? opticalUntil(alert.observed_to) : null,
  };
}

const day = (value: string | null) => value?.slice(0, 10) ?? null;

function toEarlier(alert: Schemas['Alert']): EarlierChange {
  const { id, area, location, feedback, opticalUntil } = toAlert(alert);
  return {
    id, kind: alert.kind, area, location, feedback, opticalUntil,
    from: alert.observed_from.slice(0, 10), to: alert.observed_to.slice(0, 10),
  };
}

function toCheck(check: Schemas['ParcelCheck']): ParcelCheck {
  return {
    status: check.status,
    checkedAt: check.checked_at,
    images: check.images_count,
    firstImage: day(check.first_image_at),
    lastImage: day(check.last_image_at),
    comparedFrom: day(check.compared_from),
    earlier: check.earlier_changes.map(toEarlier),
  };
}

function toImported(item: Schemas['ImportedParcel']): ImportedBoundary {
  return {
    name: item.name,
    geometry: item.geometry,
    outline: sketchShape(item.geometry),
    area: item.area_ha,
    problem: item.problem,
  };
}

/** Parcele i upozorenja korisnika. Jedino mesto koje zna oblik odgovora API-ja. */
@Service()
export class ParcelsApi {
  private readonly http = inject(HttpClient);

  list(): Observable<readonly Parcel[]> {
    return this.all<Schemas['Parcel']>(`${apiBase}/parcels`).pipe(map(items => items.map(toParcel)));
  }

  /** Sva upozorenja svih parcela, najnovija prvo. */
  alerts(): Observable<readonly AlertRecord[]> {
    return this.all<Schemas['Alert']>(`${apiBase}/alerts`).pipe(map(items => items.map(toAlert)));
  }

  /** Nova parcela; API računa površinu i vraća celu parcelu. */
  create(parcel: NewParcel): Observable<Parcel> {
    const body: Schemas['CreateParcelRequest'] = { name: parcel.name, land_type: parcel.landType, geometry: parcel.geometry };
    return this.http.post<Schemas['Parcel']>(`${apiBase}/parcels`, body).pipe(map(toParcel));
  }

  /** Prvi pregled parcele i ranije promene. Grešku prikazuje kartica pregleda, jer se pita i u pozadini. */
  check(id: string): Observable<ParcelCheck> {
    return this.http.get<Schemas['ParcelCheck']>(`${apiBase}/parcels/${encodeURIComponent(id)}/check`, { context: quietly() })
      .pipe(map(toCheck));
  }

  /** Granice iz KML, KMZ, GeoJSON ili zipovanog shapefile-a; ništa se ne čuva. */
  previewImport(file: File): Observable<ParcelImport> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<Schemas['ParcelImportPreview']>(`${apiBase}/parcels/import`, body).pipe(
      map(result => ({ boundaries: result.data.map(toImported), skipped: result.skipped_count })));
  }

  /** Nova granica; API je ispravlja i vraća celu parcelu sa novom površinom. */
  updateBoundary(id: string, boundary: readonly Point[]): Observable<Parcel> {
    const geometry: Schemas['Polygon'] = { type: 'Polygon', coordinates: [boundary.map(([x, y]) => [x, y])] };
    return this.http.patch<Schemas['Parcel']>(`${apiBase}/parcels/${encodeURIComponent(id)}`, { geometry }, { context: withoutForm() })
      .pipe(map(toParcel));
  }

  /** Pauzira ili nastavlja praćenje; nastavak koji ne staje u paket API odbija (plan-limit-exceeded). */
  setMonitoring(id: string, active: boolean): Observable<Parcel> {
    const body: Schemas['UpdateParcelRequest'] = { monitoring_status: active ? 'active' : 'paused' };
    return this.http.patch<Schemas['Parcel']>(`${apiBase}/parcels/${encodeURIComponent(id)}`, body, {
      context: notify(active ? 'Praćenje je nastavljeno.' : 'Praćenje je pauzirano.'),
    }).pipe(map(toParcel));
  }

  /** Kači parcelu na vrh spiska ili je skida; važi na svim uređajima naloga. */
  setPinned(id: string, pinned: boolean): Observable<Parcel> {
    const body: Schemas['UpdateParcelRequest'] = { pinned };
    return this.http.patch<Schemas['Parcel']>(`${apiBase}/parcels/${encodeURIComponent(id)}`, body, {
      context: notify(pinned ? 'Parcela je zakačena na vrh spiska.' : 'Parcela je otkačena.'),
    }).pipe(map(toParcel));
  }

  /** Odgovor na upozorenje; može da se promeni, važi poslednji. */
  setFeedback(id: string, feedback: AlertFeedback): Observable<AlertRecord> {
    return this.http.put<Schemas['Alert']>(`${apiBase}/alerts/${encodeURIComponent(id)}/feedback`, { feedback })
      .pipe(map(toAlert));
  }

  // Najveća stranica pokriva uobičajenog korisnika jednim pozivom; ostale stranice se nadovezuju.
  private all<T>(url: string): Observable<readonly T[]> {
    const page = (cursor: string | null) => this.http.get<Page<T>>(url, {
      params: cursor ? { limit: 200, cursor } : { limit: 200 },
    });
    return page(null).pipe(
      expand(result => result.meta.next_cursor ? page(result.meta.next_cursor) : EMPTY),
      reduce((items: readonly T[], result) => [...items, ...result.data], []),
    );
  }
}
