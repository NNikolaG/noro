import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { Icon } from '../../ui/icon';
import { PasswordField } from '../../ui/password-field';
import { submission } from './account-form';

const empty = { email: '', password: '' };

/** Promena emaila: nova adresa važi tek kad korisnik otvori link koji stiže na nju. */
@Component({
  selector: 'noro-email-form',
  imports: [FormField, FormRoot, FieldFeedback, Icon, PasswordField],
  template: `
    <header>
      <h2 id="email-change-title">Promena emaila</h2>
      <p>Dok ne potvrdiš novu adresu, za prijavu koristiš trenutnu.</p>
    </header>
    <form [formRoot]="form" aria-labelledby="email-change-title">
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
      <div class="actions">
        <button class="noro-button" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Slanje…' : 'Promeni email' }}
        </button>
      </div>
      <p class="hint" role="status" aria-atomic="true">
        @if (sentTo(); as address) {
          <noro-icon name="checkedCircle" />
          <span>Poslali smo link na <strong><bdi>{{ address }}</bdi></strong>. Adresa se menja kad ga otvoriš.</span>
        }
      </p>
    </form>
  `,
  styleUrl: './settings.scss',
  styles: `
    [role="status"] {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--noro-gap-inline);
      margin: 0;
      overflow-wrap: anywhere;
      &:empty { position: absolute; }
    }
    noro-icon { color: var(--noro-success); }
    strong { color: var(--noro-text); }
  `,
})
export class EmailForm {
  private readonly api = inject(AuthApi);
  private readonly model = signal({ ...empty });
  protected readonly sentTo = signal<string | null>(null);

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
        this.model.set({ ...empty });
        field().reset();
        this.sentTo.set(address);
      }),
    },
  );
}
