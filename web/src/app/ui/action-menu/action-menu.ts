import { Menu, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { Component, input, output, signal, viewChild } from '@angular/core';
import { Tooltip } from '../tooltip/tooltip';
import { Icon, type IconName } from '../icon';

export interface MenuAction {
  readonly value: string;
  readonly label: string;
}

@Component({
  imports: [Icon, Menu, MenuItem, MenuTrigger, Tooltip],
  selector: 'noro-action-menu',
  styleUrl: './action-menu.scss',
  template: `
    <button type="button" class="noro-button" [attr.data-variant]="variant()" data-icon-only
      (pointerdown)="point.set(null)" (keydown)="point.set(null)"
      (keydown.shift.f10)="$event.preventDefault(); trigger.open()"
      ngMenuTrigger #trigger="ngMenuTrigger" [menu]="menu" [noroTooltip]="label()">
      <noro-icon [name]="icon()" />
    </button>
    <div ngMenu #menu="ngMenu" class="noro-menu" [class.context]="point()"
      [style.--context-x.px]="point()?.x" [style.--context-y.px]="point()?.y"
      [attr.aria-label]="label()" (itemSelected)="$event && selected.emit($event)">
      @for (action of actions(); track action.value) {
        <div ngMenuItem class="noro-menu-item" [value]="action.value" [searchTerm]="action.label">{{ action.label }}</div>
      }
    </div>
  `,
})
export class ActionMenu {
  private readonly trigger = viewChild.required(MenuTrigger);
  protected readonly point = signal<{ x: number; y: number } | null>(null);

  readonly label = input.required<string>();
  readonly icon = input<IconName>('dots');
  readonly variant = input<'ghost' | 'outline'>('ghost');
  readonly actions = input.required<readonly MenuAction[]>();
  readonly selected = output<string>();

  openContext(event: Event) {
    const pointer = event instanceof MouseEvent && event.button === 2;
    if (pointer && event.shiftKey) return;
    event.preventDefault();
    this.point.set(pointer ? { x: event.clientX, y: event.clientY } : null);
    this.trigger().open();
  }
}
