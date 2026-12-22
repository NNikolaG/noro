import {
  afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, untracked,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { GeoJSONSource, Map as LibreMap } from 'maplibre-gl';
import { catchError, of, switchMap, timer } from 'rxjs';

import { ChangeControl } from './change-control';
import { Tooltip } from '../tooltip/tooltip';
import { formatDay } from '../day';
import { bounds, grid, mapData, mapPoints, scaleStep, type MapParcel, type Point } from './map-data';
import { chooseBase, IMAGERY, IMAGERY_DATE, SHARP_IMAGERY, type TileSource } from './imagery';
import { paint, type Backdrop } from './map-colors';
import { placeLabels, placeMarks } from './map-labels';
import { mapStyle, rasterSource } from './map-style';
import { Icon } from '../icon';

export interface MapView {
  readonly center: Point;
  readonly zoom: number;
}

/** Srbija, jugozapadni i severoistočni ugao: početak kad nema ni izabrane parcele ni zadatog prikaza. */
const country: Point[] = [[18.8, 41.8], [23.1, 46.2]];

/** Jedna pločica sme da izostane; tek ovoliko grešaka istog izvora u istom prikazu znači da on ne radi. */
const failedTiles = 4;

@Component({
  selector: 'noro-parcel-map',
  imports: [Icon, ChangeControl, Tooltip],
  host: { '[attr.data-backdrop]': 'backdrop()' },
  templateUrl: './parcel-map.html',
  styleUrl: './parcel-map.scss',
})
export class ParcelMap {
  readonly parcels = input.required<readonly MapParcel[]>();
  /** null: mapa bez izabrane parcele, za nalaženje mesta i crtanje nove. */
  readonly selected = input.required<MapParcel | null>();
  /** Zadat prikaz; svaka nova vrednost pomera mapu. */
  readonly view = input<MapView | null>(null);
  /** Prikaz posle svakog pomeranja mape. */
  readonly viewed = output<MapView>();
  protected readonly hasChanges = computed(() => this.parcels().some(parcel => parcel.change));
  readonly changeSummary = input<string>();
  readonly draft = input<Point[] | null>(null);
  readonly activeVertex = input<number | null>(null);
  /** Tačka koju treba pomeriti jer granica prelazi preko sebe. */
  readonly invalidVertex = input<number | null>(null);
  /** Dodir na mapu ne dodaje tačku: na telefonu je bira nišan, jer prst zaklanja mesto. */
  readonly aim = input(false);
  /** Tačka prevučena na novo mesto. */
  readonly dragged = output<{ index: number; point: Point }>();
  readonly placed = output<Point>();
  readonly vertex = output<number>();
  readonly available = output<void>();
  private readonly revision = signal(0);
  private readonly drag = signal<{ index: number; point: Point } | null>(null);
  /** Pregledač posle prevlačenja šalje i klik, a on ne sme da izabere tačku. */
  private dragEnded = false;
  protected readonly handles = computed(() => {
    this.revision();
    const map = this.map;
    const drag = this.drag();
    return map && this.ready()
      ? this.draft()?.map((point, index) => map.project(drag?.index === index ? drag.point : point)) ?? [] : [];
  });
  protected readonly path = computed(() => this.handles().map(p => p.x + ',' + p.y).join(' '));
  readonly picked = output<string>();
  private readonly layers = viewChild<ElementRef<HTMLDetailsElement>>('layers');
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');
  private readonly destroyRef = inject(DestroyRef);
  private map?: LibreMap;
  private rem = 16;
  private framing: 'all' | 'selected' | 'shown' | 'manual' = 'selected';
  private shown: Point[] = [];
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  protected readonly boundaries = signal(true);
  protected readonly changes = signal(true);
  private readonly locating = computed(() => this.selected() === null);
  private readonly free = inject(IMAGERY);
  private readonly sharp = inject(SHARP_IMAGERY);
  /** Prazna mreža ne govori gde je parcela, pa mapa počinje od podloge; mreža je izbor i rezerva kad podloga ne radi. */
  private readonly choice = signal<Backdrop>('satellite');
  private readonly failedSources = signal<ReadonlySet<TileSource>>(new Set());
  private readonly failures = new Map<string, number>();
  private readonly drawing = computed(() => this.draft() !== null);
  private readonly base = computed(() => chooseBase({
    choice: this.choice(), sharp: this.sharp(), free: this.free, drawing: this.drawing(), failed: this.failedSources(),
  }));
  protected readonly backdrop = computed(() => this.base().backdrop);
  protected readonly imagery = computed(() => this.base().imagery);
  /** Sloj se ne nudi kad satelitske slike nema ili trenutno ne sme da se koristi. */
  protected readonly hasImagery = computed(() =>
    chooseBase({ choice: 'satellite', sharp: this.sharp(), free: this.free, drawing: this.drawing(), failed: new Set() }).imagery !== null);
  /** Sredina mape i nivo pločica, zaokruženi na oko 100 m da mali pomak ne traži isti datum ponovo. */
  private readonly spot = signal<{ point: Point; level: number } | null>(null, {
    equal: (a, b) => a?.level === b?.level && a?.point.join() === b?.point.join(),
  });
  private readonly dateAt = inject(IMAGERY_DATE);
  private readonly captured = rxResource({
    params: () => (this.dateAt && this.base().source === 'sharp' && this.spot()) || undefined,
    stream: ({ params }) => timer(300).pipe(
      switchMap(() => this.dateAt?.(params.point, Math.min(params.level, this.sharp()?.maxZoom ?? params.level)) ?? of(null)), catchError(() => of(null)),
    ),
  });
  /** Slika služi da se mesto prepozna i ne sme da izgleda kao dokaz promene; stara slika se ističe. */
  protected readonly imageryNote = computed(() => {
    const date = this.captured.hasValue() ? this.captured.value() : null;
    const age = date ? `, snimljena ${formatDay(date, 'until')}`
      : this.base().source === 'sharp' ? ', može da bude stara više godina' : '';
    return {
      text: `Slika za orijentaciju${age}${age.endsWith('.') ? '' : '.'}`,
      old: !!date && Date.now() - Date.parse(date) > 365 * 86_400_000,
      alert: this.hasChanges() ? 'Nije sa dana upozorenja.' : '',
    };
  });
  protected readonly offline = computed(() => this.choice() !== 'sketch' && this.backdrop() === 'sketch');
  protected readonly scale = signal({ width: 0, text: '' });
  /** Brojevi granica; stoje uz spisak pored mape, pa ih tastatura ne obilazi dvaput. */
  protected readonly marks = computed(() => {
    this.revision();
    const map = this.map;
    if (!map || !this.ready() || !this.boundaries()) return [];
    return placeMarks(this.parcels(), this.canvas(map));
  });
  protected readonly labels = computed(() => {
    this.revision();
    const map = this.map;
    if (!map || !this.ready() || !this.boundaries() || map.getZoom() >= 14 || this.draft()) return [];
    const selected = this.selected();
    // Izbor ima prednost, pa se susedni nazivi koji bi ga prekrili izostavljaju.
    return placeLabels(selected ? [selected, ...this.parcels()] : this.parcels(), this.canvas(map), !!this.changeSummary());
  });

  constructor() {
    afterNextRender(() => void this.initialize());
    const selectedId = computed(() => this.selected()?.id);
    effect(() => {
      const map = this.map;
      if (!this.ready() || !map) return;
      const id = this.selected()?.id ?? '';
      void map.getSource<GeoJSONSource>('land')?.setData(mapData(this.parcels()));
      void map.getSource<GeoJSONSource>('points')?.setData(mapPoints(this.parcels()));
      for (const layer of ['active', 'halo']) {
        map.setFilter(layer, ['all', ['==', 'kind', 'parcel'], ['==', 'id', id]]);
      }
      map.setFilter('focus', ['==', 'id', id]);
    });
    effect(() => {
      if (!this.ready()) return;
      selectedId();
      // fitBounds sinhrono emituje move. Oznake mesta ne smeju ponovo da centriraju mapu.
      untracked(() => {
        if (this.selected()) this.fit(false);
      });
    });
    effect(() => {
      const view = this.view();
      if (!this.ready() || !view) return;
      this.framing = 'manual';
      untracked(() => this.map?.jumpTo({ center: view.center, zoom: view.zoom }));
    });
    effect(() => {
      const map = this.map;
      if (!this.ready() || !map) return;
      const drawing = this.drawing();
      map.getCanvas().style.cursor = drawing && !this.aim() ? 'crosshair' : '';
      // Dvoklik bi uz dve tačke i uvećao mapu.
      if (drawing) map.doubleClickZoom.disable();
      else map.doubleClickZoom.enable();
      for (const id of ['land', 'edges', 'muted', 'halo', 'active', 'pins', 'focus']) this.visible(id, this.boundaries());
      for (const id of ['change', 'hatch', 'rim']) this.visible(id, this.changes());
      const { backdrop, source, imagery } = this.base();
      const sharp = this.sharp();
      if (sharp && !map.getSource('sharp')) {
        map.addSource('sharp', rasterSource(sharp));
        map.addLayer({ id: 'sharp', type: 'raster', source: 'sharp', layout: { visibility: 'none' } }, 'land');
      }
      this.visible('streets', source === 'streets' || !!imagery?.bounds);
      if (this.free) this.visible('satellite', source === 'satellite');
      if (sharp) this.visible('sharp', source === 'sharp');
      this.visible('grid', backdrop === 'sketch');
      this.colors();
    });
  }

  private canvas(map: LibreMap) {
    const { clientWidth: width, clientHeight: height } = map.getContainer();
    return { width, height, rem: this.rem, project: (point: Point) => map.project(point) };
  }

  private visible(layer: string, show: boolean) {
    this.map?.setLayoutProperty(layer, 'visibility', show ? 'visible' : 'none');
  }

  private async initialize() {
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.failed.set(true);
      return;
    }
    try {
      const { Map, setWorkerUrl } = await import('maplibre-gl');
      if (this.destroyRef.destroyed) return;
      const container = this.container().nativeElement;
      setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href);
      this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const selected = this.selected();
      const start = this.view() ?? (selected ? { center: selected.center, zoom: 15 } : { center: [20.95, 44], zoom: 6 });
      const map = this.map = new Map({
        container, style: mapStyle(this.parcels(), selected, start.center, this.free),
        center: start.center, zoom: start.zoom, minZoom: 5, maxZoom: 19,
        attributionControl: false, dragRotate: false, pitchWithRotate: false,
        locale: { 'Map.Title': 'Mapa parcela' },
      });
      this.destroyRef.onDestroy(() => map.remove());
      map.on('error', event => {
        const source = 'sourceId' in event ? event.sourceId as TileSource : null;
        if (!source) {
          if (!this.ready()) this.failed.set(true);
          return;
        }
        const count = (this.failures.get(source) ?? 0) + 1;
        this.failures.set(source, count);
        if (count >= failedTiles) this.failedSources.update(failed => new Set(failed).add(source));
      });
      map.on('mousedown', () => this.closeLayers());
      map.on('touchstart', () => this.closeLayers());
      map.on('movestart', event => {
        if (event.originalEvent) this.framing = 'manual';
      });
      map.on('resize', () => {
        this.applyInset(map);
        if (!this.ready() || this.framing === 'manual') return;
        if (this.framing === 'shown') this.frame([{ boundary: this.shown }]);
        else this.fit(this.framing === 'all');
      });
      map.on('moveend', () => {
        this.failures.clear();
        this.updateGrid(map);
        this.emitView(map);
      });
      map.on('move', () => this.updateView(map));
      const enter = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' || !this.draft()) return;
        event.preventDefault();
        this.placeCenter();
      };
      const canvas = map.getCanvas();
      canvas.addEventListener('keydown', enter);
      this.destroyRef.onDestroy(() => canvas.removeEventListener('keydown', enter));
      map.on('click', event => {
        if (!this.ready()) return;
        if (this.draft()) {
          if (!this.aim()) this.placed.emit([event.lngLat.lng, event.lngLat.lat]);
          return;
        }
        const hit = map.queryRenderedFeatures(event.point, { layers: ['focus', 'pins', 'land', 'change'] })[0];
        if (!hit) return;
        const id = hit.properties['id'];
        if (id === this.selected()?.id) this.fit(false);
        this.picked.emit(id);
      });
      this.applyInset(map);
      if (!this.view() && !selected) this.show(country);
      map.once('load', () => {
        this.colors();
        this.updateGrid(map);
        this.ready.set(true);
        this.available.emit();
        this.updateView(map);
        this.emitView(map);
        const observer = new MutationObserver(() => this.colors());
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        const scheme = matchMedia('(prefers-color-scheme: dark)');
        const refresh = () => this.colors();
        scheme.addEventListener('change', refresh);
        this.destroyRef.onDestroy(() => {
          observer.disconnect();
          scheme.removeEventListener('change', refresh);
        });
      });
    } catch {
      this.failed.set(true);
    }
  }

  /** Panel preko leve strane mape (`--noro-map-inset`, u rem) ne sme da zakloni kadriranu granicu. */
  private applyInset(map: LibreMap) {
    const inset = Number(getComputedStyle(this.container().nativeElement).getPropertyValue('--noro-map-inset')) || 0;
    const left = inset * this.rem;
    if (map.getPadding().left !== left) map.setPadding({ left, top: 0, right: 0, bottom: 0 });
  }

  /** Tačka u sredini mape: dugme na telefonu i Enter na tastaturi. */
  placeCenter() {
    const center = this.map?.getCenter();
    if (center && this.ready()) this.placed.emit([center.lng, center.lat]);
  }

  /** Kadrira zadatu granicu, npr. kad se korisnik vrati na započeto crtanje. */
  show(boundary: Point[]) {
    this.framing = boundary.length > 1 ? 'shown' : 'manual';
    this.shown = boundary;
    if (boundary.length > 1) this.frame([{ boundary }]);
    else if (boundary.length) this.map?.jumpTo({ center: boundary[0], zoom: 16 });
  }

  protected grab(event: PointerEvent, index: number) {
    if (event.button !== 0) return;
    this.dragEnded = false;
    const handle = event.currentTarget as HTMLElement;
    const start = { x: event.clientX, y: event.clientY };
    handle.setPointerCapture(event.pointerId);
    const listeners = new AbortController();
    const { signal } = listeners;
    handle.addEventListener('pointermove', move => {
      const map = this.map;
      // Mali pomak je i dalje klik.
      if (!map || (!this.drag() && Math.hypot(move.clientX - start.x, move.clientY - start.y) < 4)) return;
      const frame = map.getContainer().getBoundingClientRect();
      const { lng, lat } = map.unproject([move.clientX - frame.left, move.clientY - frame.top]);
      this.drag.set({ index, point: [lng, lat] });
    }, { signal });
    const end = (save: boolean) => {
      listeners.abort();
      const drag = this.drag();
      this.drag.set(null);
      if (!drag) return;
      this.dragEnded = true;
      if (save) this.dragged.emit(drag);
    };
    handle.addEventListener('pointerup', () => end(true), { signal });
    handle.addEventListener('pointercancel', () => end(false), { signal });
  }

  protected chooseVertex(index: number) {
    if (this.dragEnded) this.dragEnded = false;
    else this.vertex.emit(index);
  }

  private emitView(map: LibreMap) {
    const { lng, lat } = map.getCenter();
    this.viewed.emit({ center: [lng, lat], zoom: map.getZoom() });
    // MapLibre meri uvećanje za pločice od 512 px, pa je nivo pločica od 256 px za jedan veći.
    this.spot.set({ point: [Number(lng.toFixed(3)), Number(lat.toFixed(3))], level: Math.round(map.getZoom()) + 1 });
  }

  private updateView(map: LibreMap) {
    this.revision.update(value => value + 1);
    const distance = map.unproject([0, 0]).distanceTo(map.unproject([80, 0]));
    if (distance > 0) {
      const length = scaleStep(distance);
      this.scale.set({
        width: 80 * length / distance,
        text: length >= 1000 ? length / 1000 + ' km' : length + ' m',
      });
    }
  }

  private updateGrid(map: LibreMap) {
    const { lng, lat } = map.getCenter();
    const distance = map.unproject([0, 0]).distanceTo(map.unproject([100, 0]));
    if (!(distance > 0)) return;
    const spacing = scaleStep(Math.max(1, distance));
    // Isti presek mreže ostaje na mestu pri pomeranju za manje od pet polja.
    const dy = spacing * 5 / 111_320;
    const dx = dy / Math.cos(Math.round(lat) * Math.PI / 180);
    const origin: Point = [Math.round(lng / dx) * dx, Math.round(lat / dy) * dy];
    void map.getSource<GeoJSONSource>('grid')?.setData(grid(origin, spacing));
  }

  private colors() {
    const map = this.map;
    if (!map) return;
    paint(map, this.container().nativeElement, this.backdrop());
    this.visible('casing', this.boundaries() && this.backdrop() === 'satellite');
  }

  protected pickLabel(id: string) {
    this.closeLayers();
    this.map?.getCanvas().focus({ preventScroll: true });
    if (id === this.selected()?.id) this.fit(false);
    this.picked.emit(id);
  }

  protected inspectChange() {
    const boundary = this.parcels().find(parcel => parcel.id === this.selected()?.id)?.change;
    if (!boundary) return;
    this.closeLayers();
    this.changes.set(true);
    this.framing = 'manual';
    this.frame([{ boundary }]);
  }

  protected fit(all: boolean) {
    const selected = this.selected();
    const shapes = all ? this.parcels() : selected ? [selected] : [];
    if (!shapes.length) return;
    this.framing = all ? 'all' : 'selected';
    this.frame(shapes);
  }

  private frame(shapes: readonly Pick<MapParcel, 'boundary'>[]) {
    const { clientWidth: width, clientHeight: height } = this.container().nativeElement;
    if (!width || !height) return;
    // Panel može da promeni širinu između koraka.
    if (this.map) this.applyInset(this.map);
    const free = width - (this.map?.getPadding().left ?? 0);
    const side = Math.min(76, Math.round(free * 0.21));
    const top = Math.min(76, Math.round(height * 0.25));
    // Ostavimo prostor za komandu promene i kada se pojavi tek posle promene datuma.
    const clearance = (width < 35 * this.rem ? 6 : 4.5) * this.rem;
    const bottom = Math.max(top, Math.min(Math.round(height * 0.36), clearance));
    const padding = { left: side, right: side, top, bottom };
    this.map?.fitBounds(bounds(shapes), { padding, duration: 0 });
  }

  protected zoom(step: number) {
    const map = this.map;
    this.framing = 'manual';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (map) map.zoomTo(map.getZoom() + step, { duration: reduced ? 0 : 150 });
  }

  private closeLayers() {
    const layers = this.layers()?.nativeElement;
    if (layers?.open) layers.open = false;
  }

  protected toggle(backdrop: Backdrop) {
    // Novi izbor ponovo proba i izvor koji ranije nije radio.
    this.failures.clear();
    const next = this.backdrop() === backdrop ? 'sketch' : backdrop;
    this.failedSources.set(new Set());
    this.choice.set(next);
  }
}
