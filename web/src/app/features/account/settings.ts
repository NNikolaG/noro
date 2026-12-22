import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { Workspace } from '../../core/shell/workspace';
import { Icon } from '../../ui/icon';

@Component({
  selector: 'noro-settings',
  imports: [PageToolbarContent, RouterLink, RouterLinkActive, RouterOutlet, Icon],
  template: `
    <ng-template noroPageToolbar>
      <a class="noro-button" data-icon-only data-variant="ghost" [routerLink]="workspace.returnTo()"
        aria-label="Nazad u radni prostor"><noro-icon name="back" /></a>
      <h1>Podešavanja</h1>
    </ng-template>
    <nav class="noro-tab-list" aria-label="Podešavanja">
      <a routerLink="/account" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Nalog</a>
      <a routerLink="appearance" routerLinkActive="active" ariaCurrentWhenActive="page">Izgled</a>
      <a routerLink="plan" routerLinkActive="active" ariaCurrentWhenActive="page">Paket</a>
    </nav>
    <router-outlet />
  `,
  styles: `
    :host { display: block; max-inline-size: var(--noro-settings-width); margin-inline: auto; }
    h1 { margin: 0; font: var(--noro-panel-title); }
    nav { margin-block-end: var(--noro-gap-panel); flex-wrap: wrap; }
  `,
})
export class Settings {
  protected readonly workspace = inject(Workspace);
}
