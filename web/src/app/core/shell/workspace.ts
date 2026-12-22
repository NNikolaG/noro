import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';

/** Živi koliko i okvir prijavljenog korisnika. Direktan link uvek ima prednost. */
@Injectable()
export class Workspace {
  private readonly router = inject(Router);
  readonly map = signal(this.router.parseUrl('/parcels'));
  readonly inbox = signal(this.router.parseUrl('/alerts'));
  readonly returnTo = signal(this.map());
  readonly showList = signal(true);
  readonly showDetails = signal(true);
  readonly search = signal('');
  readonly sourceAlert = signal<string | null>(null);

  readonly lastAlert = signal<string | null>(null);
  readonly preview = signal<string | null>(null);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (!(event instanceof NavigationEnd)) return;
      const url = this.router.parseUrl(event.urlAfterRedirects);
      const path = url.root.children['primary']?.segments.map(segment => segment.path).join('/');
      if (path === 'parcels') {
        const id = url.queryParamMap.get('id');
        if (id !== this.map().queryParamMap.get('id')) {
          this.search.set('');
          this.sourceAlert.set(null);
        }
        const alert = this.router.currentNavigation()?.extras.state?.['sourceAlert'];
        if (typeof alert === 'string') {
          this.sourceAlert.set(alert);
          this.lastAlert.set(alert);
        }
        this.map.set(this.router.createUrlTree(['/parcels'], {
          queryParams: { id, day: url.queryParamMap.get('day') },
        }));
        this.returnTo.set(this.map());
      } else if (path === 'alerts') {
        const parcel = url.queryParamMap.get('parcel');
        if (parcel !== this.inbox().queryParamMap.get('parcel')) {
          this.sourceAlert.set(null);
          this.lastAlert.set(null);
          this.preview.set(null);
        }
        this.inbox.set(this.router.createUrlTree(['/alerts'], { queryParams: { parcel } }));
        this.returnTo.set(this.inbox());
      }
    });
  }

  destination(path: string) {
    if (path === '/parcels') return this.map();
    if (path === '/alerts') return this.inbox();
    return this.router.parseUrl(path);
  }
}
