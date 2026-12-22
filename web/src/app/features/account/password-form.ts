import { Component, inject, output, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { submission } from './account-form';
import { passwordRules } from './password-rules';

const empty = { current_password: '', password: '', sign_out_other_sessions: true };

@Component({
  selector: 'noro-password-form',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField],
  template: `
    <header>
      <h2 id="password-title">Lozinka</h2>
    </header>
    <form [formRoot]="form" aria-labelledby="password-title">
      <div class="noro-field">
        <label for="current-password">Trenutna lozinka</label>
        <noro-password-field>
          <input id="current-password" class="noro-input" type="password" autocomplete="current-password"
            [formField]="form.current_password" #current="noroField">
        </noro-password-field>
        <span class="noro-field-error" [id]="current.errorId">{{ current.message() }}</span>
      </div>
      <div class="noro-field">
        <label for="new-password">Nova lozinka</label>
        <noro-password-field>
          <input id="new-password" class="noro-input" type="password" autocomplete="new-password"
            [formField]="form.password" #password="noroField" noroFieldHint="new-password-hint">
        </noro-password-field>
        <span class="noro-field-error" [id]="password.errorId">{{ password.message() }}</span>
        <span class="hint" id="new-password-hint">Bar 8 znakova. Može i rečenica, sa razmacima.</span>
      </div>
      <label class="noro-check">
        <input type="checkbox" [formField]="form.sign_out_other_sessions">
        Odjavi me sa ostalih uređaja
      </label>
      <div class="actions">
        <button class="noro-button" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Čuvanje…' : 'Promeni lozinku' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './settings.scss',
})
export class PasswordForm {
  private readonly api = inject(AuthApi);
  private readonly model = signal({ ...empty });
  /** Lozinka je promenjena; lista uređaja možda više nije tačna. */
  readonly changed = output();

  protected readonly form = form(
    this.model,
    path => {
      required(path.current_password, { message: 'Unesi trenutnu lozinku.' });
      passwordRules(path.password);
    },
    {
      submission: submission(async field => {
        await firstValueFrom(this.api.changePassword(field().value()));
        this.model.set({ ...empty });
        field().reset();
        this.changed.emit();
      }),
    },
  );
}
