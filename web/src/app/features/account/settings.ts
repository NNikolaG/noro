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
    </ng-template>
    <header class="noro-title">
      <h1>Podešavanja</h1>
      <p>Nalog, izgled aplikacije i paket.</p>
    </header>
    <nav class="noro-tab-list" aria-label="Podešavanja">
      <a routerLink="/account" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Nalog</a>
      <a routerLink="appearance" routerLinkActive="active" ariaCurrentWhenActive="page">Izgled</a>
      <a routerLink="plan" routerLinkActive="active" ariaCurrentWhenActive="page">Paket</a>
    </nav>
    <router-outlet />
  `,
  styles: `
    :host { display: block; max-inline-size: var(--noro-settings-width); margin-inline: auto; }
    /* Naslov je na istoj visini kao na ekranima sa spiskom. */
    header { margin-block: calc(var(--noro-gap-section) - var(--noro-gap-panel)) var(--noro-gap-stack); }
    @media (max-width: 52rem) { header { margin-block-start: calc(var(--noro-gap-panel) - var(--noro-gap-stack)); } }
    nav { margin-block-end: var(--noro-gap-panel); flex-wrap: wrap; }
  `,
})
export class Settings {
  protected readonly workspace = inject(Workspace);
}
