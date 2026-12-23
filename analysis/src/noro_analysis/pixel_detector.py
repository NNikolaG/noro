"""Detektor po pikselu: snimci jedne parcele ulaz, površine promene izlaz.

Čista funkcija, bez mreže i fajlova. Isto pravilo kao `detector.detect`, samo se ne gleda
percentil parcele nego svaki piksel:
1. Osnovica piksela je medijana njegovih vrednosti iz istog doba prethodnih godina.
2. Piksel je sumnjiv kad padne za `drop` ispod osnovice. Uz `common_quantile` se prvo
   oduzme zajednički pomak cele parcele (suša, kasno listanje, izmaglica).
3. Piksel je potvrđen posle `confirmations` svojih čistih snimaka zaredom. Oblak nad
   jednim delom parcele ne zaustavlja ostale piksele.
4. Upozorenje ide kad susedni potvrđeni pikseli zajedno pokriju `min_area_ha`.
5. Posle upozorenja osnovica počinje iznova, kao u `detector.detect`.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
from scipy import ndimage

PIXEL_HA = 0.01  # 10 m × 10 m


@dataclass(frozen=True)
class PixelSettings:
    drop: float = 0.2
    require_both: bool = False  # i NDVI i NBR moraju da padnu; inače je dovoljan jedan
    common_quantile: float | None = 0.5  # kvantil odstupanja parcele koji se oduzima
    confirmations: int = 3
    min_area_ha: float = 0.1
    season: tuple[int, ...] = (5, 6, 7, 8, 9)
    season_days: int = 30
    min_baseline: int = 3
    min_valid_fraction: float = 0.3


@dataclass(frozen=True)
class PixelAlert:
    first_seen: date
    confirmed: date
    mask: np.ndarray  # potvrđena površina na dan upozorenja

    @property
    def area_ha(self) -> float:
        return float(self.mask.sum()) * PIXEL_HA


def deltas(
    dates: list[date], values: np.ndarray, inside: np.ndarray, settings: PixelSettings
) -> np.ndarray:
    """Odstupanje svakog piksela od osnovice; NaN van parcele, sezone i bez osnovice."""
    day = np.array([d.timetuple().tm_yday for d in dates])
    year = np.array([d.year for d in dates])
    out = np.full((len(dates), int(inside.sum())), np.nan, dtype="float32")
    pixels = values[:, inside]
    for i, acquired in enumerate(dates):
        if acquired.month not in settings.season:
            continue
        gap = np.abs((day - day[i] + 182) % 365 - 182)
        base = pixels[(year < year[i]) & (gap <= settings.season_days)]
        known = (~np.isnan(base)).sum(axis=0) >= settings.min_baseline
        if known.any():
            out[i, known] = pixels[i, known] - np.nanmedian(base[:, known], axis=0)
    return out


def _suspicious(delta: np.ndarray, settings: PixelSettings) -> tuple[np.ndarray, np.ndarray]:
    """(sumnjiv, gledan) po snimku i pikselu; `delta` je (indeks, snimak, piksel)."""
    watched = ~np.isnan(delta).any(axis=0)
    enough = watched.mean(axis=1) >= settings.min_valid_fraction
    watched &= enough[:, None]
    if settings.common_quantile is not None:
        delta = delta.copy()
        for i in np.flatnonzero(enough):
            common = np.quantile(delta[:, i][:, watched[i]], settings.common_quantile, axis=1)
            # Samo zajednički pad: zelenija parcela ne sme da napravi sumnjive piksele.
            delta[:, i] -= np.minimum(common, 0)[:, None]
    with np.errstate(invalid="ignore"):
        low = delta <= -settings.drop
    return (low.all(axis=0) if settings.require_both else low.any(axis=0)) & watched, watched


def _first(dates, delta, inside, settings: PixelSettings) -> PixelAlert | None:
    suspicious, watched = _suspicious(delta, settings)
    run = np.zeros(delta.shape[2], dtype=int)
    began = np.zeros(delta.shape[2], dtype=int)
    for i in range(len(dates)):
        if not watched[i].any():
            continue
        began = np.where(suspicious[i] & (run == 0), i, began)
        run = np.where(watched[i], np.where(suspicious[i], run + 1, 0), run)
        confirmed = np.zeros(inside.shape, dtype=bool)
        confirmed[inside] = run >= settings.confirmations
        # Po ivici, ne i po uglu: pomeraj između snimaka pravi tanke kose nizove.
        labels, count = ndimage.label(confirmed)
        if not count:
            continue
        sizes = np.bincount(labels.ravel()) * PIXEL_HA
        large = np.flatnonzero(sizes >= settings.min_area_ha - 1e-9)
        mask = np.isin(labels, large[large > 0])
        if mask.any():
            return PixelAlert(dates[int(np.median(began[mask[inside]]))], dates[i], mask)
    return None


def detect(
    dates: list[date],
    indices: list[np.ndarray],
    inside: np.ndarray,
    settings: PixelSettings,
) -> list[PixelAlert]:
    """Upozorenja hronološki. `indices` su nizovi (snimak, red, kolona), NaN je oblak."""
    alerts: list[PixelAlert] = []
    while True:
        since = alerts[-1].first_seen if alerts else None
        keep = [i for i, d in enumerate(dates) if since is None or d >= since]
        part = [dates[i] for i in keep]
        delta = np.stack([deltas(part, v[keep], inside, settings) for v in indices])
        if since is not None:
            wait = since + timedelta(days=365 + settings.season_days)
            delta[:, [d < wait for d in part]] = np.nan
        alert = _first(part, delta, inside, settings)
        if alert is None or (since is not None and alert.first_seen <= since):
            return alerts
        alerts.append(alert)
