import { Component, computed, inject, input, output } from '@angular/core';

import { Auth } from '../../core/auth/auth';
import { EmailReminder } from '../../core/auth/email-reminder';
import { PlanStore } from '../../core/billing/plan-store';
import type { Parcel } from '../../core/parcels/parcel';
import { HectaresPipe } from '../../ui/hectares';
import { formatDays } from '../../ui/plural';

/** Svojstva parcele, po jedno u redu. Radnja stoji u redu svojstva koje menja. */
@Component({
  selector: 'noro-parcel-properties',
  imports: [EmailReminder, HectaresPipe],
  template: `
    <dl>
      <div>
        <dt>Praćenje</dt>
        <dd>
          @if (parcel().pausedBy) {
            <span class="noro-badge">Pauzirano</span>
          } @else {
            <span class="noro-badge" data-tone="success">Aktivno</span>
          }
          <button type="button" class="noro-button" data-variant="ghost" [attr.aria-disabled]="switching()"
            (click)="monitoring.emit()">{{ parcel().pausedBy ? 'Nastavi' : 'Pauziraj' }}<span class="visually-hidden"> praćenje</span></button>
        </dd>
        @if (parcel().pausedBy === 'plan') {
          <dd class="noro-caption">Ne staje u paket. Ako pauziraš drugu parcelu i oslobodiš dovoljno mesta, možeš da nastaviš praćenje ove parcele.</dd>
        }
        @if (parcel().limited) {
          <dd class="noro-caption">Mala ili uska parcela. Vide se samo promene na celoj parceli.</dd>
        }
      </div>
      @if (parcel().pausedBy === null) {
        @if (interval(); as value) { <div><dt>Novi snimci</dt><dd>{{ value }}</dd></div> }
        @if (user(); as account) {
          <div>
            <dt>Javljamo na</dt>
            @if (account.email_verified) { <dd class="email" [title]="account.email">{{ account.email }}</dd> }
            @else { <dd class="wide"><noro-email-reminder /></dd> }
          </div>
        }
      }
      @if (parcel().place) { <div><dt>Mesto</dt><dd>{{ parcel().place }}</dd></div> }
      <div><dt>Tip zemljišta</dt><dd>{{ parcel().type }}</dd></div>
      <div><dt>Površina</dt><dd>{{ parcel().area | hectares }}</dd></div>
      @if (boundary() === 'editable') {
        <div>
          <dt>Granica</dt>
          <dd><button type="button" class="noro-button" data-variant="ghost" (click)="edit.emit()">Uredi<span class="visually-hidden"> granicu</span></button></dd>
        </div>
      } @else if (boundary() === 'complex') {
        <div>
          <dt>Granica</dt>
          <dd class="noro-caption">Ima više delova ili unutrašnji prsten i za sada ne može da se menja na mapi.</dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host { display: block; font: var(--noro-label); }
    dl { margin: 0; }
    div {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--noro-gap-control);
      min-block-size: var(--noro-control-height);
    }
    dt { color: var(--noro-metadata); }
    dd {
      display: flex;
      align-items: center;
      gap: var(--noro-gap-tight);
      min-inline-size: 0;
      margin-inline: auto 0;
      font-variant-numeric: tabular-nums;
    }
    .noro-caption, .wide { flex-basis: 100%; padding-block-end: var(--noro-gap-inline); }
    .email { display: block; flex: 1; text-align: end; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* Tekst dugmeta se poravnava sa vrednostima, a podloga pri prelasku izlazi iz reda. */
    dd > button { padding-inline: var(--noro-gap-inline); margin-inline-end: calc(-1px - var(--noro-gap-inline)); color: var(--noro-action); }
  `,
})
export class ParcelProperties {
  private readonly plan = inject(PlanStore);
  protected readonly user = inject(Auth).user;
  readonly parcel = input.required<Parcel>();
  readonly switching = input(false);
  /** null dok se granica već uređuje ili mapa nije spremna. */
  readonly boundary = input<'editable' | 'complex' | null>(null);
  readonly monitoring = output<void>();
  readonly edit = output<void>();
  protected readonly interval = computed(() => {
    const days = this.plan.current()?.intervalDays;
    if (days === undefined) return null;
    return days === 7 ? 'jednom nedeljno' : days === 1 ? 'svakog dana' : `na ${formatDays(days)}`;
  });
}
