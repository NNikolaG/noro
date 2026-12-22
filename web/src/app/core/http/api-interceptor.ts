import { HttpContext, HttpContextToken, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { Auth } from '../auth/auth';
import { apiBase } from './problem';

/** Zahtev je već ponovljen posle osvežavanja; drugi 401 ide pozivaocu. */
const retried = new HttpContextToken(() => false);

/**
 * Pravila iz contracts/openapi.yaml za veb:
 * 1. svaki zahtev ka API-ju nosi `X-Noro-Client: web` (zaštita od CSRF-a);
 * 2. 401 van `/auth/*`, i na `/auth/logout`, jednom osvežava sesiju i ponavlja zahtev; ako sesija ne može da se
 *    osveži, Auth vraća korisnika na prijavu.
 */
export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(apiBase + '/')) return next(request);

  const sent = request.clone({ setHeaders: { 'X-Noro-Client': 'web' } });
  // Bez osvežavanja bi odjava sa isteklim pristupnim tokenom ostavila sesiju živu.
  const final = request.url.startsWith(apiBase + '/auth/') && request.url !== apiBase + '/auth/logout';
  if (final || request.context.get(retried)) return next(sent);

  const auth = inject(Auth);
  return next(sent).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse && error.status === 401)) return throwError(() => error);
      return from(auth.refresh()).pipe(
        switchMap(result => result === 'refreshed'
          ? next(sent.clone({ context: new HttpContext().set(retried, true) }))
          : throwError(() => error)),
      );
    }),
  );
};
