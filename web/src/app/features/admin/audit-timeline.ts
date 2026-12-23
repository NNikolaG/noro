import type { Schema } from './admin-api';

type Entry = Schema['AdminAuditEntry'];

const reads: ReadonlySet<string> = new Set(['overview', 'users', 'user', 'subscriptions', 'subscription', 'audit_log']);
/** Posle duže pauze je to nova poseta. */
const visitGap = 30 * 60_000;

const localDay = (value: string) => new Date(value).toDateString();

function sameVisit(previous: Entry, entry: Entry) {
  return reads.has(previous.action) && reads.has(entry.action) && previous.actor?.id === entry.actor?.id &&
    Math.abs(Date.parse(previous.created_at) - Date.parse(entry.created_at)) < visitGap;
}

/**
 * Dnevnik po danima. Uzastopna čitanja istog administratora su jedna grupa, jer svako otvaranje
 * ekrana pravi zapis. Izmene su uvek same, da se ne izgube među čitanjima.
 */
export function timeline(entries: readonly Entry[]) {
  const days: { day: string; visits: Entry[][] }[] = [];
  for (const entry of entries) {
    let group = days.at(-1);
    if (!group || localDay(group.day) !== localDay(entry.created_at)) {
      group = { day: entry.created_at, visits: [] };
      days.push(group);
    }
    const visit = group.visits.at(-1);
    if (visit && sameVisit(visit.at(-1)!, entry)) visit.push(entry);
    else group.visits.push([entry]);
  }
  return days;
}

/** Uzastopna ista čitanja istog zapisa su jedan korak sa brojem ponavljanja. */
export function steps(visit: readonly Entry[]) {
  const merged: { entry: Entry; times: number }[] = [];
  for (const entry of visit) {
    const last = merged.at(-1);
    if (last && last.entry.action === entry.action && last.entry.target_id === entry.target_id) last.times++;
    else merged.push({ entry, times: 1 });
  }
  return merged;
}
