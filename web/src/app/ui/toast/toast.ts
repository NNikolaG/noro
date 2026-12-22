import { Component, DestroyRef, DOCUMENT, inject, signal } from '@angular/core';
import { Icon } from '../icon';

export type ToastTone = 'success' | 'error';

@Component({
  imports: [Icon],
  selector: 'noro-toast',
  template: `
    <div role="status" aria-atomic="true">
      @if (tone() === 'success' && message()) {
        <div class="notice" animate.leave="leaving">
          @defer (on immediate) { <noro-icon name="checkedCircle" /> }
          @placeholder { <span class="noro-icon" aria-hidden="true"></span> }
          {{ message() }}
        </div>
      }
    </div>
    <div role="alert" aria-atomic="true">
      @if (tone() === 'error' && message()) {
        <div class="notice" data-tone="error" animate.leave="leaving">
          @defer (on immediate) { <noro-icon name="warning" /> }
          @placeholder { <span class="noro-icon" aria-hidden="true"></span> }
          {{ message() }}
          <button type="button" class="noro-button" data-icon-only data-variant="ghost"
            aria-label="Zatvori poruku" (click)="dismiss()">
            @defer (on immediate) { <noro-icon name="close" /> }
            @placeholder { <span class="noro-icon" aria-hidden="true"></span> }
          </button>
        </div>
      }
    </div>
  `,
  styleUrl: './toast.scss',
})
export class Toast {
  protected readonly message = signal('');
  protected readonly tone = signal<ToastTone>('success');
  private timer?: ReturnType<typeof setTimeout>;

  private readonly document = inject(DOCUMENT);

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** Potvrda nestaje posle četiri sekunde, a duža ostaje koliko treba da se pročita, ali ne dok je kartica pregledača u pozadini; greška ostaje dok je korisnik ne zatvori ili ne stigne nova poruka. */
  show(message: string, tone: ToastTone = 'success') {
    clearTimeout(this.timer);
    this.tone.set(tone);
    this.message.set(message);
    if (tone === 'success') this.expire();
  }

  private expire() {
    const duration = Math.max(4000, this.message().length * 120);
    this.timer = setTimeout(() => this.document.hidden ? this.expire() : this.message.set(''), duration);
  }

  dismiss() {
    clearTimeout(this.timer);
    this.message.set('');
  }
}
