import { afterNextRender, afterRenderEffect, Component, ElementRef, inject, Injector, input, viewChildren } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, Scroll } from '@angular/router';
import { filter, take } from 'rxjs';

import type { ParcelAlert } from '../../core/parcels/parcel';
import { Workspace } from '../../core/shell/workspace';
import { DayPipe } from '../../ui/day';
import { HectaresPipe } from '../../ui/hectares';
import { Icon } from '../../ui/icon';
import { Tooltip } from '../../ui/tooltip/tooltip';
import { AlertPreview } from './alert-preview';

/**
 * Redovi upozorenja sa brzim pregledom i kretanjem tastaturom. Pri povratku na ekran vraća fokus na
 * poslednji red. Sadržaj komponente se prikazuje umesto redova kad je spisak prazan.
 */
@Component({
  selector: 'noro-alert-list',
  imports: [AlertPreview, DayPipe, HectaresPipe, Icon, RouterLink, Tooltip],
  templateUrl: './alert-list.html',
  styleUrl: './alert-list.scss',
})
export class AlertList {
  readonly items = input.required<readonly ParcelAlert[]>();
  /** Ime parcele u redu je suvišno kad je spisak sveden na jednu parcelu. */
  readonly showParcel = input(true);

  protected readonly workspace = inject(Workspace);
  protected readonly preview = this.workspace.preview;
  private readonly rows = viewChildren<ElementRef<HTMLAnchorElement>>('row');
  private readonly entries = viewChildren<ElementRef<HTMLLIElement>>('entry');
  private readonly injector = inject(Injector);

  constructor() {
    afterNextRender(() => {
      const index = this.items().findIndex(item => item.id === this.workspace.lastAlert());
      if (index >= 0) this.reveal(index);
    });
    // Ruter može da vrati stranicu na vrh posle prvog iscrtavanja.
    const scroll = toSignal(inject(Router).events.pipe(filter(event => event instanceof Scroll), take(1)));
    afterRenderEffect(() => {
      if (!scroll()) return;
      const index = this.rows().findIndex(row => row.nativeElement === document.activeElement);
      if (index >= 0) this.reveal(index, false);
    });
  }

  protected navigate(event: KeyboardEvent, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Strelice u pregledu pripadaju njegovim kontrolama (izbor odgovora); Escape i dalje zatvara pregled.
    if (event.key !== 'Escape' && (event.target as Element).closest('noro-alert-preview')) return;
    const last = this.items().length - 1;
    const open = this.preview() === this.items()[index].id;
    let target = index;
    switch (event.key) {
      case 'ArrowUp': target = Math.max(0, index - 1); break;
      case 'ArrowDown': target = Math.min(last, index + 1); break;
      case 'Home': target = 0; break;
      case 'End': target = last; break;
      case 'ArrowRight': this.expand(index, true); break;
      case 'ArrowLeft':
      case 'Escape':
        if (!open) return;
        this.expand(index, false);
        this.rows()[index].nativeElement.focus();
        break;
      default: return;
    }
    event.preventDefault();
    if (target === index) return;
    if (open) {
      this.expand(target, true);
      this.rows()[target].nativeElement.focus({ preventScroll: true });
    } else this.reveal(target);
  }

  protected expand(index: number, open: boolean) {
    const id = this.items()[index].id;
    this.preview.set(open ? id : null);
    this.workspace.lastAlert.set(id);
    if (open) {
      afterNextRender(() => {
        if (this.preview() === id) this.reveal(this.items().findIndex(item => item.id === id), false);
      }, { injector: this.injector });
    }
  }

  private reveal(index: number, focus = true) {
    if (focus) this.rows()[index]?.nativeElement.focus({ preventScroll: true });
    this.entries()[index]?.nativeElement.scrollIntoView?.({ block: 'nearest' });
  }
}
