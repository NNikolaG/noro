import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Javne pravne stranice: iste za posetioca i prijavljenog korisnika, bez navigacije aplikacije. */
@Component({
  selector: 'noro-legal-frame',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header>
      <a class="brand" routerLink="/"><i class="noro-mark" aria-hidden="true"></i>Noro</a>
      <nav class="noro-tab-list" aria-label="Pravni dokumenti">
        <a routerLink="/privacy" routerLinkActive="active" ariaCurrentWhenActive="page">Politika privatnosti</a>
        <a routerLink="/terms" routerLinkActive="active" ariaCurrentWhenActive="page">Uslovi korišćenja</a>
      </nav>
    </header>
    <main>
      <p class="noro-alert" data-tone="warning">
        <strong>Ovo je nacrt, a ne konačan tekst.</strong>
        Advokat ga još nije pregledao. Podaci u uglastim zagradama još nisu popunjeni.
      </p>
      <router-outlet />
    </main>
  `,
  styles: `
    :host {
      display: grid;
      align-content: start;
      gap: var(--noro-gap-panel);
      box-sizing: border-box;
      min-block-size: 100dvh;
      padding: var(--noro-gap-panel) max(var(--noro-gap-stack), (100% - var(--noro-document-width)) / 2) var(--noro-gap-section);
      background: var(--noro-canvas);
    }
    header { display: grid; gap: var(--noro-gap-stack); }
    main { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--noro-gap-panel); }
    router-outlet { display: none; }
    nav { margin: 0; flex-wrap: wrap; }
    .noro-alert { margin: 0; }
    .brand {
      display: flex;
      align-items: center;
      justify-self: start;
      gap: var(--noro-gap-inline);
      color: inherit;
      font: var(--noro-panel-title);
      text-decoration: none;
    }
  `,
})
export class LegalFrame {}
