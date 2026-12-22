import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, FormRoot } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { submission } from './account-form';
import { passwordRules } from './password-rules';

/** Link iz emaila: `/reset-password?token=...`. Posle uspeha API gasi sve sesije, pa sledi prijava. */
@Component({
  selector: 'noro-reset-password',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField, RouterLink],
  template: `
    <header>
      <h1>Nova lozinka</h1>
      <p>Posle promene se svi uređaji odjavljuju.</p>
    </header>
    @if (token) {
      <form [formRoot]="form">
        <div class="noro-field">
          <label for="password">Nova lozinka</label>
          <noro-password-field>
            <input id="password" class="noro-input" type="password" autocomplete="new-password"
              [formField]="form.password" #password="noroField" noroFieldHint="password-hint">
          </noro-password-field>
          <span class="noro-field-error" [id]="password.errorId">{{ password.message() }}</span>
          <span class="hint" id="password-hint">Bar 8 znakova. Može i rečenica, sa razmacima.</span>
        </div>
        @if (linkError(); as message) {
          <p class="noro-field-error" role="alert">
            {{ message }} <a routerLink="/forgot-password">Novi link</a>
          </p>
        }
        <button class="noro-button" data-variant="primary" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Čuvanje…' : 'Sačuvaj lozinku' }}
        </button>
      </form>
    } @else {
      <p class="alt">Link nije potpun. <a routerLink="/forgot-password">Zatraži novi link</a></p>
    }
  `,
  styleUrl: './account.scss',
})
export class ResetPassword {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  protected readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  private readonly model = signal({ password: '' });

  protected readonly form = form(
    this.model,
    path => passwordRules(path.password),
    {
      submission: submission(async field => {
        // Istekao ili iskorišćen token je greška na polju `token`, koga obrazac nema: ide na koren (linkError).
        await firstValueFrom(this.api.resetPassword(this.token ?? '', field.password().value()));
        await this.router.navigateByUrl('/login');
      }),
    },
  );
  protected readonly linkError = computed(() => this.form().errors()[0]?.message ?? '');
}
