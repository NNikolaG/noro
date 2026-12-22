import { parseCoordinates } from './coordinates';

describe('parseCoordinates', () => {
  it.each([
    ['43.8563, 19.8425'], ['43,8563 19,8425'], ['43,8563, 19,8425'], ['19.8425 43.8563'], ['43.8563° N, 19.8425° E'],
    ['43°51\'22.7"N 19°50\'33.0"E'],
  ])('reads %s as the same place', text => {
    const point = parseCoordinates(text)!;
    expect(point[0]).toBeCloseTo(19.8425, 3);
    expect(point[1]).toBeCloseTo(43.8563, 3);
  });

  it.each(['Dobrinja', 'Selo 12', '43.85', '48.85, 2.35', '47.50, 19.04', '43.85, 19.84, 20.1'])('rejects %s', text => {
    expect(parseCoordinates(text)).toBeNull();
  });
});
