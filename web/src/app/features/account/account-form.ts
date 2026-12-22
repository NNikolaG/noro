import type { FieldTree, FormSubmitOptions, ValidationError } from '@angular/forms/signals';

import { ApiError } from '../../core/http/problem';

/** Fokus na prvo polje sa greškom, da korisnik tastature ne traži šta je pogrešno. */
function focusFirstError(form: FieldTree<unknown>) {
  form().errorSummary()[0]?.fieldTree().focusBoundControl();
}

/**
 * Poruke API-ja po polju (`validation-failed`) kao greške istoimenih polja obrasca; polje koga obrazac
 * nema ide na koren. Odbijena prijava (`invalid-credentials`) ne kaže šta je pogrešno, pa poruka stoji uz
 * lozinku, poslednje polje pre dugmeta. Ostale greške je već prikazao problemInterceptor, pa obrazac za njih ne radi ništa.
 */
function fieldErrors(error: unknown, form: FieldTree<object>): ValidationError.WithOptionalFieldTree[] | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const fields = form as unknown as Readonly<Record<string, FieldTree<unknown>>>;
  if (error.is('invalid-credentials')) {
    return [{ kind: 'server', message: `${error.problem.title}.`, fieldTree: fields['password'] }];
  }
  if (!error.is('validation-failed')) return undefined;
  return Object.entries(error.problem.errors ?? {}).flatMap(([name, messages]) => messages.map(message => ({
    kind: 'server', message, fieldTree: Object.hasOwn(form().value(), name) ? fields[name] : undefined,
  })));
}

/**
 * Slanje obrasca (`submission`) isto za sve obrasce naloga: greške API-ja stižu na polja, a fokus
 * prelazi na prvo neispravno polje, bez obzira na to da li ga je odbio obrazac ili API.
 */
export function submission<T extends object>(send: (field: FieldTree<T>) => Promise<unknown>): FormSubmitOptions<T, unknown> {
  return {
    action: async field => {
      const form = field as unknown as FieldTree<object>;
      try {
        await send(field);
        return undefined;
      } catch (error) {
        return fieldErrors(error, form);
      } finally {
        // Greške servera forma upisuje tek kad akcija vrati rezultat.
        setTimeout(() => focusFirstError(form));
      }
    },
    onInvalid: focusFirstError,
  };
}

/** Zatvara red podešavanja posle uspešnog slanja i vraća fokus na njega, jer obrazac više nije vidljiv. */
export function closeRow(row: HTMLDetailsElement) {
  row.open = false;
  row.querySelector('summary')?.focus();
}
