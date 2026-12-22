import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { Subject, throwError } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { EmailVerification } from '../../core/auth/email-verification';
import { ApiError } from '../../core/http/problem';
import { ForgotPassword } from './forgot-password';
import { Login } from './login';
import { ProfileForm } from './profile-form';
import { ResetPassword } from './reset-password';

const refused = (errors: Record<string, string[]>) => throwError(() => new ApiError({
  type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422, errors,
}));

describe('Account forms', () => {
  let root: HTMLElement;
  afterEach(() => root.remove());

  async function open<T>(component: Type<T>, api: Partial<AuthApi>, query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthApi, useValue: api },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    const fixture = TestBed.createComponent(component);
    root = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    return {
      async send(values: Record<string, string>) {
        for (const [selector, value] of Object.entries(values)) {
          const input = root.querySelector<HTMLInputElement>(selector)!;
          input.value = value;
          input.dispatchEvent(new Event('input'));
        }
        const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;
        submit.focus();
        submit.click();
        await fixture.whenStable();
        // Fokus prelazi tek kad forma upiše greške servera.
        await new Promise(resolve => setTimeout(resolve));
        await fixture.whenStable();
      },
    };
  }

  it.each<[string, Type<unknown>, Partial<AuthApi>, Record<string, string>, string]>([
    ['login', Login, { login: () => throwError(() => new ApiError({
      type: '/problems/invalid-credentials', title: 'Pogrešan email ili lozinka', status: 401,
    })) },
      { '#email': 'petar@example.com', '#password': 'pogrešna' }, '#password'],
    ['forgotten password', ForgotPassword, { requestPasswordReset: () => refused({ email: ['Adresa nije ispravna.'] }) },
      { '#email': 'petar@example.com' }, '#email'],
    ['profile', ProfileForm, { updateName: () => refused({ name: ['Ime nije dozvoljeno.'] }) },
      { '#name': 'Petar' }, '#name'],
  ])('moves focus to the field the API refused: %s', async (_name, component, api, values, field) => {
    const { send } = await open(component, api);
    await send(values);
    const input = root.querySelector(field)!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input);
  });

  it('offers a new link when the reset token has expired', async () => {
    const { send } = await open(ResetPassword, {
      resetPassword: () => refused({ token: ['Link je istekao.'] }),
    }, { token: 'stari' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    await send({ '#password': 'šuma kod potoka' });
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('Link je istekao.');
    expect(root.querySelector('form a')!.getAttribute('href')).toBe('/forgot-password');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('Email verification', () => {
  it('sends one link while the previous request is still running', async () => {
    const answer = new Subject<void>();
    const resendEmailVerification = vi.fn(() => answer);
    TestBed.configureTestingModule({ providers: [{ provide: AuthApi, useValue: { resendEmailVerification } }] });
    const verification = TestBed.inject(EmailVerification);
    const first = verification.resend();
    void verification.resend();
    expect(resendEmailVerification).toHaveBeenCalledTimes(1);
    answer.error(new Error('offline'));
    await first;
    void verification.resend();
    expect(resendEmailVerification).toHaveBeenCalledTimes(2);
  });
});
