import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi, type User } from '../../core/auth/auth-api';
import { PlanApi } from '../../core/billing/plan-api';
import { ApiError } from '../../core/http/problem';
import { Notices } from '../../core/notices';
import { saveDraft } from '../../core/parcels/parcel-draft';
import { VerifyEmail } from './verify-email';

@Component({ template: '' })
class Stub {}

const old: User = { id: '1', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z' };

function setup(verifyEmail: AuthApi['verifyEmail'], me: () => ReturnType<AuthApi['me']>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'verify-email', component: VerifyEmail },
        { path: 'parcels', component: Stub },
        { path: 'parcels/new', component: Stub },
        { path: 'login', component: Stub },
      ]),
      { provide: AuthApi, useValue: { verifyEmail, me } satisfies Partial<AuthApi> },
      { provide: PlanApi, useValue: { plan: () => of({
        name: 'Čuvar', parcels: 0, area: 0, parcelLimit: null, areaLimit: 50, parcelsLeft: null, areaLeft: 50,
        endsAt: '2199-01-21T12:00:00Z', source: 'trial', renews: false, radar: true, intervalDays: 3, trialOffer: null,
      }) } satisfies Partial<PlanApi> },
    ],
  });
}

describe('VerifyEmail', () => {
  afterEach(() => localStorage.clear());

  it('returns to the unfinished parcel and says how long the trial lasts', async () => {
    saveDraft(old.id, { points: [[19.8, 43.8]], name: 'Šuma', landType: 'forest', closed: false });
    setup(() => of(undefined), () => of(old));
    await RouterTestingHarness.create('/verify-email?token=noro_ev_abc');
    await vi.waitFor(() => expect(TestBed.inject(Notices).current()?.message)
      .toBe('Email je potvrđen. Paket Čuvar je uključen do 21. januara 2199.'));
    expect(TestBed.inject(Router).url).toBe('/parcels/new');
  });

  it('shows the new address after confirming an email change while signed in', async () => {
    const changed: User = { ...old, email: 'petar.novi@example.com' };
    const me = vi.fn().mockReturnValueOnce(of(old)).mockReturnValueOnce(of(changed));
    setup(() => of(undefined), me);
    const auth = TestBed.inject(Auth);

    await RouterTestingHarness.create('/verify-email?token=noro_ec_abc');
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/parcels'));
    expect(auth.user()?.email).toBe('petar.novi@example.com');
  });

  it('explains when another account took the address in the meantime', async () => {
    const taken = new ApiError({
      type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422,
      errors: { token: ['Ovu adresu je u međuvremenu zauzeo drugi nalog.'] },
    });
    setup(() => throwError(() => taken), () => of(old));

    const harness = await RouterTestingHarness.create('/verify-email?token=noro_ec_abc');
    await vi.waitFor(() => expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent)
      .toBe('Ovu adresu je u međuvremenu zauzeo drugi nalog.'));
  });
});
