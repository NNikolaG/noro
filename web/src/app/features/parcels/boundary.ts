import { computed, signal } from '@angular/core';
import type { MultiPolygon } from 'geojson';
import type { Point } from '../../ui/parcel-map/map-data';
import { sketch } from '../../core/parcels/sketch';

function turn(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function intersects(a: Point, b: Point, c: Point, d: Point) {
  for (const axis of [0, 1]) {
    if (Math.max(a[axis], b[axis]) < Math.min(c[axis], d[axis]) ||
        Math.max(c[axis], d[axis]) < Math.min(a[axis], b[axis])) return false;
  }
  return turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0;
}

/**
 * Tačka koju treba pomeriti: kraj prve ivice koja seče neku raniju ili ponavlja prethodnu tačku.
 * Zatvaranje granice niko nije nacrtao, pa se umesto prve tačke pokazuje poslednja.
 */
export function conflict(points: readonly Point[]): number | null {
  const n = points.length;
  if (n < 3) return null;
  const end = (edge: number) => edge === n - 1 ? edge : edge + 1;
  for (let j = 0; j < n; j++) {
    const c = points[j];
    const d = points[(j + 1) % n];
    if (c[0] === d[0] && c[1] === d[1]) return end(j);
    for (let i = 0; i < j - 1; i++) {
      if (i === 0 && j === n - 1) continue;
      if (intersects(points[i], points[i + 1], c, d)) return end(j);
    }
  }
  return null;
}

export function geometry(points: Point[]) {
  const n = points.length;
  if (n < 3 || conflict(points) !== null) return null;
  let twiceArea = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    if (!Number.isFinite(a[0]) || !Number.isFinite(a[1]) || Math.abs(a[0]) > 180 || Math.abs(a[1]) > 85) return null;
    twiceArea += turn(points[0], a, b);
  }

  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const center: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const cos = Math.cos(center[1] * Math.PI / 180);
  const hectares = Math.abs(twiceArea) * 111_320 ** 2 * cos / 20_000;
  if (!Number.isFinite(hectares) || hectares < 0.0001) return null;
  const boundary = [...points, points[0]];
  if (twiceArea < 0) boundary.reverse();
  return {
    boundary, center, outline: sketch(points),
    area: hectares,
  };
}

/** Ista granica posle zaokruživanja: isti delovi i prstenovi, a svaka tačka na manje od desetak centimetara. */
export function sameBoundary(a: MultiPolygon, b: MultiPolygon) {
  const first = a.coordinates.flat();
  const second = b.coordinates.flat();
  return first.length === second.length && first.every((ring, at) => {
    const other = second[at];
    return ring.length === other.length
      && ring.every(([x, y], index) => Math.abs(x - other[index][0]) < 1e-6 && Math.abs(y - other[index][1]) < 1e-6);
  });
}

export class BoundaryDraft {
  private readonly history = signal<Point[][]>([]);
  readonly points = signal<Point[]>([]);
  readonly active = signal<number | null>(null);
  readonly result = computed(() => geometry(this.points()));
  /** Redni broj tačke koju treba pomeriti da granica ne prelazi preko sebe. */
  readonly conflict = computed(() => conflict(this.points()));
  readonly canUndo = computed(() => this.history().length > 0);

  /** Zatvoren prsten postojeće granice; bez njega crtanje počinje od nule. */
  constructor(boundary: readonly Point[] = []) {
    this.points.set(boundary.slice(0, -1));
  }

  place(point: Point) {
    const index = this.active();
    if (index !== null) return this.move(index, point);
    const last = this.points().at(-1);
    // Dvoklik stiže kao dva klika na istom mestu.
    if (last && last[0] === point[0] && last[1] === point[1]) return;
    this.replace([...this.points(), point]);
  }

  move(index: number, point: Point) {
    this.replace(this.points().map((item, at) => at === index ? point : item));
  }

  replace(points: Point[]) {
    this.history.update(items => [...items, this.points()]);
    this.points.set(points);
    this.active.set(null);
  }

  remove() {
    this.replace(this.points().filter((_, index) => index !== this.active()));
  }

  undo() {
    const last = this.history().at(-1);
    if (!last) return;
    this.points.set(last);
    this.history.update(items => items.slice(0, -1));
    this.active.set(null);
  }
}
