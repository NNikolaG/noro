import { computed, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ApiError, hasProblem } from '../http/problem';
import { Notices } from '../notices';
import { clearDraft } from '../parcels/parcel-draft';
import { AuthApi, type Credentials, type Registration, type User } from './auth-api';

export type RefreshResult = 'refreshed' | 'ended';

/** Gde aplikacija počinje posle prijave. */
export const homeUrl = '/parcels';
/** Nov nalog nema parcela, pa počinje od mape, a ne od praznog spiska. */
export const newParcelUrl = '/parcels/new';

function isWorkspaceUrl(url: string): boolean {
  if (/^\/admin(?:\/(?:audit-log|(?:users|subscriptions)(?:\/[\da-fA-F-]+)?))?(?:[?#]|$)/.test(url)) return true;
  return /^\/(?:parcels(?:\/(?:import|new))?|alerts|account(?:\/(?:appearance|plan))?)(?:[?#]|$)/.test(url);
}

/**
 * Povratna adresa iz `?next=` sme da vodi samo unutar aplikacije, da link za prijavu ne bi
 * mogao da pošalje korisnika na tuđi sajt (otvoreno preusmeravanje).
 */
export function safeNext(next: string | null | undefined): string {
  const url = next?.replace(/^\/app(?=\/)/, '');
  return url && isWorkspaceUrl(url) ? url : homeUrl;
}

/**
 * Ko je prijavljen. Tokene JavaScript ne vidi (HttpOnly kolačići, odluka 0009), pa je jedini
 * izvor istine odgovor API-ja: GET /me pri prvom ulasku, zatim odgovori prijave i osvežavanja.
 */
@Service()
export class Auth {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly notices = inject(Notices);
  private loading: Promise<User | null> | null = null;
  private refreshing: Promise<RefreshResult> | null = null;
  /** Odjava je u toku, pa istekla sesija nije vest za korisnika. */
  private leaving = false;

  readonly user = signal<User | null>(null);
  /** `unknown` dok prvi GET /me ne odgovori. */
  readonly status = signal<'unknown' | 'signed-in' | 'signed-out'>('unknown');
  readonly signedIn = computed(() => this.status() === 'signed-in');

  /** Prijavljeni korisnik; API se pita samo jednom po učitavanju aplikacije. */
  current(): Promise<User | null> {
    if (this.status() !== 'unknown') return Promise.resolve(this.user());
    return this.loading ??= firstValueFrom(this.api.me()).then(
      user => this.accept(user),
      () => {
        // 401 je već prošao kroz osvežavanje u apiInterceptor-u, a istekla sesija je tamo
        // završena (status `signed-out`). Za grešku mreže ili servera status ostaje `unknown`,
        // pa sledeća navigacija pita ponovo.
        this.loading = null;
        return null;
      },
    );
  }

  async login(credentials: Credentials): Promise<User> {
    return this.accept((await firstValueFrom(this.api.login(credentials))).user);
  }

  async register(registration: Registration): Promise<User> {
    return this.accept((await firstValueFrom(this.api.register(registration))).user);
  }

  async logout(): Promise<void> {
    this.leaving = true;
    try {
      await firstValueFrom(this.api.logout());
    } catch (error) {
      // 401 je već prošao kroz osvežavanje u apiInterceptor-u. Sesija je gotova samo ako je i ono
      // odbijeno; inače token za osvežavanje još važi, pa korisnik nije odjavljen.
      if (this.status() !== 'signed-out') {
        if (hasProblem(error, 'unauthenticated')) this.notices.error('Odjava nije uspela. Pokušaj ponovo.');
        throw error;
      }
    } finally {
      this.leaving = false;
    }
    clearDraft();
    this.clear();
    await this.router.navigateByUrl('/login');
  }

  /** Nalog je obrisan i svi uređaji odjavljeni: nazad na prijavu. */
  async deleteAccount(password: string): Promise<void> {
    await firstValueFrom(this.api.deleteAccount(password));
    clearDraft();
    this.clear();
    this.notices.success('Nalog je obrisan. Potvrda stiže na email.');
    await this.router.navigateByUrl('/login');
  }

  /**
   * Novi par tokena. Kad više zahteva istovremeno dobije 401, svi čekaju isto osvežavanje,
   * jer token za osvežavanje važi samo jednom.
   */
  refresh(): Promise<RefreshResult> {
    return this.refreshing ??= firstValueFrom(this.api.refresh())
      .then(
        session => {
          this.accept(session.user);
          return 'refreshed' as const;
        },
        error => {
          // Drugi tab je upravo osvežio sesiju; pregledač već ima nove kolačiće.
          if (hasProblem(error, 'refresh-conflict')) return 'refreshed' as const;
          if (error instanceof ApiError && error.problem.status === 401) {
            this.end();
            return 'ended' as const;
          }
          throw error;
        },
      )
      .finally(() => (this.refreshing = null));
  }

  /** Ponovo pita API ko je prijavljen (npr. posle potvrde nove adrese). */
  async reload(): Promise<User | null> {
    if (!this.signedIn()) return this.current();
    return this.accept(await firstValueFrom(this.api.me()));
  }

  /** Posle potvrde emaila ili izmene profila. */
  update(user: User) {
    if (this.signedIn()) this.user.set(user);
  }

  private accept(user: User): User {
    this.user.set(user);
    this.status.set('signed-in');
    return user;
  }

  private clear() {
    this.user.set(null);
    this.status.set('signed-out');
    this.loading = null;
  }

  /** Sesija je istekla ili je opozvana: sa ekrana aplikacije nazad na prijavu, uz povratak. */
  private end() {
    const wasSignedIn = this.signedIn();
    this.clear();
    const url = this.router.url;
    if (!wasSignedIn || this.leaving) return;
    this.notices.error('Sesija je istekla. Prijavi se ponovo.');
    if (isWorkspaceUrl(url)) void this.router.navigate(['/login'], { queryParams: { next: url } });
  }
}
