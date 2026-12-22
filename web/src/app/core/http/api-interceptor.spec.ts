import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../auth/auth';
import type { User } from '../auth/auth-api';
import { Notices } from '../notices';
import { apiInterceptor } from './api-interceptor';
import { ApiError } from './problem';
import { problemInterceptor } from './problem-interceptor';

const user = {
  id: 'u', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z',
};
const session = { user, session: {} };
const unauthenticated = { type: '/problems/unauthenticated', title: 'Nisi prijavljen', status: 401 };

describe('apiInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([problemInterceptor, apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  /** Pusti mikrozadatke da lanac (catchError → refresh → ponavljanje) stigne do sledećeg zahteva. */
  const settle = () => new Promise(resolve => setTimeout(resolve));

  it('refreshes once for concurrent 401s and retries every request', async () => {
    const first = firstValueFrom(http.get('/api/v1/parcels'));
    const second = firstValueFrom(http.get('/api/v1/alerts'));

    for (const url of ['/api/v1/parcels', '/api/v1/alerts']) {
      const request = backend.expectOne(url);
      expect(request.request.headers.get('X-Noro-Client')).toBe('web');
      request.flush(unauthenticated, { status: 401, statusText: 'Unauthorized' });
    }
    await settle();
    backend.expectOne('/api/v1/auth/refresh').flush(session);
    await settle();
    backend.expectOne('/api/v1/parcels').flush({ data: 'parcels' });
    backend.expectOne('/api/v1/alerts').flush({ data: 'alerts' });

    expect(await first).toEqual({ data: 'parcels' });
    expect(await second).toEqual({ data: 'alerts' });
    expect(TestBed.inject(Auth).signedIn()).toBe(true);
  });

  it('retries without new tokens when another tab just refreshed (409)', async () => {
    const result = firstValueFrom(http.get('/api/v1/parcels'));
    backend.expectOne('/api/v1/parcels').flush(unauthenticated, { status: 401, statusText: 'Unauthorized' });
    await settle();
    backend.expectOne('/api/v1/auth/refresh').flush(
      { type: '/problems/refresh-conflict', title: 'Sesija je upravo osvežena', status: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    backend.expectOne('/api/v1/parcels').flush({ data: 'parcels' });
    expect(await result).toEqual({ data: 'parcels' });
  });

  it('ends the session when refresh is rejected and passes the 401 on as ApiError', async () => {
    const result = firstValueFrom(http.get('/api/v1/me'));
    backend.expectOne('/api/v1/me').flush(unauthenticated, { status: 401, statusText: 'Unauthorized' });
    await settle();
    backend.expectOne('/api/v1/auth/refresh').flush(
      { type: '/problems/invalid-refresh-token', title: 'Sesija je istekla', status: 401 },
      { status: 401, statusText: 'Unauthorized' },
    );

    const error = await result.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).is('unauthenticated')).toBe(true);
    expect(TestBed.inject(Auth).status()).toBe('signed-out');
  });

  describe('logout with an expired access token', () => {
    const expired = { status: 401, statusText: 'Unauthorized' };

    async function leave() {
      const auth = TestBed.inject(Auth);
      auth.user.set(user as User);
      auth.status.set('signed-in');
      const result = auth.logout().then(() => 'done', () => 'failed');
      backend.expectOne('/api/v1/auth/logout').flush(unauthenticated, expired);
      await settle();
      return { auth, result, refresh: backend.expectOne('/api/v1/auth/refresh') };
    }

    it('refreshes and revokes the session before signing out', async () => {
      const { auth, result, refresh } = await leave();
      refresh.flush(session);
      await settle();
      expect(auth.signedIn()).toBe(true);
      backend.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
      expect(await result).toBe('done');
      expect(auth.status()).toBe('signed-out');
    });

    it('signs out without an error when the session is already over', async () => {
      const { auth, result, refresh } = await leave();
      refresh.flush({ type: '/problems/invalid-refresh-token', title: 'Sesija je istekla', status: 401 }, expired);
      expect(await result).toBe('done');
      expect(auth.status()).toBe('signed-out');
      expect(TestBed.inject(Notices).current()).toBeNull();
    });

    it('stays signed in and says so when the refresh cannot reach the server', async () => {
      const { auth, result, refresh } = await leave();
      refresh.error(new ProgressEvent('error'));
      expect(await result).toBe('failed');
      expect(auth.signedIn()).toBe(true);
      expect(TestBed.inject(Notices).current()?.tone).toBe('error');
    });
  });

  it('asks again who is signed in after the API was unreachable on first load', async () => {
    const auth = TestBed.inject(Auth);
    const first = auth.current();
    backend.expectOne('/api/v1/me').flush(null, { status: 503, statusText: 'Service Unavailable' });
    expect(await first).toBeNull();

    const second = auth.current();
    backend.expectOne('/api/v1/me').flush(user);
    expect(await second).toEqual(user);
    expect(auth.signedIn()).toBe(true);
  });
});
