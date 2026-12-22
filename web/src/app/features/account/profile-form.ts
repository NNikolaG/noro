import { Component, inject, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { fieldErrors, focusFirstError } from './account-form';

@Component({
  selector: 'noro-profile-form',
  imports: [FormField, FormRoot, FieldFeedback],
  template: `
    <header>
      <h2 id="profile-title">Profil</h2>
    </header>
    <form [formRoot]="form" aria-labelledby="profile-title">
      <div class="noro-field">
        <label for="name">Ime</label>
        <input id="name" class="noro-input" autocomplete="name" [formField]="form.name" #name="noroField">
        <span class="noro-field-error" [id]="name.errorId">{{ name.message() }}</span>
      </div>
      @if (auth.user(); as user) {
        <div class="noro-field">
          <span id="email-label">Email</span>
          <div class="email" role="group" aria-labelledby="email-label">
            <span class="address">{{ user.email }}</span>
            @if (user.email_verified) {
              <span class="noro-badge" data-tone="success">Potvrđen</span>
            } @else {
              <span class="noro-badge">Nije potvrđen</span>
            }
          </div>
          @if (!user.email_verified) {
            <span class="hint">Upozorenja na email stižu tek posle potvrde.
              <button type="button" class="link" (click)="resend()">Pošalji link ponovo</button></span>
          }
        </div>
      }
      <div class="actions">
        <button class="noro-button" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Čuvanje…' : 'Sačuvaj ime' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './settings.scss',
  styles: `
    .email { display: flex; flex-wrap: wrap; align-items: center; gap: var(--noro-gap-inline); min-block-size: var(--noro-control-height); }
    .address { min-inline-size: 0; overflow-wrap: anywhere; }
  `,
})
export class ProfileForm {
  protected readonly auth = inject(Auth);
  private readonly api = inject(AuthApi);
  private readonly model = linkedSignal(() => ({ name: this.auth.user()?.name ?? '' }));

  protected readonly form = form(
    this.model,
    path => {
      required(path.name, { message: 'Unesi ime.' });
      maxLength(path.name, 200, { message: 'Ime može imati najviše 200 znakova.' });
    },
    {
      submission: {
        action: async field => {
          try {
            this.auth.update(await firstValueFrom(this.api.updateName(field.name().value().trim())));
            return undefined;
          } catch (error) {
            return fieldErrors(error, { name: field.name });
          }
        },
        onInvalid: focusFirstError,
      },
    },
  );

  protected resend() {
    void firstValueFrom(this.api.resendEmailVerification()).catch(() => undefined);
  }
}
