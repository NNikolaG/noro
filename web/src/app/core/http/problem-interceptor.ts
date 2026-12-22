import { HttpContext, HttpContextToken, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, tap, throwError } from 'rxjs';

import { Notices } from '../notices';
import { apiBase, fieldMessage, problemMessage, toApiError } from './problem';

const successMessage = new HttpContextToken<string | null>(() => null);
const formless = new HttpContextToken(() => false);
const silent = new HttpContextToken(() => false);

/** Poruka koju korisnik vidi kad zahtev uspe: `http.post(url, body, { context: notify('...') })`. */
export function notify(message: string): HttpContext {
  return new HttpContext().set(successMessage, message);
}

/** Zahtev bez obrasca: poruku uz polje (422) nema ko drugi da prikaže, pa je prikazuje interceptor. */
export function withoutForm(): HttpContext {
  return new HttpContext().set(formless, true);
}

/** Zahtev čiji ishod korisnik ne treba da vidi (npr. osvežavanje sesije u pozadini). */
export function quietly(): HttpContext {
  return new HttpContext().set(silent, true);
}

/**
 * Sve greške API-ja stižu u istom obliku (RFC 9457), pa se ovde:
 * 1. pretvaraju u `ApiError`, jedini oblik greške koji vide servisi i komponente;
 * 2. prikazuju korisniku, osim kad ih rešava neko drugi:
 *    - 422 `validation-failed`: poruke stoje uz polja obrasca, osim za zahteve `withoutForm()`;
 *    - 401 `invalid-credentials`: poruka stoji uz lozinku na prijavi;
 *    - 401 `unauthenticated`: apiInterceptor osvežava sesiju ili Auth vodi na prijavu.
 *
 * Poruka uspeha zadata kroz `notify()` prikazuje se kad zahtev prođe.
 */
export const problemInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(apiBase + '/')) return next(request);

  const notices = inject(Notices);
  const success = request.context.get(successMessage);
  const quiet = request.context.get(silent);

  return next(request).pipe(
    tap(event => {
      if (success && event instanceof HttpResponse) notices.success(success);
    }),
    catchError((cause: unknown) => {
      const error = toApiError(cause);
      if (error.is('validation-failed')) {
        if (request.context.get(formless)) notices.error(fieldMessage(error.problem) ?? problemMessage(error.problem));
      } else if (!quiet && !error.is('unauthenticated') && !error.is('invalid-credentials')) {
        notices.error(problemMessage(error.problem));
      }
      return throwError(() => error);
    }),
  );
};
