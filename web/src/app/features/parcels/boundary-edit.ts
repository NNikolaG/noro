import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';

import { ParcelsStore } from '../../core/parcels/parcels-store';
import { outerRings } from '../../core/parcels/sketch';
import type { Point } from '../../ui/parcel-map/map-data';
import { BoundaryDraft } from './boundary';
import { ParcelView } from './parcel-view';

/** Izmena granice izabrane parcele na mapi: nacrt, tačke i čuvanje. Izbor druge parcele odbacuje nacrt. */
@Injectable()
export class BoundaryEdit {
  private readonly store = inject(ParcelsStore);
  private readonly selected = inject(ParcelView).selected;

  readonly draft = linkedSignal<string | undefined, BoundaryDraft | null>({
    source: computed(() => this.selected()?.id), computation: () => null,
  });
  readonly saving = signal(false);
  /** Uređivač čuva jedan spoljni prsten. Ostali delovi i unutrašnji prstenovi bi se izgubili. */
  readonly editable = computed(() => {
    const polygons = this.selected()?.boundary.coordinates;
    return polygons?.length === 1 && polygons[0].length === 1;
  });

  start() {
    const parcel = this.selected();
    if (parcel && this.editable()) this.draft.set(new BoundaryDraft(outerRings(parcel.boundary)[0]));
  }

  cancel() {
    this.draft.set(null);
  }

  // Dok se granica čuva, mapa ne sme da menja nacrt koji je već poslat.
  move(index: number, point: Point) {
    if (!this.saving()) this.draft()?.move(index, point);
  }

  place(point: Point) {
    if (!this.saving()) this.draft()?.place(point);
  }

  choose(index: number) {
    if (!this.saving()) this.draft()?.active.update(active => active === index ? null : index);
  }

  save() {
    const draft = this.draft();
    const result = draft?.result();
    const id = this.selected()?.id;
    if (!result || !id || this.saving()) return;
    this.saving.set(true);
    this.store.saveBoundary(id, result.boundary).subscribe({
      next: () => {
        this.saving.set(false);
        if (this.draft() === draft) this.draft.set(null);
      },
      // Razlog prikazuje problemInterceptor; nacrt ostaje otvoren za ispravku.
      error: () => this.saving.set(false),
    });
  }
}
