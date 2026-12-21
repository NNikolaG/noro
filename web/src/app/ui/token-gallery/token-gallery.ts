import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

import { normalizeSearch } from '../normalize-search';
import { Tooltip } from '../tooltip/tooltip';
import { Icon } from '../icon';

@Component({
  imports: [Icon, FormField, Tooltip],
  selector: 'noro-token-gallery',
  templateUrl: './token-gallery.html',
  styleUrl: './token-gallery.scss',
})
export class TokenGallery {
  private readonly groups = [
    {
      title: 'Semantičke boje',
      kind: 'color',
      samples: [
        { label: 'Pozadina', token: '--noro-canvas' },
        { label: 'Površina', token: '--noro-surface' },
        { label: 'Podaci uz naslov reda', token: '--noro-metadata' },
        { label: 'Tanki razdelnik', token: '--noro-hairline' },
        { label: 'Razdelnik', token: '--noro-divider' },
        { label: 'Ivica kontrole', token: '--noro-outline' },
        { label: 'Ivica pri prelasku pokazivačem', token: '--noro-outline-hover' },
        { label: 'Tekst', token: '--noro-text' },
        { label: 'Pomoćni tekst', token: '--noro-text-muted' },
        { label: 'Akcenat', token: '--noro-action' },
        { label: 'Primarno dugme', token: '--noro-primary' },
        { label: 'Fokus', token: '--noro-focus' },
        { label: 'Uspeh', token: '--noro-success' },
        { label: 'Pozadina uspešne oznake', token: '--noro-success-surface' },
        { label: 'Učitavanje', token: '--noro-skeleton' },
        { label: 'Pozadina prekidača', token: '--noro-switch-track' },
        { label: 'Klizač prekidača', token: '--noro-switch-thumb' },
        { label: 'Pozadina opisa', token: '--noro-tooltip-surface' },
        { label: 'Tekst opisa', token: '--noro-tooltip-text' },
        { label: 'Upozorenje', token: '--noro-warning' },
        { label: 'Izabrana stavka', token: '--noro-row-selected' },
        { label: 'Greška', token: '--noro-error' },
        { label: 'Prelazak pokazivačem', token: '--noro-hover' },
        { label: 'Pozadina segmenata', token: '--noro-segment-track' },
        { label: 'Izabrani segment', token: '--noro-segment-selected' },
        { label: 'Podloga napretka', token: '--noro-progress-track' },
        { label: 'Ispuna napretka', token: '--noro-progress-fill' },
        { label: 'Zaglavlje tabele', token: '--noro-table-heading' },
        { label: 'Red pod pokazivačem', token: '--noro-table-row-hover' },
        { label: 'Pritisak', token: '--noro-pressed' },
        { label: 'Akcenat pri prelasku', token: '--noro-action-hover' },
        { label: 'Pritisnut akcenat', token: '--noro-action-pressed' },
        { label: 'Tekst na akciji', token: '--noro-on-action' },
        { label: 'Zatamnjenje', token: '--noro-overlay' },
      ],
    },
    {
      title: 'Tipografija',
      kind: 'type',
      samples: [
        { label: 'Naslov panela', token: '--noro-panel-title' },
        { label: 'Pomoćni tekst ispod naslova', token: '--noro-caption' },
        { label: 'Pregled parcele', token: '--noro-heading' },
        { label: 'Promena je zabeležena uz prilazni put.', token: '--noro-body' },
        { label: 'Praćenje aktivno', token: '--noro-badge' },
        { label: 'Naziv parcele', token: '--noro-label' },
        { label: 'var(--noro-surface)', token: '--noro-code' },
      ],
    },
    {
      title: 'Razmaci',
      kind: 'space',
      samples: [
        { label: 'Oznaka i polje', token: '--noro-gap-tight' },
        { label: 'Susedna dugmad', token: '--noro-gap-inline' },
        { label: 'Unutar kontrole', token: '--noro-gap-control' },
        { label: 'Redovi obrasca', token: '--noro-gap-stack' },
        { label: 'Unutar panela', token: '--noro-gap-panel' },
        { label: 'Između celina', token: '--noro-gap-section' },
      ],
    },
    {
      title: 'Veličine',
      kind: 'size',
      samples: [
        { label: 'Visina kontrole', token: '--noro-control-height' },
        { label: 'Zbijeni red', token: '--noro-compact-height' },
        { label: 'Ikonica', token: '--noro-icon-size' },
        { label: 'Cilj za dodir', token: '--noro-target-size' },
      ],
    },
    {
      title: 'Senke',
      kind: 'shadow',
      samples: [
        { label: 'Izdignuta površina', token: '--noro-popup-shadow' },
        { label: 'Segment i prečica', token: '--noro-segment-shadow' },
      ],
    },
    {
      title: 'Kretanje',
      kind: 'motion',
      samples: [
        { label: 'Pritisak', token: '--noro-motion-feedback' },
        { label: 'Otvaranje menija', token: '--noro-motion-popup' },
        { label: 'Otvaranje panela', token: '--noro-motion-panel' },
        { label: 'Obrada', token: '--noro-motion-spin' },
        { label: 'Napredak', token: '--noro-motion-progress' },
      ],
    },
    {
      title: 'Radijusi',
      kind: 'radius',
      samples: [
        { label: 'Kontrola', token: '--noro-control-radius' },
        { label: 'Oznaka i prekidač', token: '--noro-pill-radius' },
        { label: 'Panel', token: '--noro-panel-radius' },
      ],
    },
  ] as const;

  private readonly query = signal('');
  protected readonly search = form(this.query);
  protected readonly results = computed(() => {
    const term = normalizeSearch(this.query());
    return this.groups.map(group => ({
      ...group,
      samples: group.samples.filter(sample =>
        normalizeSearch(`${group.title} ${sample.label} var(${sample.token})`).includes(term)
      ),
    })).filter(group => group.samples.length);
  });
  protected readonly count = computed(() =>
    this.results().reduce((sum, group) => sum + group.samples.length, 0)
  );

  private readonly destroyRef = inject(DestroyRef);
  private request = 0;
  private timer?: ReturnType<typeof setTimeout>;
  protected readonly copied = signal('');
  protected readonly failed = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  protected clearFeedback() {
    this.request++;
    clearTimeout(this.timer);
    this.copied.set('');
    this.failed.set('');
  }

  protected async copy(token: string) {
    this.clearFeedback();
    const request = this.request;
    try {
      await navigator.clipboard.writeText(`var(${token})`);
    } catch {
      if (request === this.request) this.failed.set(token);
      return;
    }
    if (request !== this.request || this.destroyRef.destroyed) return;
    this.copied.set(token);
    this.timer = setTimeout(() => this.copied.set(''), 2000);
  }
}
