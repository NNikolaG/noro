import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Auth, homeUrl, newParcelUrl } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { EmailVerification } from '../../core/auth/email-verification';
import { type Plan, PlanApi } from '../../core/billing/plan-api';
import { ApiError, fieldMessage } from '../../core/http/problem';
import { Notices } from '../../core/notices';
import { readDraft } from '../../core/parcels/parcel-draft';
import { formatDay } from '../../ui/day';

function trialText(plan: Plan | null) {
  if (plan?.source !== 'trial' || !plan.endsAt) return '';
  return ` Paket ${plan.name} je uključen do ${formatDay(plan.endsAt, 'until').replace(/\.$/, '')}.`;
}

/**
 * Link iz emaila: `/verify-email?token=...`. Ne traži prijavu, jer se link često otvara na
 * drugom uređaju. Prijavljen korisnik se vraća na započeti nacrt parcele ili na svoje parcele.
 */
@Component({
  selector: 'noro-verify-email',
  imports: [RouterLink],
  template: `
    <header>
      <h1>Potvrda emaila</h1>
      @switch (state()) {
        @case ('pending') { <p role="status">Potvrđujemo email…</p> }
        @case ('invalid') {
          <p role="alert">{{ reason() }}</p>
        }
        @case ('failed') { <p role="alert">Potvrda nije uspela. Otvori link ponovo.</p> }
      }
    </header>
    @if (state() === 'invalid') {
      @if (auth.signedIn()) {
        <button class="noro-button" data-variant="primary" type="button"
          [attr.aria-disabled]="verification.sending()" (click)="verification.resend()">Pošalji novi link</button>
      } @else {
        <p class="alt"><a routerLink="/login">Prijavi se</a> i zatraži novi link.</p>
      }
    }
  `,
  styleUrl: './account.scss',
})
export class VerifyEmail {
  protected readonly auth = inject(Auth);
  protected readonly verification = inject(EmailVerification);
  private readonly api = inject(AuthApi);
  private readonly plans = inject(PlanApi);
  private readonly notices = inject(Notices);
  private readonly router = inject(Router);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  protected readonly reason = signal('Link je istekao ili je već iskorišćen.');
  protected readonly state = signal<'pending' | 'invalid' | 'failed'>(this.token ? 'pending' : 'invalid');

  constructor() {
    // Ruta je javna, pa ponuda novog linka zavisi od toga da li je korisnik prijavljen.
    void this.auth.current();
    if (this.token) void this.verify(this.token);
  }

  private async verify(token: string) {
    try {
      await firstValueFrom(this.api.verifyEmail(token));
      // Link može da potvrdi i novu adresu posle promene emaila, pa se korisnik čita ponovo.
      const user = await this.auth.reload().catch(() => null);
      // Potvrda prvi put otvara probni period; bez odgovora o paketu poruka ga ne pominje.
      const plan = user && await firstValueFrom(this.plans.plan()).catch(() => null);
      await this.router.navigateByUrl(!user ? '/login' : readDraft(user.id) ? newParcelUrl : homeUrl);
      this.notices.success('Email je potvrđen.' + trialText(plan));
    } catch (error) {
      if (error instanceof ApiError && error.is('validation-failed')) {
        // Npr. „Ovu adresu je u međuvremenu zauzeo drugi nalog.”
        const message = fieldMessage(error.problem, 'token');
        if (message) this.reason.set(message);
        this.state.set('invalid');
      } else {
        this.state.set('failed');
      }
    }
  }
}
