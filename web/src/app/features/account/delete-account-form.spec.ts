import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { type Plan, PlanApi } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { ApiError } from '../../core/http/problem';
import { Notices } from '../../core/notices';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { DeleteAccountForm } from './delete-account-form';

@Component({ template: '' })
class LoginStub {}

const free: Plan = {
  name: 'Besplatno', parcels: 1, area: 2, parcelLimit: 1, areaLimit: 10,
  parcelsLeft: 0, areaLeft: 8, endsAt: null, source: null, renews: false,
  radar: false, intervalDays: 7, trialOffer: null,
};

/** PlanStore radnog prostora sa zadatim odgovorom za paket. */
const planProviders = (plan: PlanApi['plan']) => [
  PlanStore,
  { provide: PlanApi, useValue: { plan } satisfies Partial<PlanApi> },
  { provide: ParcelsStore, useValue: { monitoringRevision: signal(0) } satisfies Partial<ParcelsStore> },
];

describe('DeleteAccountForm', () => {
  it.each<[string, PlanApi['plan'], string | null]>([
    ['web subscription', () => of({ ...free, source: 'web', renews: true }), 'Paddle'],
    ['App Store subscription', () => of({ ...free, source: 'app_store', renews: true }), 'App Store-u'],
    ['unavailable plan', () => throwError(() => new Error('offline')), 'Ako imaš pretplatu'],
    ['free plan', () => of(free), null],
    ['trial', () => of({ ...free, source: 'trial' }), null],
    ['subscription that is already canceled', () => of({ ...free, source: 'web' }), null],
  ])('warns that deletion does not cancel billing: %s', async (_name, plan, expected) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthApi, useValue: {} }, ...planProviders(plan)],
    });
    const fixture = TestBed.createComponent(DeleteAccountForm);
    await fixture.whenStable();
    const warning = (fixture.nativeElement as HTMLElement).querySelector('#delete-account-subscription');
    if (expected === null) expect(warning).toBeNull();
    else {
      expect(warning?.textContent).toContain('Brisanje naloga je ne otkazuje');
      expect(warning?.textContent).toContain(expected);
    }
  });

  it('asks for the password again when it is wrong, then deletes the account and returns to login', async () => {
    const wrong = new ApiError({
      type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422,
      errors: { password: ['Lozinka nije tačna.'] },
    });
    const deleteAccount = vi.fn()
      .mockReturnValueOnce(throwError(() => wrong))
      .mockReturnValueOnce(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: LoginStub }]),
        { provide: AuthApi, useValue: { deleteAccount } satisfies Partial<AuthApi> },
        ...planProviders(() => of(free)),
      ],
    });
    const auth = TestBed.inject(Auth);
    auth.user.set({ id: '1', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z' });
    auth.status.set('signed-in');

    const fixture = TestBed.createComponent(DeleteAccountForm);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    const password = root.querySelector<HTMLInputElement>('#delete-account-password')!;
    const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;

    submit.click();
    await fixture.whenStable();
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(root.querySelector('.noro-field-error')?.textContent).toContain('Unesi lozinku');

    password.value = 'pogrešna';
    password.dispatchEvent(new Event('input'));
    submit.click();
    await fixture.whenStable();
    expect(deleteAccount).toHaveBeenLastCalledWith('pogrešna');
    expect(root.querySelector('.noro-field-error')?.textContent).toContain('Lozinka nije tačna.');
    expect(auth.signedIn()).toBe(true);

    password.value = 'šuma kod potoka';
    password.dispatchEvent(new Event('input'));
    submit.click();
    await fixture.whenStable();
    expect(deleteAccount).toHaveBeenLastCalledWith('šuma kod potoka');
    expect(auth.status()).toBe('signed-out');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(TestBed.inject(Notices).current()?.message).toBe('Nalog je obrisan. Potvrda stiže na email.');
    root.remove();
  });
});
