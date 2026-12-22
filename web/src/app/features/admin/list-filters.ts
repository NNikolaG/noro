import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { Icon } from '../../ui/icon';
import { Select } from '../../ui/select/select';
import { roles, sources, statuses } from './labels';

function options(all: string, labels: Record<string, string>) {
  return [{ value: '', label: all }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];
}

const initial = { q: '', sort: 'newest', source: '', status: '', role: '', suspended: '' };
/** Pauza u kucanju pre slanja: API svako čitanje liste upisuje u dnevnik. */
const typingPause = 400;

/** Izbor iz liste važi odmah, a tekst posle kratke pauze ili na Enter. */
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
  protected readonly statuses = options('Sva stanja', statuses);
  protected readonly roles = options('Sve uloge', roles);
  protected readonly states = [
    { value: '', label: 'Svi nalozi' },
    { value: 'false', label: 'Aktivni' },
    { value: 'true', label: 'Suspendovani' },
  ];
  protected readonly order = [
    { value: 'newest', label: 'Najnoviji prvo' },
    { value: 'oldest', label: 'Najstariji prvo' },
  ];
  protected readonly periods = [...this.order, { value: 'ends_at', label: 'Kraj perioda' }];

  protected readonly changed = computed(() => JSON.stringify(this.values()) !== JSON.stringify(initial));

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

  protected clear() {
    this.values.set(initial);
    this.search();
  }
}
