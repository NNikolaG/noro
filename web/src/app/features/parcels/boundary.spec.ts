import { BoundaryDraft, conflict, geometry } from './boundary';
import type { Point } from '../../ui/parcel-map/map-data';

describe('BoundaryDraft', () => {
  const square: Point[] = [[19, 42], [19.001, 42], [19.001, 42.001], [19, 42.001]];

  it('closes the boundary and computes approximate hectares in both directions', () => {
    const shape = geometry(square)!;
    expect(shape.area).toBeCloseTo(0.92, 2);
    expect(shape.boundary.at(-1)).toEqual(shape.boundary[0]);
    expect(geometry([...square].reverse())?.area).toBe(shape.area);
    expect(square).toHaveLength(4);
  });

  it('rejects incomplete, crossing, repeated and degenerate edges', () => {
    expect(geometry(square.slice(0, 2))).toBeNull();
    expect(geometry([square[0], square[2], square[1], square[3]])).toBeNull();
    expect(geometry([...square, square[2]])).toBeNull();
    expect(geometry([[0, 0], [1, 1], [2, 2]])).toBeNull();
  });

  it('points at the vertex the user has to move', () => {
    expect(conflict(square)).toBeNull();
    // Četvrta tačka preseca prvu ivicu.
    expect(conflict([square[0], square[1], square[2], [19.0005, 41.999]])).toBe(3);
    // Seče tek zatvaranje granice, koje korisnik nije nacrtao: pomera se poslednja tačka.
    expect(conflict([[0, 0], [4, 0], [4, 4], [2, -2], [1, 5]].slice(0, 4) as Point[])).toBe(3);
  });

  it('undoes moving, removing and redrawing without changing the original', () => {
    const draft = new BoundaryDraft([...square, square[0]]);
    draft.active.set(1);
    draft.place([19.002, 42]);
    expect(draft.points()[1]).not.toEqual(square[1]);
    draft.active.set(2);
    draft.remove();
    expect(draft.points()).toHaveLength(3);
    draft.replace([]);
    expect(draft.result()).toBeNull();
    draft.undo();
    draft.undo();
    draft.undo();
    expect(draft.points()).toEqual(square);
    expect(draft.canUndo()).toBe(false);
  });
});
