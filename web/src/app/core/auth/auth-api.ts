import { HttpClient, type HttpResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import type { components } from '../api/schema';
import { apiBase } from '../http/problem';
import { notify, quietly } from '../http/problem-interceptor';

// Oblici dolaze iz core/api/schema.ts, koji `npm run api:types` generiše iz contracts/openapi.yaml.
type Schemas = components['schemas'];

export type User = Readonly<Schemas['User']>;
export type Session = Readonly<Schemas['Session']>;
export type AccountExport = Readonly<Schemas['AccountExport']>;
/** Veb nikad ne dobija `tokens`: tokeni su u HttpOnly kolačićima. */
export type AuthSession = Readonly<Pick<Schemas['AuthSession'], 'user' | 'session'>>;

export interface Page<T> {
  readonly data: readonly T[];
  readonly meta: Readonly<Schemas['PageMeta']>;
}

export interface PasswordChange {
  readonly current_password: string;
  readonly password: string;
  readonly sign_out_other_sessions: boolean;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface Registration extends Credentials {
  readonly name: string;
}

const client = { type: 'web' } as const;

/**
 * Rute prijave i naloga. Zaglavlje X-Noro-Client i osvežavanje sesije dodaje apiInterceptor,
 * a greške i poruke uspeha prikazuje problemInterceptor.
 */
@Service()
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(credentials: Credentials): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${apiBase}/auth/login`, { ...credentials, client });
  }

  register(registration: Registration): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${apiBase}/auth/register`, { ...registration, client });
  }

  refresh(): Observable<AuthSession> {
    // Ishod vidi Auth: istekla sesija za nekog ko nije ni bio prijavljen nije greška.
    return this.http.post<AuthSession>(`${apiBase}/auth/refresh`, { client }, { context: quietly() });
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/logout`, null);
  }

  me(): Observable<User> {
    return this.http.get<User>(`${apiBase}/me`);
  }

  requestPasswordReset(email: string): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/password/forgot`, { email }, {
      context: notify('Ako nalog postoji, poslali smo link za novu lozinku. Link važi 30 minuta.'),
    });
  }

  resetPassword(token: string, password: string): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/password/reset`, { token, password }, {
      context: notify('Lozinka je promenjena. Prijavi se novom lozinkom.'),
    });
  }

  verifyEmail(token: string): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/email/verify`, { token });
  }

  updateName(name: string): Observable<User> {
    return this.http.patch<User>(`${apiBase}/me`, { name }, { context: notify('Ime je sačuvano.') });
  }

  changePassword(change: PasswordChange): Observable<void> {
    return this.http.put<void>(`${apiBase}/me/password`, change, { context: notify('Lozinka je promenjena.') });
  }

  sessions(cursor: string | null = null): Observable<Page<Session>> {
    const params: Record<string, string> = cursor ? { cursor, limit: '100' } : { limit: '100' };
    return this.http.get<Page<Session>>(`${apiBase}/me/sessions`, { params });
  }

  revokeSession(id: string): Observable<void> {
    return this.http.delete<void>(`${apiBase}/me/sessions/${encodeURIComponent(id)}`, {
      context: notify('Uređaj je odjavljen.'),
    });
  }

  revokeOtherSessions(): Observable<void> {
    return this.http.delete<void>(`${apiBase}/me/sessions`, { context: notify('Ostali uređaji su odjavljeni.') });
  }

  /** Adresa se menja tek kad korisnik otvori link poslat na novu adresu. */
  changeEmail(email: string, password: string): Observable<void> {
    return this.http.put<void>(`${apiBase}/me/email`, { email, password });
  }

  /**
   * Svi podaci naloga; ime fajla je u zaglavlju Content-Disposition. Odgovor se čita kao JSON,
   * ne kao blob, da greška (npr. 429) stigne kao problem sa porukom.
   */
  exportData(): Observable<HttpResponse<AccountExport>> {
    return this.http.get<AccountExport>(`${apiBase}/me/export`, { observe: 'response' });
  }

  /** Brisanje naloga sa svim parcelama; API briše i kolačiće sesije. */
  deleteAccount(password: string): Observable<void> {
    return this.http.delete<void>(`${apiBase}/me`, { body: { password } });
  }

  resendEmailVerification(): Observable<void> {
    return this.http.post<void>(`${apiBase}/me/email/verification`, null, {
      context: notify('Poslali smo novi link za potvrdu. Link važi 48 sati.'),
    });
  }
}
