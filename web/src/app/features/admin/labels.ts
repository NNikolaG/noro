import type { Schema } from './admin-api';

type Subscription = Schema['AdminSubscription'];
type Access = Schema['AdminAccess'];

export const sources: Record<Subscription['source'], string> = {
  manual: 'Ručna dodela', trial: 'Probni period', paddle: 'Paddle',
  app_store: 'App Store', google_play: 'Google Play',
};
export const statuses: Record<Subscription['status'], string> = {
  active: 'Aktivna', canceled: 'Otkazana', grace_period: 'Odložena naplata',
  expired: 'Istekla', refunded: 'Novac vraćen',
};
/** Boja oznake samo tamo gde stanje znači dobro ili traži pažnju; ostala su neutralna. */
export const statusTones: Partial<Record<Subscription['status'], string>> = { active: 'success', grace_period: 'warning' };
export const roles: Record<Schema['User']['role'], string> = {
  user: 'Korisnik', superadmin: 'Superadministrator',
};

export function userState(user: Schema['User']) {
  if (user.suspended) return { label: 'Suspendovan', tone: 'danger' };
  return user.email_verified ? { label: 'Aktivan', tone: 'success' } : { label: 'Email nije potvrđen', tone: 'warning' };
}

const timestamp = new Intl.DateTimeFormat('sr-Latn', { dateStyle: 'medium', timeStyle: 'short' });
export function date(value: string | null) {
  return value ? timestamp.format(new Date(value)) : '—';
}

const calendarDay = new Intl.DateTimeFormat('sr-Latn', { dateStyle: 'medium' });
/** U spisku je dovoljan dan; tačno vreme je u detaljima. */
export function day(value: string) {
  return calendarDay.format(new Date(value));
}

const relative = new Intl.RelativeTimeFormat('sr-Latn', { numeric: 'auto' });
function past(value: number, unit: Intl.RelativeTimeFormatUnit) {
  const text = relative.format(value, unit);
  return text.charAt(0).toLocaleUpperCase('sr-Latn') + text.slice(1);
}
/** „Pre 5 minuta”, „Juče”; posle mesec dana datum govori više. Bez vremena ne znači nikad: stare sesije se brišu. */
export function ago(value: string | null, now = Date.now()) {
  if (!value) return 'Nema podataka';
  const minutes = Math.max(0, (now - Date.parse(value)) / 60_000);
  if (minutes < 1) return 'Upravo sada';
  if (minutes < 60) return past(-Math.floor(minutes), 'minute');
  if (minutes < 24 * 60) return past(-Math.floor(minutes / 60), 'hour');
  const days = Math.floor(minutes / 60 / 24);
  return days <= 30 ? past(-days, 'day') : day(value);
}

const whole = new Intl.NumberFormat('sr-Latn', { maximumFractionDigits: 0 });
export function count(value: number) {
  return whole.format(value);
}

export const permissionLabels: Record<Schema['AdminPermission'], string> = {
  'overview.read': 'Statistika naloga i pretplata',
  'users.read': 'Nalozi, paketi i korišćenje',
  'sessions.revoke': 'Odjava korisnika bez administrativnih dozvola',
  'subscriptions.read': 'Pretplate, obnove i istorija paketa',
  'audit.read': 'Dnevnik aktivnosti administratora',
};

/** Samo ono što se promenilo; ceo spisak dozvola pre i posle ne govori šta je urađeno. */
export function accessChanges(before: Access, after: Access) {
  const label = (key: Schema['AdminPermission']) => permissionLabels[key] ?? key;
  return [
    ...before.role !== after.role ? [`${roles[before.role]} → ${roles[after.role]}`] : [],
    ...before.suspended !== after.suspended ? [after.suspended ? 'Nalog suspendovan' : 'Nalog aktiviran'] : [],
    ...after.permissions.filter(key => !before.permissions.includes(key)).map(key => 'Dodato: ' + label(key)),
    ...before.permissions.filter(key => !after.permissions.includes(key)).map(key => 'Uklonjeno: ' + label(key)),
  ];
}
