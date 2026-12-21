import { Component, computed, ElementRef, inject, input, output, signal, viewChildren } from '@angular/core';

import { Auth } from '../../core/auth/auth';
import { EmailReminder } from '../../core/auth/email-reminder';
import { PlanStore } from '../../core/billing/plan-store';
import type { AlertFeedback, EarlierChange, Parcel, ParcelCheck } from '../../core/parcels/parcel';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { formatDay } from '../../ui/day';
import { HectaresPipe } from '../../ui/hectares';
import { Icon, type IconName } from '../../ui/icon';
import { SatelliteSource } from '../../ui/satellite-source';
import { type CheckState, checkTitles } from './check-state';

const checkIcons: Readonly<Record<CheckState, IconName>> = {
  paused: 'pause', waiting: 'satellite', late: 'pending', outdated: 'pending', insufficient: 'info',
  earlier: 'warning', clear: 'checkedCircle', reviewed: 'checkedCircle',
};

function imagesWord(count: number) {
  const last = count % 10;
  const teen = count % 100 >= 11 && count % 100 <= 14;
  return last === 1 && !teen ? 'upotrebljiv snimak' : last >= 2 && last <= 4 && !teen ? 'upotrebljiva snimka' : 'upotrebljivih snimaka';
}

/** Prvi pregled parcele: šta je pregledano, šta je nađeno i kad se javljamo. */
@Component({
  selector: 'noro-parcel-check',
  imports: [EmailReminder, HectaresPipe, Icon, SatelliteSource],
  template: `
    <h2 id="check-title"><noro-icon [name]="icons[state()]" [attr.data-state]="state()" /><span>{{ titles[state()] }}</span></h2>
    @if (state() === 'earlier') {
      @for (change of check().earlier; track change.id) {
        <fieldset class="noro-radio-group" [disabled]="saving() === change.id">
          <legend>
            {{ period(change) }} {{ change.kind === 'vegetation_loss' ? 'na parceli je nestao deo rastinja.' : 'parcela se promenila.' }}
            @if (change.area !== null) { {{ change.location }}, oko {{ change.area | hectares }}. }
            Da li znaš za to?
          </legend>
          <div class="noro-segments">
            @for (option of answers; track option.value) {
              <label>
                <input #option type="radio" [name]="'earlier-' + change.id" [value]="option.value"
                  [checked]="chosen(change) === option.value" (change)="answer(change, option.value)">
                {{ option.label }}
              </label>
            }
          </div>
        </fieldset>
      }
      @if (parcel().landType !== 'forest') {
        <p class="noro-caption">Pravila su proverena na šumi. Na drugom zemljištu žetva ili košenje mogu da izgledaju kao promena.</p>
      }
    }
    @switch (state()) {
      @case ('waiting') {
        <p>Preuzimamo satelitske snimke iz prethodnih godina. Ne moraš da čekaš{{ emails() ? ', javićemo ti emailom.' : ', rezultat će biti ovde.' }}</p>
      }
      @case ('late') { <p>Parcela je sačuvana i pregled se nastavlja sam.{{ emails() ? ' Javićemo ti emailom.' : '' }}</p> }
      @case ('paused') { <p>Praćenje je pauzirano. Nastavi praćenje da bismo pregledali parcelu.</p> }
      @case ('outdated') { <p>Granica je izmenjena posle poslednjeg pregleda, pa raniji rezultat za nju ne važi.</p> }
      @case ('insufficient') {
        <p>Pregled je završen, ali nema dovoljno upotrebljivih snimaka za poređenje sa prethodnim godinama. Oblaci često zaklone parcelu.</p>
      }
      @default {
        <p>
          {{ summary() }} Ne vidimo pojedinačna stabla ni male proredne seče.
        </p>
      }
    }
    @if (parcel().pausedBy === null) {
      <dl>
        @if (plan.current(); as item) {
          <dt>Kad se javljamo</dt>
          <dd>Nove snimke tražimo {{ interval(item.intervalDays) }}. Upozorenje obično stiže nekoliko dana posle promene, ne istog trenutka.</dd>
        }
        <dt>Kako</dt>
        <dd>
          @if (verified()) { Emailom na {{ email() }}. } @else { <noro-email-reminder /> }
        </dd>
      </dl>
    }
    @if (days().length) { <noro-satellite-source [days]="days()" /> }
  `,
  styles: `
    :host { display: grid; gap: var(--noro-gap-inline); font: var(--noro-label); overflow-wrap: anywhere; }
    /* Pitanje vlasniku je najvažnije na kartici, pa nije tiho kao ostali nazivi grupa. */
    legend { color: var(--noro-text); font: var(--noro-control); margin-block-end: var(--noro-gap-inline); }
    h2 { display: flex; align-items: flex-start; gap: var(--noro-gap-inline); margin: 0; font: var(--noro-panel-title); }
    h2 noro-icon { flex: none; margin-block-start: .125rem; color: var(--noro-metadata); }
    h2 noro-icon:is([data-state=waiting], [data-state=clear], [data-state=reviewed]) { color: var(--noro-action); }
    h2 noro-icon[data-state=earlier] { color: var(--noro-warning); }
    p, dl, dd { margin: 0; }
    dt { color: var(--noro-metadata); }
    dd + dt { margin-block-start: var(--noro-gap-inline); }
    .noro-segments label { flex: auto; }
  `,
  host: { role: 'group', 'aria-labelledby': 'check-title' },
})
export class ParcelCheckCard {
  private readonly store = inject(ParcelsStore);
  private readonly user = inject(Auth).user;
  protected readonly plan = inject(PlanStore);
  readonly parcel = input.required<Parcel>();
  readonly check = input.required<ParcelCheck>();
  readonly state = input.required<CheckState>();
  /** Odgovor je sačuvan; roditelj drži pregled parcele. */
  readonly answered = output<EarlierChange>();
  protected readonly titles = checkTitles;
  protected readonly icons = checkIcons;
  protected readonly answers: readonly { value: AlertFeedback; label: string }[] = [
    { value: 'own_activity', label: 'Moja seča' },
    { value: 'confirmed', label: 'Nisam znao' },
    { value: 'false_alarm', label: 'Nije tačno' },
  ];
  protected readonly summary = computed(() => {
    const { images, lastImage, comparedFrom } = this.check();
    // Datum sa godinom već ima tačku na kraju.
    const until = (day: string) => formatDay(day, 'until').replace(/\.$/, '') + '.';
    return `Pregledali smo ${images} ${imagesWord(images)}` + (lastImage ? `, poslednji od ${until(lastImage)}` : '.')
      + (comparedFrom ? ` Poređenje važi za period od ${until(comparedFrom)}` : '');
  });
  protected readonly email = computed(() => this.user()?.email);
  protected readonly verified = computed(() => this.user()?.email_verified === true);
  /** Mejl o prvom pregledu ide jednom po nalogu, na potvrđenu adresu; za kasnije parcele ga ne obećavamo. */
  protected readonly emails = computed(() => this.verified() && this.store.all().length === 1);
  protected readonly days = computed(() => {
    const { firstImage, lastImage } = this.check();
    return [firstImage, lastImage].filter(day => day !== null);
  });
  /** Izbor se vidi odmah; ako čuvanje ne uspe, vraća se sačuvani odgovor. */
  private readonly choice = signal<{ id: string; feedback: AlertFeedback } | null>(null);
  protected readonly saving = signal<string | null>(null);

  private readonly options = viewChildren<ElementRef<HTMLInputElement>>('option');

  protected chosen(change: EarlierChange) {
    const choice = this.choice();
    return choice?.id === change.id ? choice.feedback : change.feedback;
  }

  protected answer(change: EarlierChange, feedback: AlertFeedback) {
    this.choice.set({ id: change.id, feedback });
    this.saving.set(change.id);
    this.store.answer(change.id, feedback).subscribe({
      next: saved => {
        this.saving.set(null);
        this.choice.set(null);
        this.answered.emit({ ...change, feedback: saved.feedback });
      },
      // Grešku prikazuje problemInterceptor.
      error: () => {
        this.saving.set(null);
        this.choice.set(null);
        // Vraćanje na istu vrednost ne menja vezivanje, pa se dugmad vraćaju ručno.
        for (const { nativeElement } of this.options()) {
          if (nativeElement.name === `earlier-${change.id}`) nativeElement.checked = nativeElement.value === change.feedback;
        }
      },
    });
  }

  /** „Između 3. i 13. avgusta 2025.”; bez čistog snimka pre promene zna se samo do kada se desila. */
  protected period({ from, to }: EarlierChange) {
    if (from === to) return `Do ${formatDay(to, 'until')}`;
    const start = from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))}.` : formatDay(from, 'until');
    return `Između ${start} i ${formatDay(to, 'until')}`;
  }

  protected interval(days: number) {
    return days === 7 ? 'jednom nedeljno' : days === 1 ? 'svakog dana' : `na ${days} ${days % 10 === 1 && days % 100 !== 11 ? 'dan' : 'dana'}`;
  }
}
