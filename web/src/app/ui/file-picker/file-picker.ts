import { Component, input, model, signal } from '@angular/core';

@Component({
  selector: 'noro-file-picker',
  template: `
    <label class="noro-stack" [class.over]="over() && !disabled()"
      (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)"
      (drop)="drop($event)">
      {{ label() }}
      <span class="noro-caption"><span class="drag">Prevuci datoteku ovde ili je izaberi sa uređaja.<br></span>{{ hint() || accept() }}</span>
      <input type="file" [accept]="accept()" [disabled]="disabled()" #picker
        (change)="choose(picker.files); picker.value = ''">
    </label>
    <div role="status">
      @if (error()) { <span class="noro-field-error">{{ error() }}</span> }
      @if (file(); as selected) {
        <div class="noro-inline">
          {{ selected.name }}
          <button type="button" class="noro-button" [disabled]="disabled()"
            (click)="file.set(null); picker.focus()">Ukloni</button>
        </div>
      }
    </div>
  `,
  styles: `
    label {
      position: relative;
      padding: var(--noro-gap-panel);
      gap: var(--noro-gap-tight);
      border: 1px dashed var(--noro-outline);
      border-radius: var(--noro-panel-radius);
      font: var(--noro-label);
      background: var(--noro-canvas);
    }
    label.over { background: var(--noro-selected); border-color: var(--noro-action); }
    label:focus-within { outline: var(--noro-focus-width) solid var(--noro-focus); }
    label:has(:disabled) { opacity: .55; }
    input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
    input:enabled { cursor: pointer; }
    @media (pointer: coarse) { .drag { display: none; } }
    @media (hover: hover) and (pointer: fine) {
      label:has(:enabled):hover { border-color: var(--noro-action); }
    }
    [role=status] { overflow-wrap: anywhere; }
    [role=status]:not(:empty) { margin-block-start: var(--noro-gap-inline); }
  `,
})
export class FilePicker {
  readonly label = input.required<string>();
  readonly accept = input.required<string>();
  /** Formati i ograničenja rečima; bez njega se prikazuju nastavci iz `accept`. */
  readonly hint = input('');
  readonly disabled = input(false);
  readonly file = model<File | null>(null);
  protected readonly over = signal(false);
  protected readonly error = signal('');

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.over.set(false);
    this.choose(event.dataTransfer?.files);
  }

  protected choose(files?: FileList | null) {
    if (this.disabled() || !files?.length) return;
    const file = files[0];
    const extensions = this.accept().toLowerCase().split(',').map(value => value.trim());
    const valid = extensions.some(ext => ext.startsWith('.') && file.name.toLowerCase().endsWith(ext));
    this.error.set(files.length > 1 ? 'Izaberi samo jedan fajl.' : valid ? '' : 'Format fajla nije podržan.');
    this.file.set(this.error() ? null : file);
  }
}
