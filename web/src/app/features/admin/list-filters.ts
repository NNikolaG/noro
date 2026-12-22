import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { Icon } from '../../ui/icon';
import { Select } from '../../ui/select/select';
import { sources } from './labels';

function options(all: string, labels: Record<string, string>) {
  return [{ value: '', label: all }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];
}

type Values = typeof initial;

const initial = { q: '', sort: 'newest', source: '', status: '', role: '', suspended: '' };
const tabs: Record<'users' | 'subscriptions' | 'audit-log', readonly { label: string; values: Partial<Values> }[]> = {
  users: [
    { label: 'Svi', values: { role: '', suspended: '' } },
    { label: 'Superadministratori', values: { role: 'superadmin', suspended: '' } },
    { label: 'Suspendovani', values: { role: '', suspended: 'true' } },
  ],
  subscriptions: [
    { label: 'Sve', values: { status: '' } },
    { label: 'Aktivne', values: { status: 'active' } },
    { label: 'Odložena naplata', values: { status: 'grace_period' } },
    { label: 'Otkazane', values: { status: 'canceled' } },
    { label: 'Istekle', values: { status: 'expired' } },
    { label: 'Vraćen novac', values: { status: 'refunded' } },
  ],
  'audit-log': [],
};
/** Pauza u kucanju pre slanja: API svako čitanje liste upisuje u dnevnik. */
const typingPause = 400;

/** Kartica i izbor iz liste važe odmah, a tekst posle kratke pauze ili na Enter. */
@Component({
  selector: 'noro-list-filters',
  imports: [Icon, Select, FormField],
  templateUrl: './list-filters.html',
  styleUrl: './list-filters.scss',
})
export class ListFilters {
  readonly section = input.required<'users' | 'subscriptions' | 'audit-log'>();
  readonly apply = output<Record<string, string>>();
  private readonly values = signal(initial);
  private applied = JSON.stringify(initial);
  protected readonly fields = form(this.values, path => maxLength(path.q, 120));
  protected readonly sources = options('Svi izvori', sources);
  protected readonly tabs = computed(() => tabs[this.section()]);
  protected readonly order = [
    { value: 'newest', label: 'Najnoviji prvo' },
    { value: 'oldest', label: 'Najstariji prvo' },
  ];
  protected readonly periods = [...this.order, { value: 'ends_at', label: 'Kraj perioda' }];

  protected readonly narrowed = computed(() => !!(this.values().q || this.values().source));

  constructor() {
    let typed = '';
    effect(onCleanup => {
      const { q } = this.values();
      const typing = q !== typed;
      typed = q;
      if (!typing) return untracked(() => this.search());
      const timer = setTimeout(() => this.search(), typingPause);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected search() {
    if (this.fields().invalid()) return;
    const values = { ...this.values(), q: this.values().q.trim() };
    const next = JSON.stringify(values);
    if (next === this.applied) return;
    this.applied = next;
    this.apply.emit(values);
  }

  protected active(values: Partial<Values>) {
    return Object.entries(values).every(([key, value]) => this.values()[key as keyof Values] === value);
  }

  protected show(values: Partial<Values>) {
    this.values.update(current => ({ ...current, ...values }));
  }

  /** Kartica i redosled ostaju; briše se samo ono što je dodatno suzilo spisak. */
  protected clear() {
    this.values.update(current => ({ ...current, q: '', source: '' }));
    this.search();
  }
}
