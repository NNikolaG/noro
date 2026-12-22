import { Component, input } from '@angular/core';
import { type FieldTree, FormField, type LogicFn, maxLength, required, type SchemaPath } from '@angular/forms/signals';

import { type LandType, landTypeOptions } from '../../core/parcels/parcel';
import { FieldFeedback } from '../../ui/field-feedback';

/** Pravila imena parcele iz ugovora, ista za crtanje i uvoz. */
export function parcelNameRules(path: SchemaPath<string>, when?: LogicFn<string, boolean>) {
  required(path, { message: 'Unesi ime parcele.', ...when && { when } });
  maxLength(path, 100, { message: 'Ime može imati najviše 100 znakova.' });
}

/** Ime i vrsta zemljišta jedne nove parcele. */
@Component({
  selector: 'noro-parcel-fields',
  imports: [FieldFeedback, FormField],
  template: `
    <div class="noro-field">
      <label for="parcel-name">Ime parcele</label>
      <input id="parcel-name" class="noro-input" autocomplete="off" [formField]="name()" #field="noroField">
      <span class="noro-field-error" [id]="field.errorId">{{ field.message() }}</span>
    </div>
    <fieldset class="noro-radio-group">
      <legend>Šta je na njoj?</legend>
      <div class="noro-segments" data-fit="content">
        @for (type of landTypes; track type.value) {
          <label><input type="radio" [value]="type.value" [formField]="landType()"> {{ type.label }}</label>
        }
      </div>
    </fieldset>
  `,
  styles: ':host { display: contents; }',
})
export class ParcelFields {
  readonly name = input.required<FieldTree<string>>();
  readonly landType = input.required<FieldTree<LandType>>();
  protected readonly landTypes = landTypeOptions;
}
