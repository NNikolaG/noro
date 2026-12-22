import { Component, inject, linkedSignal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { submission } from './account-form';

@Component({
  selector: 'noro-profile-form',
  imports: [FormField, FormRoot, FieldFeedback],
  template: `
    <form class="noro-setting" [formRoot]="form">
      <label for="name">Ime</label>
      <div class="control">
        <input id="name" class="noro-input" autocomplete="name" [formField]="form.name" #name="noroField">
        <button class="noro-button" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Čuvanje…' : 'Sačuvaj' }}
        </button>
        <span class="noro-field-error" [id]="name.errorId">{{ name.message() }}</span>
      </div>
    </form>
  `,
  styles: `
    .control {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--noro-gap-tight) var(--noro-gap-inline);
      flex: 0 1 var(--noro-account-width);
    }
    .noro-field-error { grid-column: 1 / -1; }
  `,
})
export class ProfileForm {
  private readonly auth = inject(Auth);
  private readonly api = inject(AuthApi);
  private readonly model = linkedSignal(() => ({ name: this.auth.user()?.name ?? '' }));

  protected readonly form = form(
    this.model,
    path => {
      required(path.name, { message: 'Unesi ime.' });
      maxLength(path.name, 200, { message: 'Ime može imati najviše 200 znakova.' });
    },
    {
      submission: submission(async field => {
        this.auth.update(await firstValueFrom(this.api.updateName(field.name().value().trim())));
      }),
    },
  );
}
