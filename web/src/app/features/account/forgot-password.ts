import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { submission } from './account-form';

/** API uvek odgovara isto (i kad nalog ne postoji); poruku "Ako nalog postoji..." daje AuthApi. */
@Component({
  selector: 'noro-forgot-password',
  imports: [FormField, FormRoot, FieldFeedback, RouterLink],
  template: `
    <header>
      <h1>Zaboravljena lozinka</h1>
      <p>Poslaćemo ti link za novu lozinku.</p>
    </header>
    <form [formRoot]="form">
      <div class="noro-field">
        <label for="email">Email</label>
        <input id="email" class="noro-input" type="email" autocomplete="email" inputmode="email" spellcheck="false"
          [formField]="form.email" #email="noroField">
        <span class="noro-field-error" [id]="email.errorId">{{ email.message() }}</span>
      </div>
      <button class="noro-button" data-variant="primary" type="submit" [attr.aria-disabled]="form().submitting()">
        {{ form().submitting() ? 'Slanje…' : 'Pošalji link' }}
      </button>
    </form>
    <p class="alt"><a routerLink="/login">Nazad na prijavu</a></p>
  `,
  styleUrl: './account.scss',
})
export class ForgotPassword {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly model = signal({ email: '' });

  protected readonly form = form(
    this.model,
    path => {
      required(path.email, { message: 'Unesi email.' });
      email(path.email, { message: 'Unesi email u obliku ime@primer.rs.' });
    },
    {
      submission: submission(async field => {
        await firstValueFrom(this.api.requestPasswordReset(field.email().value()));
        await this.router.navigateByUrl('/login');
      }),
    },
  );
}
