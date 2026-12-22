import { bounds, mapData, type MapParcel } from './map-data';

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
});
