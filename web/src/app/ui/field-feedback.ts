import { computed, Directive, inject, input } from '@angular/core';
import { FormField } from '@angular/forms/signals';

let nextId = 0;

/**
 * Pristupačno stanje polja Signal Forms: grešku prikazuje tek kad korisnik napusti polje ili
 * pokuša slanje, postavlja `aria-invalid` i vezuje poruku (i uputstvo) preko `aria-describedby`.
 *
 * ```html
 * <input class="noro-input" [formField]="form.email" #email="noroField">
 * <span class="noro-field-error" [id]="email.errorId">{{ email.message() }}</span>
 * ```
 */
@Directive({
  // eslint-disable-next-line @angular-eslint/directive-selector -- Važi za svako polje vezano kroz [formField], bez posebnog atributa.
  selector: 'input[formField], textarea[formField], select[formField]',
  exportAs: 'noroField',
  host: {
    '[attr.aria-invalid]': 'shown()',
    '[attr.aria-describedby]': 'describedBy()',
  },
})
export class FieldFeedback {
  private readonly field = inject(FormField);
  readonly errorId = `noro-field-error-${nextId++}`;
  /** Id stalnog uputstva uz polje (npr. pravila za lozinku). */
  // eslint-disable-next-line @angular-eslint/no-input-rename -- Atribut na tuđem elementu mora da ima prefiks.
  readonly hint = input<string | null>(null, { alias: 'noroFieldHint' });

  protected readonly shown = computed(() => {
    const state = this.field.state();
    return state.touched() && state.invalid();
  });
  readonly message = computed(() => (this.shown() ? this.field.state().errors()[0]?.message ?? '' : ''));
  protected readonly describedBy = computed(() => [this.errorId, this.hint()].filter(Boolean).join(' '));
}
