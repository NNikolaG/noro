import { inject, Service, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from './auth-api';

/** Ponovno slanje linka za potvrdu emaila. Dok jedno slanje traje, drugo ne kreće ni sa drugog mesta u aplikaciji. */
@Service()
export class EmailVerification {
  private readonly api = inject(AuthApi);
  private readonly state = signal(false);
  readonly sending = this.state.asReadonly();

  async resend(): Promise<void> {
    if (this.state()) return;
    this.state.set(true);
    try {
      await firstValueFrom(this.api.resendEmailVerification());
    } catch {
      // Ishod zahteva prikazuje problemInterceptor.
    } finally {
      this.state.set(false);
    }
  }
}
