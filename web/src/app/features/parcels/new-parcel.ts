import { Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { overflow } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { ApiError } from '../../core/http/problem';
import { Notices } from '../../core/notices';
import { type LandType, landTypes } from '../../core/parcels/parcel';
import { clearDraft, readDraft, saveDraft } from '../../core/parcels/parcel-draft';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { Workspace } from '../../core/shell/workspace';
import { FieldFeedback } from '../../ui/field-feedback';
import { HectaresPipe } from '../../ui/hectares';
import { Icon } from '../../ui/icon';
import type { MapParcel, Point } from '../../ui/parcel-map/map-data';
import { type MapView, ParcelMap } from '../../ui/parcel-map/parcel-map';
import { BoundaryDraft } from './boundary';
import { PlaceFinder } from './place-finder';

type Step = 'place' | 'draw' | 'details';

/** Od ovog zuma se na mapi razlikuju međe i putevi; crtanje sa veće visine daje pogrešnu granicu. */
const drawZoom = 14.5;

/** Ispod 0,5 ha API parcelu označava kao malu (`monitoring_limited`); usku prepoznaje tek posle čuvanja. */
const smallArea = 0.5;

const landTypeOptions = Object.entries(landTypes).map(([value, label]) => ({ value, label }));
const defaultNames: readonly string[] = Object.values(landTypes);

/**
 * Nova parcela bez datoteke: nađi mesto, nacrtaj granicu, daj ime i vrstu. Nacrt se čuva u
 * pregledaču dok parcela ne bude sačuvana (docs/prvih-5-minuta.md).
 */
@Component({
  selector: 'noro-new-parcel',
  imports: [
    FieldFeedback, FormField, FormRoot, HectaresPipe, Icon, PageToolbarContent, ParcelMap, PlaceFinder, RouterLink,
  ],
  templateUrl: './new-parcel.html',
  styleUrl: './new-parcel.scss',
})
export class NewParcel {
  private readonly auth = inject(Auth);
  private readonly authApi = inject(AuthApi);
  private readonly store = inject(ParcelsStore);
  private readonly router = inject(Router);
  private readonly notices = inject(Notices);
  private readonly map = viewChild.required(ParcelMap);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  protected readonly back = inject(Workspace).map;
  protected readonly landTypes = landTypeOptions;
  protected readonly user = this.auth.user;

  private readonly saved = readDraft(this.user()?.id);
  protected readonly draft = new BoundaryDraft(this.saved ? [...this.saved.points, this.saved.points[0]] : []);
  protected readonly step = signal<Step>(!this.saved ? 'place' : this.saved.closed && this.draft.result() ? 'details' : 'draw');
  protected readonly view = signal<MapView | null>(null);
  private readonly zoom = signal(0);
  protected readonly close = computed(() => this.zoom() >= drawZoom);
  /** Na telefonu prst zaklanja mesto, pa se tačka bira nišanom u sredini mape. */
  protected readonly aim = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  private readonly model = signal<{ name: string; landType: LandType }>({
    name: this.saved?.name || landTypes[this.saved?.landType ?? 'forest'],
    landType: this.saved?.landType ?? 'forest',
  });
  protected readonly failure = signal('');
  protected readonly form = form(this.model, path => {
    required(path.name, { message: 'Unesi ime parcele.' });
    maxLength(path.name, 100, { message: 'Ime može imati najviše 100 znakova.' });
  }, { submission: { action: () => this.save() } });
  protected readonly forest = computed(() => this.model().landType === 'forest');

  protected readonly area = computed(() => this.draft.result()?.area ?? null);
  protected readonly small = computed(() => {
    const area = this.area();
    return area !== null && area < smallArea;
  });
  protected readonly instruction = computed(() => {
    const count = this.draft.points().length;
    const wrong = this.draft.conflict();
    if (this.draft.active() !== null) return this.aim ? 'Dovedi novo mesto u sredinu mape, pa dodirni „Pomeri tačku”.' : 'Klikni na novo mesto tačke.';
    if (wrong !== null) return 'Granica prelazi preko sebe. Pomeri označenu tačku.';
    if (count === 0) return this.aim ? 'Dovedi jedan ugao parcele u sredinu mape, pa dodaj tačku.' : 'Klikni na jedan ugao parcele.';
    if (count < 3) return 'Nastavi redom po ivici.';
    if (!this.draft.result()) return 'Granica nema površinu. Pomeri jednu tačku.';
    return this.aim ? 'Kad obiđeš celu parcelu, izaberi „Gotovo”.' : 'Klikni na prvu tačku da zatvoriš granicu.';
  });

  /** Sačuvane parcele i završena granica; dok se crta, granicu crta sam nacrt. */
  protected readonly parcels = computed<readonly MapParcel[]>(() => {
    const shape = this.step() === 'details' ? this.draft.result() : null;
    return shape ? [...this.store.all(), { id: 'draft', place: null, ...shape }] : this.store.all();
  });

  protected readonly plan = inject(PlanStore).status;
  protected readonly checking = signal(false);
  /** Zašto parcela ne staje u paket; API proverava isto pri čuvanju. */
  protected readonly overPlan = computed(() => {
    const area = this.area();
    if (area === null || !this.plan.hasValue()) return null;
    const plan = this.plan.value();
    if (!overflow(plan, [area]).size) return null;
    // Potvrda emaila otvara probu samo nalogu koji je još na besplatnom paketu.
    return { plan, unverified: this.user()?.email_verified === false && plan.source === null };
  });

  private finished = false;

  constructor() {
    effect(() => {
      const id = this.user()?.id;
      const points = this.draft.points();
      const { name, landType } = this.model();
      const closed = this.step() === 'details';
      if (!id || this.finished) return;
      if (points.length) saveDraft(id, { points, name, landType, closed });
      else clearDraft();
    });
    effect(() => {
      const label = landTypes[this.model().landType];
      // Predlog imena prati vrstu dok korisnik ne upiše svoje.
      untracked(() => {
        const { name } = this.model();
        if (name !== label && defaultNames.includes(name)) this.model.update(value => ({ ...value, name: label }));
      });
    });
    let first = true;
    effect(() => {
      this.step();
      const heading = this.heading();
      if (!first) heading?.nativeElement.focus({ preventScroll: true });
      first = false;
    });
  }

  /** Mapa je spremna: vrati prikaz na započeti nacrt. */
  protected showSaved() {
    const points = this.draft.points();
    if (points.length) this.map().show(points);
  }

  protected moved(view: MapView) {
    this.zoom.set(view.zoom);
  }

  protected place(point: Point) {
    if (this.step() === 'draw') this.draft.place(point);
  }

  protected addPoint() {
    this.map().placeCenter();
  }

  /** Prva tačka zatvara ispravnu granicu; ostale se biraju za pomeranje ili uklanjanje. */
  protected choose(index: number) {
    if (index === 0 && this.draft.active() === null && this.draft.result()) this.step.set('details');
    else this.draft.active.update(active => active === index ? null : index);
  }

  protected finish() {
    if (this.draft.result()) this.step.set('details');
  }

  /** Posle klika na link iz emaila u drugom tabu ili na drugom uređaju. */
  protected async confirmed() {
    if (this.checking()) return;
    this.checking.set(true);
    try {
      const user = await this.auth.reload();
      if (user?.email_verified) this.plan.reload();
      else this.notices.error('Email još nije potvrđen. Otvori link iz poruke koju smo ti poslali.');
    } catch {
      // Grešku prikazuje problemInterceptor.
    } finally {
      this.checking.set(false);
    }
  }

  protected async resend() {
    if (this.checking()) return;
    this.checking.set(true);
    // Ishod prikazuje problemInterceptor.
    await firstValueFrom(this.authApi.resendEmailVerification()).catch(() => undefined);
    this.checking.set(false);
  }

  private async save() {
    const shape = this.draft.result();
    if (!shape || this.overPlan()) return undefined;
    this.failure.set('');
    const { name, landType } = this.model();
    try {
      const parcel = await firstValueFrom(this.store.create({
        name: name.trim(), landType, geometry: { type: 'MultiPolygon', coordinates: [[shape.boundary]] },
      }));
      this.finished = true;
      clearDraft();
      this.plan.reload();
      const opened = await this.router.navigate(['/parcels'], { queryParams: { id: parcel.id } });
      if (opened) this.notices.success('Parcela je sačuvana.');
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.is('validation-failed')) {
        const messages = error.problem.errors ?? {};
        this.failure.set(messages['geometry']?.[0] ?? messages['name']?.[0] ?? error.problem.detail ?? 'Parcela nije sačuvana.');
      } else if (error.is('plan-limit-exceeded')) {
        // Paket se promenio u međuvremenu; sveže stanje pokazuje šta ne staje.
        this.plan.reload();
      }
    }
    return undefined;
  }
}
