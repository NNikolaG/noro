import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';

import { Auth } from '../../core/auth/auth';
import { PlanStore } from '../../core/billing/plan-store';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { submission } from './account-form';

/** Trajno brisanje naloga. Lozinka je potvrda da to traži vlasnik naloga. */
@Component({
  selector: 'noro-delete-account-form',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField],
  template: `
    <details #row (toggle)="row.open || clear()">
      <summary class="noro-setting">
        <span id="delete-account-title">Brisanje naloga</span>
        <span class="noro-button when-closed" data-variant="danger">Obriši nalog</span>
        <span class="noro-button when-open">Otkaži</span>
      </summary>
      <div class="warnings">
      <p class="noro-alert" data-tone="error" id="delete-account-warning">
        <strong>Brisanje se ne može opozvati.</strong>
        Nalog nestaje odmah, zajedno sa svim parcelama i upozorenjima, i odjavljuješ se sa svih uređaja.
      </p>
      @if (plan.current(); as item) {
        @if (item.renews) {
          <p class="noro-alert" data-tone="warning" id="delete-account-subscription">
            <strong>Prvo otkaži pretplatu.</strong>
            Brisanje naloga je ne otkazuje, pa bi se i dalje naplaćivala.
            @if (plan.managedIn(); as where) { <span>{{ where }}</span> }
          </p>
        }
      } @else {
        <!-- Dok paket nije poznat, ne tvrdimo ni da pretplata postoji ni da je nema. -->
        <p class="noro-alert" data-tone="warning" id="delete-account-subscription">
          <strong>Ako imaš pretplatu, prvo je otkaži.</strong>
          Brisanje naloga je ne otkazuje, pa bi se i dalje naplaćivala. Otkazuje se tamo gde je kupljena.
        </p>
      }
      </div>
      <form [formRoot]="form" aria-labelledby="delete-account-title" aria-describedby="delete-account-warning delete-account-subscription">
        <div class="noro-field">
          <label for="delete-account-password">Lozinka</label>
          <noro-password-field>
            <input id="delete-account-password" class="noro-input" type="password" autocomplete="current-password"
              [formField]="form.password" #password="noroField">
          </noro-password-field>
          <span class="noro-field-error" [id]="password.errorId">{{ password.message() }}</span>
        </div>
          <button class="noro-button" data-variant="danger" type="submit" aria-describedby="delete-account-warning delete-account-subscription" [attr.aria-disabled]="form().submitting()">
            {{ form().submitting() ? 'Brisanje…' : 'Trajno obriši nalog' }}
          </button>
      </form>
    </details>
  `,
  styleUrl: './settings.scss',
  styles: `
    .warnings { display: grid; gap: var(--noro-gap-inline); padding: var(--noro-gap-tight) var(--noro-gap-stack) var(--noro-gap-control); }
    .noro-alert { margin: 0; }
    [type='submit'] { justify-self: start; }
  `,
})
export class DeleteAccountForm {
  private readonly auth = inject(Auth);
  protected readonly plan = inject(PlanStore);
  private readonly model = signal({ password: '' });

  /** Zatvoren red ne zadržava unetu lozinku. */
  protected clear() {
    this.model.set({ password: '' });
    this.form().reset();
  }

  protected readonly form = form(
    this.model,
    path => required(path.password, { message: 'Unesi lozinku da potvrdiš brisanje.' }),
    {
      submission: submission(async field => {
        await this.auth.deleteAccount(field.password().value());
      }),
    },
  );
}
