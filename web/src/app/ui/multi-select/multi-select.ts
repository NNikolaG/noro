import { Listbox, Option } from '@angular/aria/listbox';
import { Component, computed, input, model, output } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { Icon } from '../icon';
import type { SelectOption } from '../select/select';

@Component({
  selector: 'noro-multi-select',
  imports: [Icon, Listbox, Option],
  template: `
    <label class="field">
      {{ label() }}
      <button #trigger type="button" class="noro-select" [disabled]="disabled()" aria-haspopup="listbox"
        [attr.aria-label]="label() + ' ' + summary()"
        [popoverTargetElement]="panel">
        <span>{{ summary() }}</span>
        <noro-icon name="down" class="chevron" />
      </button>
    </label>
    <div #panel popover="auto" class="noro-popover"
      (focusout)="leave($event, panel, trigger)" (toggle)="!panel.matches(':popover-open') && touch.emit()">
      <!-- eslint-disable-next-line @angular-eslint/template/no-autofocus -- Fokus prelazi na listu tek kad korisnik otvori popover. -->
      <div #list ngListbox multi selectionMode="explicit" focusMode="activedescendant" autofocus
        [(value)]="value" [disabled]="disabled()" [attr.aria-label]="label()">
        @for (option of options(); track option.value) {
          <div ngOption [value]="option.value" [label]="option.label">
            {{ option.label }} <noro-icon name="check" class="check" />
          </div>
        }
      </div>
      <button type="button" class="noro-button" data-variant="ghost"
        [disabled]="!value().length || disabled()" (click)="value.set([]); list.focus()">Očisti izbor</button>
    </div>
  `,
  styleUrls: ['../select/select.scss', './multi-select.scss'],
})
export class MultiSelect implements FormValueControl<string[]> {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly placeholder = input('Izaberite');
  readonly value = model<string[]>([]);
  readonly disabled = input(false);
  readonly touch = output<void>();

  protected leave(event: FocusEvent, panel: HTMLElement, trigger: HTMLButtonElement) {
    const next = event.relatedTarget;
    if (next instanceof Node && next !== trigger && !panel.contains(next)) panel.hidePopover();
  }

  protected readonly summary = computed(() => {
    const values = this.value();
    if (!values.length) return this.placeholder();
    if (values.length === 1) return this.options().find(item => item.value === values[0])?.label;
    return 'Izabrano: ' + values.length;
  });
}
