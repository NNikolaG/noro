import type { RasterSourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { ImageryConfig } from '../../../environments/environment-config';
import { grid, mapData, mapPoints, type MapParcel, type Point } from './map-data';

export function rasterSource({ tiles, tileSize, maxZoom, bounds }: ImageryConfig): RasterSourceSpecification {
  return { type: 'raster', tileSize, maxzoom: maxZoom, tiles: [tiles], ...bounds && { bounds } };
}

export function mapStyle(
  parcels: readonly MapParcel[], selected: MapParcel | null, center: Point, imagery: ImageryConfig | null,
): StyleSpecification {
  const id = selected?.id ?? '';
  return {
    version: 8,
    // Boje se postavljaju tek kad je mapa učitana; bez ovoga se pretapaju iz crne.
    transition: { duration: 0, delay: 0 },
    sources: {
      grid: { type: 'geojson', data: grid(center) },
      land: { type: 'geojson', data: mapData(parcels) },
      points: { type: 'geojson', data: mapPoints(parcels) },
      streets: {
        type: 'raster', tileSize: 256, maxzoom: 19,
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      },
      ...imagery && {
        satellite: rasterSource(imagery),
      },
    },
    layers: [
      { id: 'base', type: 'background' },
      {
        id: 'grid', source: 'grid', type: 'line',
        paint: { 'line-opacity': ['case', ['get', 'major'], 0.23, 0.085] },
      },
      { id: 'streets', type: 'raster', source: 'streets', layout: { visibility: 'none' } },
      ...imagery ? [{
        id: 'satellite', type: 'raster' as const, source: 'satellite', layout: { visibility: 'none' as const },
      }] : [],
      {
        id: 'land', type: 'fill', source: 'land', filter: ['==', 'kind', 'parcel'],
        paint: { 'fill-opacity': ['case', ['==', ['get', 'muted'], true], 0.03, 0.16] },
      },
      {
        id: 'change', type: 'fill', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'fill-opacity': 0.32 },
      },
      {
        id: 'hatch', type: 'fill', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'fill-opacity': 0.8 },
      },
      {
        id: 'rim', type: 'line', source: 'land', filter: ['==', 'kind', 'change'],
        paint: { 'line-width': 1.5 },
      },
      {
        id: 'casing', type: 'line', source: 'land', filter: ['==', 'kind', 'parcel'],
        paint: { 'line-width': 4, 'line-opacity': 0.65 }, layout: { visibility: 'none' },
      },
      {
        id: 'edges', type: 'line', source: 'land', filter: ['all', ['==', 'kind', 'parcel'], ['!=', 'muted', true]],
        paint: { 'line-width': 1.75 },
      },
      {
        id: 'muted', type: 'line', source: 'land', filter: ['all', ['==', 'kind', 'parcel'], ['==', 'muted', true]],
        paint: { 'line-width': 1.75, 'line-dasharray': [3, 2.5] },
      },
      {
        id: 'halo', type: 'line', source: 'land', filter: ['all', ['==', 'kind', 'parcel'], ['==', 'id', id]],
        paint: { 'line-width': 5, 'line-opacity': 0.85 },
      },
      {
        id: 'active', type: 'line', source: 'land', filter: ['all', ['==', 'kind', 'parcel'], ['==', 'id', id]],
        paint: { 'line-width': 2.5 },
      },
      {
        id: 'pins', type: 'circle', source: 'points', maxzoom: 14,
        paint: { 'circle-radius': 5, 'circle-stroke-width': 2 },
      },
      {
        id: 'focus', type: 'circle', source: 'points', maxzoom: 14, filter: ['==', 'id', id],
        paint: { 'circle-radius': 8, 'circle-stroke-width': 2 },
      },
    ],
  };
}
