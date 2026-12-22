import { afterRenderEffect, Component, computed, ElementRef, inject, input, model, output, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Parcel } from '../../core/parcels/parcel';
import { ActionMenu } from '../../ui/action-menu/action-menu';
import { HectaresPipe } from '../../ui/hectares';
import { Icon } from '../../ui/icon';
import { searchMatcher } from '../../ui/normalize-search';

@Component({
  selector: 'noro-parcel-list',
  imports: [ActionMenu, HectaresPipe, Icon, RouterLink],
  templateUrl: './parcel-list.html',
  styleUrl: './parcel-list.scss',
})
export class ParcelList {
  readonly parcels = input.required<readonly Parcel[]>();
  readonly selected = input.required<Parcel>();
  readonly changeIds = input.required<readonly string[]>();
  /** Parcele sa mogućom promenom koja čeka potvrdu; tiša oznaka od upozorenja. */
  readonly candidateIds = input<readonly string[]>([]);
  readonly query = model.required<string>();
  readonly picked = output<void>();
  readonly action = output<{ value: string; id: string }>();

  private readonly rows = viewChildren<ElementRef<HTMLAnchorElement>>('row');
  private readonly common = [
    { value: 'details', label: 'Prikaži detalje' },
    { value: 'alerts', label: 'Upozorenja za parcelu' },
  ];
  protected readonly unpinned = [...this.common, { value: 'pin', label: 'Zakači na vrh' }];
  protected readonly pinned = [...this.common, { value: 'unpin', label: 'Otkači' }];
  protected readonly results = computed(() => {
    const matches = searchMatcher(this.query());
    const found = this.parcels().filter(p => matches([p.name, p.place, p.type].join(' ')));
    const pinned = found.filter(p => p.pinnedAt).sort((a, b) => Date.parse(a.pinnedAt!) - Date.parse(b.pinnedAt!));
    return [...pinned, ...found.filter(p => !p.pinnedAt)];
  });
  protected readonly pinnedCount = computed(() => this.results().filter(p => p.pinnedAt).length);
  /** Parcela koja upravo menja grupu. Premešten red gubi fokus, pa mu se vraća. */
  private moving: string | null = null;

  constructor() {
    const { nativeElement } = inject<ElementRef<HTMLElement>>(ElementRef);
    afterRenderEffect(() => {
      const index = this.results().findIndex(p => p.id === this.moving);
      this.moving = null;
      const { activeElement, body } = nativeElement.ownerDocument;
      if (index >= 0 && activeElement === body) this.rows()[index]?.nativeElement.focus();
    });
  }

  protected choose(value: string, id: string) {
    if (value === 'pin' || value === 'unpin') this.moving = id;
    this.action.emit({ value, id });
  }

  protected fromSearch(event: KeyboardEvent, search: HTMLInputElement) {
    if (event.key === 'ArrowDown') this.focusRow(event, -1, search);
  }

  protected focusRow(event: KeyboardEvent, index: number, search: HTMLInputElement) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const rows = this.rows();
    const targets: Record<string, number> = {
      ArrowUp: index - 1, ArrowDown: Math.min(index + 1, rows.length - 1), Home: 0, End: rows.length - 1,
    };
    if (!Object.hasOwn(targets, event.key) || !rows.length) return;
    event.preventDefault();
    const target = targets[event.key];
    if (target < 0) search.focus();
    else rows[target].nativeElement.focus();
  }

  protected clearSearch(event: Event) {
    if (!this.query()) return;
    event.preventDefault();
    this.query.set('');
  }
}
