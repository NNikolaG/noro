import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';

import { Auth, newParcelUrl } from '../../core/auth/auth';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { submission } from './account-form';
import { passwordRules } from './password-rules';

@Component({
  selector: 'noro-register',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField, RouterLink],
  templateUrl: './register.html',
  styleUrl: './account.scss',
})
export class Register {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly model = signal({ name: '', email: '', password: '' });

  protected readonly form = form(
    this.model,
    path => {
      required(path.name, { message: 'Unesi ime.' });
      maxLength(path.name, 200, { message: 'Ime može imati najviše 200 znakova.' });
      required(path.email, { message: 'Unesi email.' });
      email(path.email, { message: 'Unesi email u obliku ime@primer.rs.' });
      maxLength(path.email, 320, { message: 'Email može imati najviše 320 znakova.' });
      passwordRules(path.password);
    },
    {
      submission: submission(async field => {
        await this.auth.register(field().value());
        await this.router.navigateByUrl(newParcelUrl);
      }),
    },
  );
}
