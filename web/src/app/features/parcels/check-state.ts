import type { Parcel, ParcelCheck } from '../../core/parcels/parcel';

/**
 * Šta sme da se kaže o pregledu parcele (odluka 0018):
 * - `paused`: nije pregledana (ova granica), a praćenje je pauzirano;
 * - `waiting`, `late`: prvi pregled još nije završen;
 * - `outdated`: poslednji pregled je za prethodnu granicu;
 * - `insufficient`: nema dovoljno snimaka za poređenje;
 * - `earlier`: ima promena od pre dodavanja parcele;
 * - `clear`: poređenje nije našlo promenu; `reviewed`: isto, ali parcela ima upozorenja.
 */
export type CheckState = 'paused' | 'waiting' | 'late' | 'outdated' | 'insufficient' | 'earlier' | 'clear' | 'reviewed';

const day = 24 * 60 * 60 * 1000;

/** Granica je menjana posle poslednjeg pregleda. */
function outdated(parcel: Parcel, check: ParcelCheck) {
  return check.checkedAt !== null && Date.parse(check.checkedAt) < Date.parse(parcel.geometryUpdatedAt);
}

/** Rezultat za ovu granicu još ne postoji, pa vredi pitati ponovo. */
export function unfinished(parcel: Parcel, check: ParcelCheck) {
  return parcel.pausedBy === null && (check.status === 'pending' || outdated(parcel, check));
}

export function checkState(parcel: Parcel, check: ParcelCheck, hasAlerts: boolean, now = Date.now()): CheckState {
  if (check.status === 'pending' || outdated(parcel, check)) {
    if (parcel.pausedBy !== null) return 'paused';
    if (check.status !== 'pending') return 'outdated';
    return now - Date.parse(parcel.geometryUpdatedAt) > day ? 'late' : 'waiting';
  }
  if (check.status !== 'completed') return 'insufficient';
  if (check.earlier.length) return 'earlier';
  return hasAlerts ? 'reviewed' : 'clear';
}

export const checkTitles: Readonly<Record<CheckState, string>> = {
  paused: 'Parcela još nije pregledana',
  waiting: 'Pregledamo tvoju parcelu',
  late: 'Prvi pregled još traje',
  outdated: 'Čeka se pregled nove granice',
  insufficient: 'Još nema dovoljno snimaka',
  earlier: 'Našli smo raniju promenu',
  clear: 'Nismo našli veću promenu',
  reviewed: 'Parcela je pregledana',
};
