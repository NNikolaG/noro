import type { Point } from '../../ui/parcel-map/map-data';
import { type LandType, landTypes } from './parcel';

/** Nova parcela koja još nije sačuvana na API-ju. */
export interface ParcelDraft {
  readonly points: readonly Point[];
  readonly name: string;
  readonly landType: LandType;
  /** Granica je završena i korisnik je na imenu i vrsti. */
  readonly closed: boolean;
}

/** Ključ je naveden u politici privatnosti (tačka 11). */
const storageKey = 'noro-parcel-draft';

function isPoint(value: unknown): value is Point {
  return Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
}

/**
 * Nacrt preživljava osvežavanje stranice i odlazak na link za potvrdu emaila. Vezan je za nalog,
 * da ga drugi korisnik istog pregledača ne vidi.
 */
export function readDraft(userId: string | undefined): ParcelDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Record<string, unknown> | null;
    if (!saved || !userId || saved['user'] !== userId) return null;
    const { points, name, landType, closed } = saved;
    if (!Array.isArray(points) || !points.length || !points.every(isPoint)) return null;
    return {
      points,
      name: typeof name === 'string' ? name : '',
      landType: typeof landType === 'string' && Object.hasOwn(landTypes, landType) ? landType as LandType : 'forest',
      closed: closed === true,
    };
  } catch {
    return null;
  }
}

export function saveDraft(userId: string, draft: ParcelDraft) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ user: userId, ...draft }));
  } catch {
    // Privatni režim ili puno skladište: nacrt važi do zatvaranja stranice.
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Skladište nije dostupno, pa nacrt nije ni sačuvan.
  }
}
