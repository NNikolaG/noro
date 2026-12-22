import { Component, inject } from '@angular/core';

import { Auth } from './auth';
import { EmailVerification } from './email-verification';

@Component({
  selector: 'noro-email-reminder',
  template: `
    @if (auth.user(); as user) {
      @if (!user.email_verified) {
        <p class="noro-caption">Za upozorenja emailom potvrdi adresu <strong>{{ user.email }}</strong>
          preko linka koji smo ti poslali.</p>
        <button type="button" class="noro-button" data-variant="ghost" [attr.aria-disabled]="verification.sending()"
          (click)="verification.resend()">{{ verification.sending() ? 'Slanje…' : 'Pošalji link ponovo' }}</button>
      }
    }
  `,
  styles: `
    :host { display: grid; justify-items: start; gap: var(--noro-gap-tight); min-inline-size: 0; }
    :host:empty { display: none; }
    p { margin: 0; overflow-wrap: anywhere; }
    strong { font-weight: 600; }
    button { margin-inline-start: calc(-1 * var(--noro-control-padding)); color: var(--noro-action); }
  `,
})
export class EmailReminder {
  protected readonly auth = inject(Auth);
  protected readonly verification = inject(EmailVerification);
}
