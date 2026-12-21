import { Component, computed, ElementRef, inject, input, linkedSignal, signal, viewChildren } from '@angular/core';

import type { AlertFeedback, ParcelAlert } from '../../core/parcels/parcel';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { HectaresPipe } from '../../ui/hectares';
import { frame, outerRings } from '../../core/parcels/sketch';

const percent = new Intl.NumberFormat('sr-Latn', { style: 'percent', maximumSignificantDigits: 2 });

@Component({
  selector: 'noro-alert-preview',
  imports: [HectaresPipe],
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
      <fieldset class="noro-radio-group" [disabled]="saving()">
        <legend>{{ item().status === 'confirmed' ? 'Da li je upozorenje tačno?' : 'Da li se na parceli nešto promenilo?' }}</legend>
        <div class="noro-segments">
          @for (option of answers(); track option.value) {
            <label>
              <input #option type="radio" [name]="'feedback-' + item().id" [value]="option.value"
                [checked]="choice() === option.value" (change)="answer(option.value)">
              {{ option.label }}
            </label>
          }
        </div>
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
      :host > div > div { grid-column: 2; }
      :host:not(:has(svg)) > div > div, fieldset { grid-column: 1 / -1; }
    }
    .noro-segments label { flex: auto; }
    .change { stroke: var(--noro-warning); fill: var(--noro-warning); }
    .change.quiet { stroke: var(--noro-metadata); fill: none; stroke-dasharray: 3 2; }
    :host > div { flex: 1; min-inline-size: 0; }
    .share { margin-block-start: var(--noro-gap-inline); }
    fieldset { margin-block-start: var(--noro-gap-stack); max-inline-size: var(--noro-dialog-width); }
  `,
})
export class AlertPreview {
  private readonly store = inject(ParcelsStore);
  readonly item = input.required<ParcelAlert>();
  /** Kod moguće promene korisnik ne ocenjuje upozorenje, nego kaže da li se nešto promenilo. */
  protected readonly answers = computed<readonly { value: AlertFeedback; label: string }[]>(() => {
    const confirmed = this.item().status === 'confirmed';
    return [
      { value: 'confirmed', label: confirmed ? 'Tačno' : 'Da' },
      { value: 'false_alarm', label: confirmed ? 'Lažna uzbuna' : 'Ne' },
      { value: 'own_activity', label: 'Moja seča' },
    ];
  });
  /** Izbor se vidi odmah; ako čuvanje ne uspe, vraća se sačuvani odgovor (grešku prikazuje problemInterceptor). */
  protected readonly choice = linkedSignal(() => this.item().feedback);
  protected readonly saving = signal(false);
  private readonly options = viewChildren<ElementRef<HTMLInputElement>>('option');

  protected answer(feedback: AlertFeedback) {
    const { id } = this.item();
    this.choice.set(feedback);
    this.saving.set(true);
    this.store.answer(id, feedback).subscribe({
      next: () => this.saving.set(false),
      error: () => {
        const saved = this.item().feedback;
        this.saving.set(false);
        this.choice.set(saved);
        // Ako se izbor vrati na istu vrednost, vezivanje ne menja DOM, pa se dugme vraća ručno.
        for (const { nativeElement } of this.options()) nativeElement.checked = nativeElement.value === saved;
      },
    });
  }

  protected readonly stale = computed(() => Date.parse(this.item().createdAt) < Date.parse(this.item().parcel.geometryUpdatedAt));
  protected readonly share = computed(() => {
    const { area, parcel } = this.item();
    return area !== null && parcel.area > 0 ? percent.format(area / parcel.area) : null;
  });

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
