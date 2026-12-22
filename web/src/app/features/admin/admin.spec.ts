import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth, safeNext } from '../../core/auth/auth';
import type { User } from '../../core/auth/auth-api';
import { problemInterceptor } from '../../core/http/problem-interceptor';
import { adminRoutes } from './admin.routes';
import type { Schema } from './admin-api';

@Component({ template: '' })
class LandingPage {}

const operator: User = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5b', name: 'Petar', email: 'petar@example.com',
  email_verified: true, role: 'superadmin', permissions: [], suspended: false, created_at: '2026-12-12T09:30:00Z',
};
const item: Schema['AdminSubscription'] = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5c', user: operator, plan_code: 'cuvar',
  plan_name: 'Čuvar', source: 'paddle', status: 'active', renews: true, starts_at: operator.created_at,
  ends_at: '2027-01-12T09:30:00Z', created_at: operator.created_at, source_event_at: null, external_id: 'sub_12',
};

describe('Administracija', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const user = signal<User | null>(operator);

  beforeEach(async () => {
    user.set(operator);
    TestBed.configureTestingModule({ providers: [
      provideRouter([
        { ...routes.find(route => route.path === 'admin'), loadChildren: () => adminRoutes },
        { path: 'login', component: LandingPage },
        { path: 'parcels', component: LandingPage },
      ]),
      provideHttpClient(withInterceptors([problemInterceptor])), provideHttpClientTesting(),
      { provide: Auth, useValue: { user, current: async () => user() } },
    ] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('sends a guest to sign in and accepts only local return links', async () => {
    user.set(null);
    await harness.navigateByUrl('/admin/subscriptions');
    const router = TestBed.inject(Router);
    expect(router.url).toMatch(/^\/login\?/);
    expect(safeNext(router.parseUrl(router.url).queryParams['next'])).toBe('/admin/subscriptions');
    expect(safeNext('//example.org/admin')).toBe('/parcels');
  });

  it('blocks a suspended administrator even with an existing session', async () => {
    user.set({ ...operator, suspended: true });
    await harness.navigateByUrl('/admin');
    expect(TestBed.inject(Router).url).toBe('/parcels');
    http.expectNone(req => req.url.startsWith('/api/v1/admin/'));
  });

  it('keeps ordinary users out of detail routes without requesting admin data', async () => {
    user.set({ ...operator, role: 'user' });
    await harness.navigateByUrl('/admin/users/' + operator.id);
    expect(TestBed.inject(Router).url).toBe('/parcels');
    http.expectNone(req => req.url.startsWith('/api/v1/admin/'));
  });

  async function open(path: string) {
    await harness.navigateByUrl('/admin' + path);
    TestBed.tick();
    return http.expectOne({ method: 'GET', url: '/api/v1/admin' + (path || '/overview') });
  }

  it('removes the panel when privileges are lost', async () => {
    (await open('')).flush({
      users: 4, active_subscriptions: 3, renewals_30d: 1, upcoming: [item],
      parcels: { total: 2, area_ha: 3, active: 1, paused: 1 },
      weeks: [{ start: '2026-12-07', users: 1, parcels: 0, alerts: 0 }, { start: '2026-12-14', users: 3, parcels: 2, alerts: 1 }],
      plans: [{ code: 'cuvar', name: 'Čuvar', users: 4 }],
      feedback: { confirmed: 1, own_activity: 0, false_alarm: 0, unanswered: 0 },
      monitoring: {
        enabled: true, last_fetch_at: null, waiting: 0, processing_units: 0, processing_units_limit: 9000,
        failed_jobs: 0, failed_billing_events: 0,
      },
    } satisfies Schema['AdminOverview']);
    http.expectOne(req => req.url.endsWith('/admin/users')).flush({ data: [], meta: { next_cursor: null } });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).toContain(operator.email);
    user.set({ ...operator, role: 'user' });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).not.toContain(operator.email);
  });

  it('clears a revoked section while another section remains accessible', async () => {
    (await open('/subscriptions')).flush({ data: [item], meta: { next_cursor: null } });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).toContain(operator.email);
    user.set({ ...operator, role: 'user', permissions: ['overview.read'] });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('main')?.textContent).not.toContain(operator.email);
  });

  it('restarts pagination on search and hides previous data on 403', async () => {
    (await open('/subscriptions')).flush({ data: [item], meta: { next_cursor: 'abc' } });
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('main nav button:last-child')!.click();
    TestBed.tick();
    http.expectOne('/api/v1/admin/subscriptions?cursor=abc').flush({ data: [item], meta: { next_cursor: null } });
    await harness.fixture.whenStable();
    const input = root.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = 'Ana';
    input.dispatchEvent(new Event('input'));
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    TestBed.tick();
    http.expectOne(req => req.params.get('q') === 'Ana' && !req.params.has('cursor')).flush(
      { type: '/problems/forbidden', title: 'Zabranjeno', status: 403 }, { status: 403, statusText: 'Forbidden' });
    await harness.fixture.whenStable();
    expect(root.querySelector('main')?.textContent).not.toContain(operator.email);
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Nemaš dozvolu');
  });

  const target: User = { ...operator, id: item.id, role: 'user', email: 'ana@example.com' };
  const plan = { plan: { name: 'Čuvar' }, usage: { parcels: 1, area_ha: 1 }, limits: { parcels: 2, area_ha: 2 } };

  async function details(person = target) {
    (await open('/users/' + person.id)).flush({ user: person, plan });
    http.match(req => req.url.endsWith('/subscriptions')).forEach(req => req.flush({ data: [], meta: {} }));
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const dialog = root.querySelector('dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
    return root;
  }

  function click(root: Element, label: string) {
    const button = Array.from(root.querySelectorAll('button')).find(b => b.textContent?.trim() === label);
    expect(button, label).toBeTruthy();
    button!.click();
    TestBed.tick();
  }

  it('redirects a restricted reader to their first permitted section', async () => {
    user.set({ ...target, permissions: ['audit.read'] });
    await harness.navigateByUrl('/admin/users');
    TestBed.tick();
    expect(TestBed.inject(Router).url).toBe('/admin/audit-log');
    http.expectOne('/api/v1/admin/audit-log').flush({ data: [], meta: {} });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelectorAll('header nav a')).toHaveLength(1);
  });

  it('never requests subscription history or offers changes with only users.read', async () => {
    user.set({ ...operator, role: 'user', permissions: ['users.read'] });
    (await open('/users/' + target.id)).flush({ user: target, plan });
    await harness.fixture.whenStable();
    http.expectNone(req => req.url.endsWith('/subscriptions'));
    expect(harness.routeNativeElement?.querySelector('noro-user-access .line button')).toBeNull();
  });

  it('keeps administrators from changing their own access', async () => {
    const root = await details(operator);
    expect(root.querySelector('noro-user-access .line button')).toBeNull();
  });

  it('reviews permission changes before submitting the previous and new state', async () => {
    const root = await details();
    click(root, 'Uredi pristup');
    root.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    TestBed.tick();
    click(root, 'Pregledaj izmene');
    http.expectNone(req => req.method === 'PUT');
    click(root, 'Potvrdi');
    const req = http.expectOne({ method: 'PUT', url: '/api/v1/admin/users/' + target.id + '/access' });
    const expected = { role: 'user', suspended: false, permissions: [] };
    expect(req.request.body).toEqual({ ...expected, permissions: ['overview.read'], expected });
    req.flush({ user: { ...target, permissions: ['overview.read'] }, plan });
    await harness.fixture.whenStable();
  });

  it('requires a reload after a concurrent access change', async () => {
    const root = await details();
    click(root, 'Suspenduj nalog');
    click(root, 'Potvrdi');
    const req = http.expectOne(r => r.method === 'PUT');
    expect(req.request.body.suspended).toBe(true);
    req.flush({ title: 'Promena', type: '/problems/access-conflict', status: 409 }, { status: 409, statusText: 'Conflict' });
    await harness.fixture.whenStable();
    click(root, 'Učitaj ponovo');
    http.expectOne('/api/v1/admin/users/' + target.id).flush({ user: { ...target, suspended: true }, plan });
    await harness.fixture.whenStable();
    expect(root.textContent).toContain('Aktiviraj nalog');
  });

  it('allows delegated session revocation only against an ordinary user', async () => {
    user.set({ ...operator, role: 'user', permissions: ['users.read', 'sessions.revoke'] });
    const root = await details();
    click(root, 'Odjavi sa svih uređaja');
    click(root, 'Potvrdi');
    http.expectOne({ method: 'DELETE', url: '/api/v1/admin/users/' + target.id + '/sessions' }).flush(null);
    await harness.fixture.whenStable();
    const privileged = await details({ ...target, id: 'different', permissions: ['overview.read'] });
    expect(privileged.querySelector('noro-user-access .line button')).toBeNull();
  });
});
