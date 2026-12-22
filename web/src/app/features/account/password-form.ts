import { Component, type ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { closeRow, submission } from './account-form';
import { passwordRules } from './password-rules';

const empty = { current_password: '', password: '', sign_out_other_sessions: true };

@Component({
  selector: 'noro-password-form',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField],
  template: `
    <details #panel (toggle)="panel.open || clear()">
      <summary class="noro-setting">
        <span id="password-title">Lozinka</span>
        <span class="noro-button"><span class="when-closed">Promeni</span><span class="when-open">Otkaži</span></span>
      </summary>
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
        <button class="noro-button" data-variant="primary" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Čuvanje…' : 'Promeni lozinku' }}
        </button>
      </form>
    </details>
  `,
  styleUrl: './settings.scss',
  styles: "[type='submit'] { justify-self: start; }",
})
export class PasswordForm {
  private readonly api = inject(AuthApi);
  private readonly panel = viewChild.required<ElementRef<HTMLDetailsElement>>('panel');
  private readonly model = signal({ ...empty });
  /** Lozinka je promenjena; lista uređaja možda više nije tačna. */
  readonly changed = output();

  /** Zatvoren red ne zadržava unete podatke. */
  protected clear() {
    this.model.set({ ...empty });
    this.form().reset();
  }

  protected readonly form = form(
    this.model,
    path => {
      required(path.current_password, { message: 'Unesi trenutnu lozinku.' });
      passwordRules(path.password);
    },
    {
      submission: submission(async field => {
        await firstValueFrom(this.api.changePassword(field().value()));
        this.clear();
        closeRow(this.panel().nativeElement);
        this.changed.emit();
      }),
    },
  );
}
