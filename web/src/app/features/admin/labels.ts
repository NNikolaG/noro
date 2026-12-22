import type { Schema } from './admin-api';

type Subscription = Schema['AdminSubscription'];

export const sources: Record<Subscription['source'], string> = {
  manual: 'Ručna dodela', trial: 'Probni period', paddle: 'Paddle',
  app_store: 'App Store', google_play: 'Google Play',
};
export const statuses: Record<Subscription['status'], string> = {
  active: 'Aktivna', canceled: 'Otkazana', grace_period: 'Odložena naplata',
  expired: 'Istekla', refunded: 'Novac vraćen',
};
export const roles: Record<Schema['User']['role'], string> = {
  user: 'Korisnik', superadmin: 'Superadministrator',
};

const timestamp = new Intl.DateTimeFormat('sr-Latn', { dateStyle: 'medium', timeStyle: 'short' });
export function date(value: string | null) {
  return value ? timestamp.format(new Date(value)) : '—';
}

const calendarDay = new Intl.DateTimeFormat('sr-Latn', { dateStyle: 'medium' });
/** U spisku je dovoljan dan; tačno vreme je u detaljima. */
export function day(value: string) {
  return calendarDay.format(new Date(value));
}

export const permissionLabels: Record<Schema['AdminPermission'], string> = {
  'overview.read': 'Statistika naloga i pretplata',
  'users.read': 'Nalozi, paketi i korišćenje',
  'sessions.revoke': 'Odjava korisnika bez administrativnih dozvola',
  'subscriptions.read': 'Pretplate, obnove i istorija paketa',
  'audit.read': 'Dnevnik aktivnosti administratora',
};
