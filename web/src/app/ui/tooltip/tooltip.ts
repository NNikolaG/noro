import { CdkConnectedOverlay, type ConnectedPosition } from '@angular/cdk/overlay';
import { Component, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';

@Component({
  selector: 'button[noroTooltip]',
  imports: [CdkConnectedOverlay],
  template: `
    <ng-content />
    <ng-template [cdkConnectedOverlay]="{origin, positions, usePopover: 'inline', push: true, viewportMargin: 8}"
      [cdkConnectedOverlayOpen]="visible()" (detach)="hide()" (overlayOutsideClick)="hide()">
      <div role="tooltip" [class.instant]="instant()" (pointerenter)="show()" (pointerleave)="leave()">
        {{ noroTooltip() }}
        @if (noroTooltipShortcut(); as shortcut) { <kbd aria-hidden="true">{{ shortcut }}</kbd> }
      </div>
    </ng-template>
  `,
  styleUrl: './tooltip.scss',
  host: {
    '[attr.aria-label]': 'noroTooltip()',
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'leave()',
    '(focus)': 'focus()',
    '(blur)': 'hide()',
    '(click)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
})
export class Tooltip {
  private static current?: Tooltip;
  private static lastClosed = 0;
  private timer?: ReturnType<typeof setTimeout>;

  readonly noroTooltip = input.required<string>();
  /** Prečica koja se prikazuje uz opis; za čitače ekrana ide kroz aria-keyshortcuts na dugmetu. */
  readonly noroTooltipShortcut = input<string>();
  protected readonly origin = inject<ElementRef<HTMLButtonElement>>(ElementRef);
  protected readonly visible = signal(false);
  /** Prvi opis se blago pojavi; sledeći u nizu i opis na fokus tastature stižu odmah. */
  protected readonly instant = signal(false);
  protected readonly positions: ConnectedPosition[] = [
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom' },
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' },
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => this.hide());
  }

  protected focus() {
    if (this.origin.nativeElement.matches(':focus-visible')) this.show(true);
  }

  protected enter(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    clearTimeout(this.timer);
    if (Tooltip.current || Date.now() - Tooltip.lastClosed < 300) this.show(true);
    else this.timer = setTimeout(() => this.show(), 400);
  }

  protected leave() {
    clearTimeout(this.timer);
    if (this.visible() && !this.origin.nativeElement.matches(':focus-visible')) {
      this.timer = setTimeout(() => this.hide(), 100);
    }
  }

  protected show(instant = false) {
    clearTimeout(this.timer);
    if (!this.visible()) this.instant.set(instant);
    if (this.origin.nativeElement.getAttribute('aria-expanded') === 'true') return;
    if (Tooltip.current !== this) Tooltip.current?.hide();
    Tooltip.current = this;
    this.visible.set(true);
  }

  protected hide() {
    clearTimeout(this.timer);
    if (Tooltip.current === this) {
      Tooltip.current = undefined;
      Tooltip.lastClosed = Date.now();
      this.visible.set(false);
    }
  }
}
