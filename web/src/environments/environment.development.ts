import type { Environment } from './environment-config';

/** Razvoj: Paddle sandbox. Probna kartica 4242 4242 4242 4242, bilo koji budući datum, CVC 100. */
export const environment: Environment = {
  // Proba: samo okolina Užica i Požege, iz lokalnog skladišta (../docs/satelitska-podloga.md).
  imagery: {
    tiles: 'http://localhost:8081/cog/tiles/WebMercatorQuad/{z}/{x}/{y}.webp?tilesize=512&url=s3://noro/basemap/uzice-pozega-2026-07-29-v2.tif',
    tileSize: 512,
    maxZoom: 13,
    bounds: [19.77, 43.27, 21.12, 44.25],
    attribution: 'Sadrži izmenjene Copernicus Sentinel podatke 2026',
    attributionUrl: '/terms#tacka-9',
  },
  imageryDates: true,
  paddle: {
    environment: 'sandbox',
    token: 'test_1313ab487151612c224db45b4f5',
    plans: [
      { code: 'cuvar', year: 'pri_01ma328qxc372pcf0aqafg9cbp', month: 'pri_01ma3292zdnn0kxnm74v9pfe81' },
      { code: 'imanje', year: 'pri_01ma327kr5t6b0pzc12ay65sxb', month: 'pri_01ma327zw3qb2sa8rdde3yf74p' },
    ],
  },
};
