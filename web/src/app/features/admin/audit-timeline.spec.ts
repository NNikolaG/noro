import type { Schema } from './admin-api';
import { steps, timeline } from './audit-timeline';

const actor = { id: 'a' } as Schema['User'];
const entry = (id: string, action: string, created_at: string): Schema['AdminAuditEntry'] =>
  ({ id, action, created_at, actor, target_id: 't', before: null, after: null });

describe('Dnevnik po danima', () => {
  it('merges reads of one visit but keeps every access change', () => {
    const days = timeline([
      entry('5', 'access_update', '2026-12-22T12:04:00'),
      entry('4', 'access_update', '2026-12-22T12:03:00'),
      entry('3', 'user', '2026-12-22T12:02:00'),
      entry('2', 'users', '2026-12-22T12:01:00'),
      entry('0', 'users', '2026-12-22T09:00:00'),
      entry('1', 'user', '2026-12-21T12:00:00'),
    ]);
    expect(days.map(day => day.visits.map(visit => visit.map(item => item.id)))).toEqual([
      [['5'], ['4'], ['3', '2'], ['0']],
      [['1']],
    ]);
  });

  it('counts repeated reads but never merges reads of different accounts', () => {
    const at = '2026-12-22T12:00:00';
    const visit = [entry('4', 'users', at), entry('3', 'users', at), entry('2', 'user', at), { ...entry('1', 'user', at), target_id: 'other' }];
    expect(steps(visit).map(step => [step.entry.id, step.times])).toEqual([['4', 2], ['2', 1], ['1', 1]]);
  });
});
