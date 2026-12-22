import { computed, inject, linkedSignal, type Signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { injectAccess, type Permission } from '../../core/auth/admin-access';
import type { Page } from '../../core/http/page';
import { AdminApi, type Filters } from './admin-api';

export function routeId() {
  const params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  return computed(() => params().get('id') ?? '');
}

const readPermissions = {
  users: 'users.read',
  subscriptions: 'subscriptions.read',
  overview: 'overview.read',
  'audit-log': 'audit.read',
} as const satisfies Record<string, Permission>;

type Endpoint = keyof typeof readPermissions | `users/${string}` | `subscriptions/${string}`;

export function adminData<T>(path: () => Endpoint, filters: () => Filters = () => ({})) {
  const api = inject(AdminApi);
  const can = injectAccess();
  return rxResource({
    params: () => {
      const endpoint = path();
      const section = endpoint.split('/')[0] as keyof typeof readPermissions;
      return can(readPermissions[section]) ? { path: endpoint, filters: filters() } : undefined;
    },
    stream: ({ params }) => api.read<T>(params.path, params.filters),
  });
}

/** Svaka promena filtera vraća listu na početak. Čuvamo samo kursore prethodnih stranica. */
export function adminPage<T>(path: 'users' | 'subscriptions' | 'audit-log', filters: Signal<Filters>) {
  const cursors = linkedSignal({ source: filters, computation: (): string[] => [] });
  const result = adminData<Page<T>>(() => path, () => ({
    ...filters(), cursor: cursors().at(-1) ?? '',
  }));
  // Dok stiže nova strana ili filter ostaju prethodni redovi. Greška i oduzeta dozvola ih uklanjaju.
  const rows = linkedSignal<{ page?: Page<T>; loading: boolean }, readonly T[] | undefined>({
    source: () => ({ page: result.hasValue() ? result.value() : undefined, loading: result.isLoading() }),
    computation: ({ page, loading }, previous) => page?.data ?? (loading ? previous?.value : undefined),
  });
  return {
    result,
    rows: rows.asReadonly(),
    number: computed(() => cursors().length + 1),
    hasNext: computed(() => result.hasValue() && !!result.value().meta.next_cursor),
    next() {
      const cursor = result.hasValue() && result.value().meta.next_cursor;
      if (cursor) cursors.update(stack => [...stack, cursor]);
    },
    previous() { cursors.update(stack => stack.slice(0, -1)); },
  };
}
