import { Component, ElementRef, inject, input, linkedSignal, output, signal, viewChildren } from '@angular/core';

import type { AlertFeedback, AlertRecord } from './parcel';
import { ParcelsStore } from './parcels-store';

export interface AnswerOption {
  readonly value: AlertFeedback;
  readonly label: string;
}

/** Ponuđeni odgovori na potvrđeno upozorenje, uz pitanje „Da li je upozorenje tačno?”. */
export const alertAnswers: readonly AnswerOption[] = [
  { value: 'confirmed', label: 'Tačno' },
  { value: 'false_alarm', label: 'Lažna uzbuna' },
  { value: 'own_activity', label: 'Moja seča' },
];

/** Odgovor vlasnika na promenu. Pitanje je `legend`, koji stranica stavlja u `fieldset`. */
@Component({
  selector: 'fieldset[noroAlertAnswer]',
  template: `
    <ng-content select="legend" />
    <div class="noro-segments" data-fit="content">
      @for (option of options(); track option.value) {
        <label>
          <input #choice type="radio" [name]="'answer-' + alertId()" [value]="option.value"
            [checked]="chosen() === option.value" (change)="answer(option.value)">
          {{ option.label }}
        </label>
      }
    </div>
  `,
  host: { class: 'noro-radio-group', '[disabled]': 'saving()' },
})
export class AlertAnswer {
  private readonly store = inject(ParcelsStore);
  readonly alertId = input.required<string>({ alias: 'noroAlertAnswer' });
  readonly feedback = input.required<AlertFeedback | null>();
  readonly options = input.required<readonly AnswerOption[]>();
  /** Odgovor je sačuvan. */
  readonly answered = output<AlertRecord>();
  /** Izbor se vidi odmah; ako čuvanje ne uspe, vraća se sačuvani odgovor (grešku prikazuje problemInterceptor). */
  protected readonly chosen = linkedSignal(() => this.feedback());
  protected readonly saving = signal(false);
  private readonly choices = viewChildren<ElementRef<HTMLInputElement>>('choice');

  protected answer(feedback: AlertFeedback) {
    this.chosen.set(feedback);
    this.saving.set(true);
    this.store.answer(this.alertId(), feedback).subscribe({
      next: saved => {
        this.saving.set(false);
        this.answered.emit(saved);
      },
      error: () => {
        const saved = this.feedback();
        this.saving.set(false);
        this.chosen.set(saved);
        // Ako se izbor vrati na istu vrednost, vezivanje ne menja DOM, pa se dugme vraća ručno.
        for (const { nativeElement } of this.choices()) nativeElement.checked = nativeElement.value === saved;
      },
    });
  }
}
