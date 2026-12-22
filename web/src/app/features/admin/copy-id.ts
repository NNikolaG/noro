import { Clipboard } from '@angular/cdk/clipboard';
import { Component, inject, input, signal } from '@angular/core';
import { Icon } from '../../ui/icon';

/** Oznaka u jednom redu koja se klikom kopira; cela je dostupna u opisu i čitaču ekrana. */
@Component({
  selector: 'noro-copy-id',
  imports: [Icon],
  template: `
    <button type="button" [title]="value()" [attr.aria-label]="'Kopiraj ' + label() + ' ' + value()" (click)="copy()">
      <span>{{ value() }}</span><noro-icon [name]="copied() ? 'check' : 'copy'" />
    </button>
    <span class="visually-hidden" aria-live="polite">{{ copied() ? 'Kopirano' : '' }}</span>
  `,
  styles: `
    :host { display: block; min-inline-size: 0; }
    button {
      display: flex;
      align-items: center;
      gap: var(--noro-gap-inline);
      max-inline-size: 100%;
      padding: 0;
      border: 0;
      background: none;
      color: var(--noro-text);
      font: var(--noro-code);
      cursor: pointer;
    }
    button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    noro-icon { flex: none; color: var(--noro-metadata); }
    @media (hover: hover) and (pointer: fine) { button:hover noro-icon { color: var(--noro-text); } }
  `,
})
export class CopyId {
  readonly value = input.required<string>();
  readonly label = input('ID');
  private readonly clipboard = inject(Clipboard);
  protected readonly copied = signal(false);

  protected copy() {
    if (!this.clipboard.copy(this.value())) return;
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1500);
  }
}
