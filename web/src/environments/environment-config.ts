// Tipovi su odvojeni jer razvojni build zamenjuje environment.ts (fileReplacements).

/** Paket koji se kupuje na vebu i njegove Paddle cene (`pri_...`) za godišnje i mesečno plaćanje. */
export interface PaddlePlan {
  /** Stalni kod paketa iz `GET /plans`; naziv i ograničenja stižu odande. */
  readonly code: string;
  readonly year: string;
  readonly month: string;
}

/** Paddle za kupovinu na vebu. Token je javan (client-side), API ključ nikad ne ide u veb. */
export interface PaddleConfig {
  readonly environment: 'sandbox' | 'production';
  readonly token: string;
  readonly plans: readonly PaddlePlan[];
}

/** Satelitska podloga kao rasterske pločice. Ključ u adresi je javan, pa mora biti ograničen na naš domen. */
export interface ImageryConfig {
  /** Adresa pločica sa {z}, {x} i {y}. */
  readonly tiles: string;
  readonly tileSize: number;
  readonly maxZoom: number;
  /** Područje slike [zapad, jug, istok, sever]. Van njega se ispod vidi ulična mapa. */
  readonly bounds?: [number, number, number, number];
  /** Obavezan navod provajdera i stranica sa uslovima. */
  readonly attribution: string;
  readonly attributionUrl: string;
}

export interface Environment {
  /** null: provajder satelitske podloge još nije izabran. */
  readonly imagery: ImageryConfig | null;
  /** Datum oštre slike sa javnog Esri servisa; besplatan je samo za nekomercijalnu upotrebu (../docs/satelitska-podloga.md). */
  readonly imageryDates: boolean;
  /** null: kupovina na vebu se ne nudi (produkcijski nalog kod Paddle-a još ne postoji). */
  readonly paddle: PaddleConfig | null;
}
