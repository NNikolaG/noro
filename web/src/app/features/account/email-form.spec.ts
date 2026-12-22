import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { ApiError } from '../../core/http/problem';
import { EmailForm } from './email-form';

describe('EmailForm', () => {
  it('shows why the address was refused, then tells where the confirmation link went', async () => {
    const taken = new ApiError({
      type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422,
      errors: { email: ['Ova adresa je zauzeta.'] },
    });
    const changeEmail = vi.fn()
      .mockReturnValueOnce(throwError(() => taken))
      .mockReturnValueOnce(of(undefined));
    TestBed.configureTestingModule({
      providers: [{ provide: AuthApi, useValue: { changeEmail } satisfies Partial<AuthApi> }],
    });
    const fixture = TestBed.createComponent(EmailForm);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    const type = (selector: string, value: string) => {
      const input = root.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = () => root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    const status = () => root.querySelector('[role="status"]')!.textContent!.trim();

    type('#new-email', 'zauzeta@example.com');
    type('#email-change-password', 'šuma kod potoka');
    submit();
    await fixture.whenStable();
    expect(changeEmail).toHaveBeenLastCalledWith('zauzeta@example.com', 'šuma kod potoka');
    expect(root.querySelector('#new-email')!.getAttribute('aria-invalid')).toBe('true');
    expect(root.textContent).toContain('Ova adresa je zauzeta.');
    expect(status()).toBe('');

    type('#new-email', ' petar.novi@example.com ');
    submit();
    await fixture.whenStable();
    expect(changeEmail).toHaveBeenLastCalledWith('petar.novi@example.com', 'šuma kod potoka');
    expect(status()).toContain('petar.novi@example.com');
    expect(root.querySelector<HTMLInputElement>('#email-change-password')!.value).toBe('');
    root.remove();
  });
});
