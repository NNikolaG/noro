import { chooseBase, type SharpImagery, type TileSource } from './imagery';

describe('chooseBase', () => {
  const free = { tiles: 'free', tileSize: 256, maxZoom: 13, attribution: 'Copernicus', attributionUrl: '/terms' };
  const sharp: SharpImagery = { ...free, tiles: 'sharp', maxZoom: 18, drawing: false };
  const source = (change: Partial<Parameters<typeof chooseBase>[0]>, ...failed: TileSource[]) =>
    chooseBase({ choice: 'satellite', sharp, free, drawing: false, failed: new Set(failed), ...change }).source;

  it('never draws over sharp imagery when that is not allowed', () => {
    expect(source({})).toBe('sharp');
    expect(source({ drawing: true })).toBe('satellite');
    expect(source({ drawing: true, free: null })).toBe('streets');
    expect(source({ drawing: true, sharp: { ...sharp, drawing: true } })).toBe('sharp');
  });

  it('falls back one source at a time when tiles do not load', () => {
    expect(source({}, 'sharp')).toBe('satellite');
    expect(source({}, 'sharp', 'satellite')).toBe('streets');
    expect(source({}, 'sharp', 'satellite', 'streets')).toBeNull();
    expect(source({ choice: 'sketch' })).toBeNull();
  });
});
