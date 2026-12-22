import { bounds, mapData, reach, type MapParcel } from './map-data';

const parcel = {
  id: 'field', place: 'Polje', outline: '', center: [19, 42],
  boundary: [[18, 41], [20, 41], [19, 43], [18, 41]],
} satisfies MapParcel;

describe('Parcel map', () => {
  it('fits every boundary', () => {
    expect(bounds([parcel, { ...parcel, boundary: [[16, 44], [21, 40]] }])).toEqual([[16, 40], [21, 44]]);
  });

  it('fits distant parts and preserves holes in imported parcels', () => {
    const hole = [[19, 41.2], [19.1, 41.2], [19, 41.3], [19, 41.2]];
    const boundary = { type: 'MultiPolygon' as const, coordinates: [
      [parcel.boundary, hole], [[[21, 44], [22, 44], [21, 45], [21, 44]]],
    ] };
    expect(bounds([{ boundary }])).toEqual([[18, 41], [22, 45]]);
    expect(mapData([{ ...parcel, boundary }]).features[0].geometry).toEqual(boundary);
  });

  it('keeps the change linked to its parcel and omits missing changes', () => {
    const { features } = mapData([parcel, { ...parcel, id: 'forest', change: parcel.boundary }]);
    expect(features.map(f => f.properties)).toEqual([
      { id: 'field', kind: 'parcel' }, { id: 'forest', kind: 'parcel' }, { id: 'forest', kind: 'change' },
    ]);
  });

  it('keeps a saved parcel outside the covered area reachable', () => {
    const area: [number, number, number, number] = [13, 40.5, 29, 47];
    const covered = reach(area, []);
    expect(reach(area, [parcel, { boundary: [] }])).toEqual(covered);
    const [[west, south], [east, north]] = reach(area, [{ boundary: [[14, 39.2], [14.1, 39.2], [14, 39.3]] }]);
    expect(south).toBeLessThan(39.2);
    expect([west, east, north]).toEqual([covered[0][0], covered[1][0], covered[1][1]]);
  });
});
