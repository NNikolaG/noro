import { Component, inject, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { Notices } from '../../core/notices';

/** Potvrda emaila usred dodavanja parcele: potvrda otvara probu, pa parcela može da stane u paket. */
@Component({
  selector: 'noro-email-unlock',
  template: `
    <button type="button" class="noro-button" [attr.aria-disabled]="busy()" (click)="check()">Email je potvrđen</button>
    <button type="button" class="noro-button" data-variant="ghost" [attr.aria-disabled]="busy()" (click)="resend()">Pošalji link ponovo</button>
  `,
  styles: ':host { display: flex; flex-wrap: wrap; gap: var(--noro-gap-inline); }',
})
export class EmailUnlock {
  private readonly auth = inject(Auth);
  private readonly api = inject(AuthApi);
  private readonly notices = inject(Notices);
  protected readonly busy = signal(false);
  /** Email je potvrđen; roditelj osvežava paket. */
  readonly verified = output<void>();

  /** Posle klika na link iz emaila u drugom tabu ili na drugom uređaju. */
  protected async check() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const user = await this.auth.reload();
      if (user?.email_verified) this.verified.emit();
      else this.notices.error('Email još nije potvrđen. Otvori link iz poruke koju smo ti poslali.');
    } catch {
      // Grešku prikazuje problemInterceptor.
    } finally {
      this.busy.set(false);
    }
  }

  protected async resend() {
    if (this.busy()) return;
    this.busy.set(true);
    // Ishod prikazuje problemInterceptor.
    await firstValueFrom(this.api.resendEmailVerification()).catch(() => undefined);
    this.busy.set(false);
  }
}
