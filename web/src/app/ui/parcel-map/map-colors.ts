import type { Map as LibreMap } from 'maplibre-gl';

export type Backdrop = 'sketch' | 'streets' | 'satellite';

/**
 * Prenosi boje tokena na slojeve mape. MapLibre ne čita CSS promenljive, pa se svaki token
 * razreši preko kontejnera mape; poziva se ponovo posle promene teme ili podloge.
 */
export function paint(map: LibreMap, container: HTMLElement, backdrop: Backdrop) {
  const scheme = getComputedStyle(container).colorScheme;
  const dark = scheme === 'dark' || (scheme === 'light dark' && matchMedia('(prefers-color-scheme: dark)').matches);
  // Ulična mapa je svetla i u tamnoj temi, pa granice i promene na njoj koriste boje svetle teme.
  const streets = backdrop === 'streets';
  if (streets) container.style.colorScheme = 'light';
  // Satelitska slika je tamna i u svetloj temi: granica ima svoje boje, a promene boje tamne teme.
  const imagery = backdrop === 'satellite';
  if (imagery) container.style.colorScheme = 'dark';
  const line = imagery ? 'imagery-boundary' : 'action';
  const halo = imagery ? 'imagery-casing' : 'surface';
  for (const [layer, property, token] of [
    ['halo', 'line-color', halo], ['casing', 'line-color', 'imagery-casing'], ['rim', 'line-color', 'warning'],
    ['focus', 'circle-color', 'action'], ['focus', 'circle-stroke-color', 'surface'],
    ['base', 'background-color', streets && dark ? 'streets-dimmed' : 'canvas'], ['grid', 'line-color', 'outline'],
    ['land', 'fill-color', line], ['edges', 'line-color', line], ['muted', 'line-color', line],
    ['active', 'line-color', line], ['change', 'fill-color', 'warning'],
    ['pins', 'circle-color', 'action'], ['pins', 'circle-stroke-color', 'surface'],
  ] as const) {
    container.style.color = 'var(--noro-' + token + ')';
    map.setPaintProperty(layer, property, getComputedStyle(container).color);
  }
  const tile = document.createElement('canvas');
  tile.width = tile.height = 16;
  const context = tile.getContext('2d');
  if (context) {
    container.style.color = 'var(--noro-warning)';
    context.strokeStyle = getComputedStyle(container).color;
    context.lineWidth = 3;
    for (const offset of [0, 16, 32]) {
      context.moveTo(0, offset);
      context.lineTo(16, offset - 16);
    }
    context.stroke();
    const image = context.getImageData(0, 0, 16, 16);
    if (map.hasImage('stripes')) map.updateImage('stripes', image);
    else map.addImage('stripes', image, { pixelRatio: 2 });
    map.setPaintProperty('hatch', 'fill-pattern', 'stripes');
  }
  container.style.removeProperty('color');
  container.style.removeProperty('color-scheme');
  // Tek malo tamnija: šuma, njiva i put moraju da se razlikuju i u tamnoj temi.
  map.setPaintProperty('streets', 'raster-brightness-max', dark ? 0.85 : 1);
}
