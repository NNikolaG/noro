import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';

import type { components } from '../../core/api/schema';
import { apiBase } from '../../core/http/problem';
import { quietly } from '../../core/http/problem-interceptor';

export type Schema = components['schemas'];
export type Filters = Readonly<Record<string, string>>;

/** Rute administracije. Greške prikazuje ekran na kome su nastale, pa zahtevi idu bez opšte poruke. */
@Service()
export class AdminApi {
  private readonly http = inject(HttpClient);

  /** Prazni filteri se ne šalju. */
  read<T>(path: string, filters: Filters = {}): Observable<T> {
    return this.http.get<T>(`${apiBase}/admin/${path}`, {
      params: Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')),
      context: quietly(),
    });
  }

  /** API odbija izmenu (409) ako se pristup promenio posle `expected`. */
  updateAccess(userId: string, update: Schema['AdminAccessUpdate']): Observable<Schema['AdminUser']> {
    return this.http.put<Schema['AdminUser']>(`${this.user(userId)}/access`, update, { context: quietly() });
  }

  revokeSessions(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.user(userId)}/sessions`, { context: quietly() });
  }

  private user(id: string) {
    return `${apiBase}/admin/users/${encodeURIComponent(id)}`;
  }
}
