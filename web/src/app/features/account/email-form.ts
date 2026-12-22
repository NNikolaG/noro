import { Component, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { EmailVerification } from '../../core/auth/email-verification';
import { FieldFeedback } from '../../ui/field-feedback';
import { Icon } from '../../ui/icon';
import { PasswordField } from '../../ui/password-field';
import { closeRow, submission } from './account-form';

const empty = { email: '', password: '' };

/** Promena emaila: nova adresa važi tek kad korisnik otvori link koji stiže na nju. */
@Component({
  selector: 'noro-email-form',
  imports: [FormField, FormRoot, FieldFeedback, Icon, PasswordField],
  template: `
    <details #panel (toggle)="panel.open || clear()">
      <summary class="noro-setting">
        <span>
          <span id="email-title">Email</span>
          @if (auth.user(); as user) {
            <span class="address">
              {{ user.email }}
              @if (user.email_verified) {
                <span class="noro-badge" data-tone="success">Potvrđen</span>
              } @else {
                <span class="noro-badge">Nije potvrđen</span>
              }
            </span>
          }
        </span>
        <span class="noro-button"><span class="when-closed">Promeni</span><span class="when-open">Otkaži</span></span>
      </summary>
      <form [formRoot]="form" aria-labelledby="email-title">
        <p class="hint">Dok ne potvrdiš novu adresu, za prijavu koristiš trenutnu.</p>
        <div class="noro-field">
          <label for="new-email">Novi email</label>
          <input id="new-email" class="noro-input" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false"
            [formField]="form.email" #address="noroField">
          <span class="noro-field-error" [id]="address.errorId">{{ address.message() }}</span>
        </div>
        <div class="noro-field">
          <label for="email-change-password">Trenutna lozinka</label>
          <noro-password-field>
            <input id="email-change-password" class="noro-input" type="password" autocomplete="current-password"
              [formField]="form.password" #password="noroField">
          </noro-password-field>
          <span class="noro-field-error" [id]="password.errorId">{{ password.message() }}</span>
        </div>
        <button class="noro-button" data-variant="primary" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Slanje…' : 'Promeni email' }}
        </button>
      </form>
    </details>
    <p class="hint sent" role="status" aria-atomic="true">
      @if (sentTo(); as address) {
        <noro-icon name="checkedCircle" />
        <span>Poslali smo link na <strong><bdi>{{ address }}</bdi></strong>. Adresa se menja kad ga otvoriš.</span>
      }
    </p>
    @if (auth.user()?.email_verified === false) {
      <p class="hint">Upozorenja na email stižu tek posle potvrde.
        <button type="button" class="link" [attr.aria-disabled]="verification.sending()"
          (click)="verification.resend()">Pošalji link ponovo</button></p>
    }
  `,
  styleUrl: './settings.scss',
  styles: `
    .address { display: flex; flex-wrap: wrap; gap: 0 var(--noro-gap-inline); color: var(--noro-text-muted); font: var(--noro-caption); }
    [type='submit'] { justify-self: start; }
    p { margin: 0; }
    :host > p { padding: 0 var(--noro-gap-stack) var(--noro-gap-control); }
    .sent {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--noro-gap-inline);
      overflow-wrap: anywhere;
      &:empty { position: absolute; }
    }
    noro-icon { color: var(--noro-success); }
    strong { color: var(--noro-text); }
  `,
})
export class EmailForm {
  private readonly api = inject(AuthApi);
  protected readonly auth = inject(Auth);
  protected readonly verification = inject(EmailVerification);
  private readonly panel = viewChild.required<ElementRef<HTMLDetailsElement>>('panel');
  private readonly model = signal({ ...empty });
  protected readonly sentTo = signal<string | null>(null);

  /** Zatvoren red ne zadržava unete podatke. */
  protected clear() {
    this.model.set({ ...empty });
    this.form().reset();
  }

  protected readonly form = form(
    this.model,
    path => {
      required(path.email, { message: 'Unesi novu adresu.' });
      email(path.email, { message: 'Unesi email u obliku ime@primer.rs.' });
      required(path.password, { message: 'Unesi lozinku da potvrdiš promenu.' });
    },
    {
      submission: submission(async field => {
        const address = field.email().value().trim();
        this.sentTo.set(null);
        await firstValueFrom(this.api.changeEmail(address, field.password().value()));
        this.clear();
        this.sentTo.set(address);
        closeRow(this.panel().nativeElement);
      }),
    },
  );
}
