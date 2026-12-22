import { Component, computed, input } from '@angular/core';

import { AlertAnswer, alertAnswers, type AnswerOption } from '../../core/parcels/alert-answer';
import { OpticalPause } from '../../core/parcels/optical-pause';
import { changeShare, isStale } from '../../core/parcels/alert-change';
import type { ParcelAlert } from '../../core/parcels/parcel';
import { HectaresPipe } from '../../ui/hectares';
import { frame, outerRings } from '../../core/parcels/sketch';

@Component({
  selector: 'noro-alert-preview',
  imports: [AlertAnswer, HectaresPipe, OpticalPause],
  template: `
    @let parcel = item().parcel;
    @if (sketch(); as shape) {
      <svg viewBox="0 0 100 100" role="img" [attr.aria-label]="'Položaj promene · ' + item().location">
        <path [attr.d]="shape.boundary" />
        <path class="change" [class.quiet]="item().status !== 'confirmed'" [attr.d]="shape.change" />
      </svg>
    }
    <div>
      <div>{{ parcel.name }}@if (parcel.place) { · {{ parcel.place }} }</div>
      <div class="noro-caption">{{ parcel.type }} · {{ parcel.area | hectares }}</div>
      @if (item().status === 'candidate') {
        <div class="share">Satelit je video moguću promenu. Proveravamo je sledećim snimkom i javićemo ti ako se potvrdi.</div>
      } @else if (item().status === 'dismissed') {
        <div class="share">Sledeći snimak nije potvrdio promenu.</div>
      }
      @if (stale()) {
        <div class="share">Upozorenje se odnosi na prethodnu granicu.</div>
      } @else if (share(); as value) {
        <div class="share">Promena na {{ value }} parcele</div>
      } @else if (!item().zone) {
        <div class="share">Parcela se promenila, ali mesto promene još nije izmereno.</div>
      }
      @if (!parcel.pausedBy) { <noro-optical-pause class="share" [until]="[item().opticalUntil]" /> }
      <fieldset [noroAlertAnswer]="item().id" [feedback]="item().feedback" [options]="answers()">
        <legend>{{ item().status === 'confirmed' ? 'Da li je upozorenje tačno?' : 'Da li se na parceli nešto promenilo?' }}</legend>
      </fieldset>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--noro-gap-stack);
      padding: var(--noro-gap-inline) var(--noro-gap-control) var(--noro-gap-stack);
      font: var(--noro-label);
      overflow-wrap: anywhere;
    }
    svg {
      width: 6rem;
      flex: none;
      stroke: var(--noro-metadata);
      fill: var(--noro-row-selected);
      stroke-width: 1.5;
      stroke-linejoin: round;
    }
    @container (max-width: 30rem) {
      :host { display: grid; grid-template-columns: auto 1fr; gap: var(--noro-gap-inline) var(--noro-gap-stack); }
      :host > div { display: contents; }
      svg { grid-row: 1 / span 3; }
      :host > div > :is(div, noro-optical-pause) { grid-column: 2; }
      :host:not(:has(svg)) > div > :is(div, noro-optical-pause), fieldset { grid-column: 1 / -1; }
    }
    .change { stroke: var(--noro-warning); fill: var(--noro-warning); }
    .change.quiet { stroke: var(--noro-metadata); fill: none; stroke-dasharray: 3 2; }
    :host > div { flex: 1; min-inline-size: 0; }
    .share { margin-block-start: var(--noro-gap-inline); }
    fieldset { margin-block-start: var(--noro-gap-stack); max-inline-size: var(--noro-dialog-width); }
  `,
})
export class AlertPreview {
  readonly item = input.required<ParcelAlert>();
  /** Kod moguće promene korisnik ne ocenjuje upozorenje, nego kaže da li se nešto promenilo. */
  protected readonly answers = computed<readonly AnswerOption[]>(() => this.item().status === 'confirmed' ? alertAnswers : [
    { value: 'confirmed', label: 'Da' },
    { value: 'false_alarm', label: 'Ne' },
    { value: 'own_activity', label: 'Moja seča' },
  ]);
  protected readonly stale = computed(() => isStale(this.item()));
  protected readonly share = computed(() => changeShare(this.item()));

  protected readonly sketch = computed(() => {
    const { zone, parcel } = this.item();
    if (this.stale() || !zone) return null;
    const boundary = outerRings(parcel.boundary);
    const change = outerRings(zone);
    // Obe konture dele isti okvir, sa severom na vrhu.
    const project = frame([...boundary, ...change], 90);
    if (!project || !change.flat().length || !boundary.flat().length) return null;
    return { boundary: project(boundary), change: project(change) };
  });
}
