import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import { afterRenderEffect, booleanAttribute, Component, computed, input, model, output, signal, viewChild } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

import { Icon } from '../icon';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'noro-select',
  imports: [Combobox, ComboboxPopup, ComboboxWidget, Icon, Listbox, Option, CdkConnectedOverlay],
  templateUrl: './select.html',
  styleUrl: './select.scss',
})
export class Select implements FormValueControl<string> {
  private static nextId = 0;

  readonly label = input.required<string>();
  /** Naziv ostaje samo za čitač ekrana, npr. u redu spiska gde ga određuje kolona. */
  readonly labelHidden = input(false, { transform: booleanAttribute });
  readonly options = input.required<readonly SelectOption[]>();
  readonly value = model('');
  readonly disabled = input(false);
  readonly touch = output<void>();
  protected readonly expanded = signal(false);
  protected readonly triggerId = `noro-select-${Select.nextId++}`;
  protected readonly selected = computed(() => this.options().find(option => option.value === this.value()));
  protected readonly selectedValues = computed(() => this.selected() ? [this.value()] : []);

  private readonly trigger = viewChild.required(Combobox);
  private readonly listbox = viewChild(Listbox);

  constructor() {
    afterRenderEffect(() => this.listbox()?.scrollActiveItemIntoView({ block: 'nearest' }));
  }

  focus(options?: FocusOptions) {
    this.trigger().element.focus(options);
  }

  protected selectValue(values: string[]) {
    if (values.length) {
      this.value.set(values[0]);
    }
  }

  protected closeAfterSelection() {
    this.focus({ preventScroll: true });
    this.expanded.set(false);
  }
}
