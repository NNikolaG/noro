import { Component, computed, input, output } from '@angular/core';

/** Širina u rem jedinicama. Roditelj određuje raspoloživi prostor i čuva izbor. */
@Component({
  selector: 'noro-panel-resizer',
  template: `
    <div class="handle" #handle tabindex="0" role="separator" aria-orientation="vertical"
      [attr.aria-label]="label()" [attr.aria-controls]="controls()"
      [attr.aria-valuemin]="min()" [attr.aria-valuemax]="max()" [attr.aria-valuenow]="width()"
      [attr.aria-valuetext]="width() + ' rem'"
      (keydown)="key($event)" (dblclick)="resized.emit(initial())"
      (pointerdown)="start($event, handle)" (pointermove)="move($event, handle)">
    </div>
    <div class="steps">
      <button type="button" class="noro-button" data-icon-only data-variant="ghost"
        [attr.aria-label]="'Suzi · ' + label()" [disabled]="width() <= min()" (click)="set(width() - 1)">−</button>
      <button type="button" class="noro-button" data-icon-only data-variant="ghost"
        [attr.aria-label]="'Proširi · ' + label()" [disabled]="width() >= max()" (click)="set(width() + 1)">+</button>
    </div>
  `,
  styles: `
    :host { position: relative; flex: none; inline-size: 0; }
    .handle, .steps {
      position: absolute;
      z-index: 1;
      transform: translateX(-50%);
    }
    .handle {
      inset-block: 0;
      inline-size: var(--noro-gap-control);
      @media (pointer: coarse) { inline-size: var(--noro-target-size); }
      touch-action: none;
      cursor: col-resize;
      display: grid;
      justify-items: center;
      &::before {
        content: '';
        inline-size: 1px;
        background: var(--noro-divider);
      }
      &::after {
        content: '';
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        inline-size: var(--noro-gap-tight);
        block-size: var(--noro-target-size);
        background: var(--noro-outline);
        border-radius: var(--noro-pill-radius);
        /* Uz miš se hvataljka pokazuje tek kad zatreba; na dodir je uvek tu. */
        @media (hover: hover) and (pointer: fine) { opacity: 0; transition: opacity var(--noro-motion-feedback); }
      }
    }
    .steps {
      top: calc(50% + var(--noro-gap-panel));
      display: grid;
      background: var(--noro-surface);
      border: 1px solid var(--noro-divider);
      border-radius: var(--noro-control-radius);
      box-shadow: var(--noro-segment-shadow);
      &::before {
        content: '';
        position: absolute;
        inset: calc(-1 * var(--noro-gap-panel)) 0 100%;
      }
    }
    :host(:not(:hover):not(:focus-within)) .steps, .handle:active + .steps { visibility: hidden; }
    /* Kratko zadržavanje, da se dugmad ne pojave kad miš samo pređe preko ivice. */
    :host(:hover:not(:focus-within)) .steps { transition: visibility 0s .3s; }
    :host(:is(:hover, :focus-within)) .handle::after { background: var(--noro-action); opacity: 1; }
  `,
})
export class PanelResizer {
  readonly label = input.required<string>();
  readonly controls = input.required<string>();
  readonly end = input(false);
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  readonly initial = input.required<number>();
  readonly width = input.required<number>();
  readonly resized = output<number>();
  private readonly direction = computed(() => this.end() ? -1 : 1);
  private origin = 0;
  private unit = 1;

  protected set(value: number) {
    const next = Math.max(this.min(), Math.min(this.max(), value));
    if (next !== this.width()) this.resized.emit(next);
  }

  protected key(event: KeyboardEvent) {
    const targets: Record<string, number> = {
      ArrowLeft: this.width() - this.direction(), ArrowRight: this.width() + this.direction(),
      Home: this.min(), End: this.max(), Enter: this.initial(),
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    this.set(targets[event.key]);
  }

  protected start(event: PointerEvent, handle: HTMLElement) {
    if (!event.isPrimary || event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    this.unit = parseFloat(getComputedStyle(handle.ownerDocument.documentElement).fontSize);
    this.origin = event.clientX - this.direction() * this.width() * this.unit;
  }

  protected move(event: PointerEvent, handle: HTMLElement) {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    this.set(Math.round((event.clientX - this.origin) * this.direction() / this.unit * 4) / 4);
  }
}
