import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Auth, safeNext } from '../../core/auth/auth';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { submission } from './account-form';

@Component({
  selector: 'noro-login',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField, RouterLink],
  templateUrl: './login.html',
  styleUrl: './account.scss',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly next = inject(ActivatedRoute).snapshot.queryParamMap.get('next');
  private readonly model = signal({ email: '', password: '' });

  protected readonly form = form(
    this.model,
    path => {
      required(path.email, { message: 'Unesi email.' });
      email(path.email, { message: 'Unesi email u obliku ime@primer.rs.' });
      required(path.password, { message: 'Unesi lozinku.' });
    },
    {
      submission: submission(async field => {
        await this.auth.login(field().value());
        await this.router.navigateByUrl(safeNext(this.next));
      }),
    },
  );
}
