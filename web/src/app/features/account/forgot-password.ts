import { afterNextRender, Component, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { submission } from './account-form';

/**
 * API uvek odgovara isto (i kad nalog ne postoji), pa i potvrda kaže samo „ako”. Ostaje na ekranu sa
 * adresom, da korisnik vidi grešku u kucanju. Adresa stiže sa prijave kroz stanje navigacije, ne kroz URL.
 */
@Component({
  selector: 'noro-forgot-password',
  imports: [FormField, FormRoot, FieldFeedback, RouterLink],
  template: `
    @if (sentTo(); as address) {
      <header>
        <h1 #heading tabindex="-1">Proveri email</h1>
        <p>Ako za <strong>{{ address }}</strong> postoji nalog, poslali smo link za novu lozinku. Link važi 30 minuta.</p>
      </header>
      <p class="alt">Ne stiže? Pogledaj neželjenu poštu, pa proveri adresu i pošalji ponovo.</p>
      <button class="noro-button" type="button" (click)="edit()">Proveri adresu</button>
    } @else {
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
    }
    <p class="alt"><a routerLink="/login">Nazad na prijavu</a></p>
  `,
  styleUrl: './account.scss',
})
export class ForgotPassword {
  private readonly api = inject(AuthApi);
  private readonly injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly model = signal({
    email: String(inject(Router).currentNavigation()?.extras.state?.['email'] ?? ''),
  });
  protected readonly sentTo = signal('');

  protected readonly form = form(
    this.model,
    path => {
      required(path.email, { message: 'Unesi email.' });
      email(path.email, { message: 'Unesi email u obliku ime@primer.rs.' });
    },
    {
      submission: submission(async field => {
        const address = field.email().value();
        await firstValueFrom(this.api.requestPasswordReset(address));
        this.sentTo.set(address);
        afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
      }),
    },
  );

  protected edit() {
    this.sentTo.set('');
    afterNextRender(() => this.form.email().focusBoundControl(), { injector: this.injector });
  }
}
