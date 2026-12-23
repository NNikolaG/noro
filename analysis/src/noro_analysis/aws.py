"""Sentinel-2 L2A isečci iz javne AWS arhive (earth-search STAC, `sentinel-2-l2a`).

Bez naloga i bez kvote. Za svaku parcelu se čuva mali isečak po snimku (crveni, NIR,
B8A, B12 i SCL) u `data/raw/aws/<case_id>/<dan>.npz`, pa se ponovo ne preuzima.

Na šta arhiva ume da prevari (provereno na pikselima 22. 12. 2026):
- Isti snimak postoji dvaput (`_0_` i `_1_`, stara i nova obrada). Uzima se jedan po
  danu: novija obrada, pa veći redni broj.
- `raster:bands` navodi offset −0,1 i kad je već oduzet (`earthsearch:boa_offset_applied`
  je true), a kod nekih snimaka je oduzet iako oznaka kaže false. Zato se u kešu čuvaju
  sirove vrednosti, a o offsetu odlučuje `offset_missing` iz samih piksela.

    uv run python -m noro_analysis.aws ID [ID...]
"""

from __future__ import annotations

import os
import sys
import time
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import numpy as np
import rasterio
import requests
from rasterio.features import geometry_mask
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from scipy import ndimage
from shapely.geometry import box, mapping
from shapely.geometry.base import BaseGeometry

from noro_analysis import s2
from noro_analysis.cases import Case, load_cases
from noro_analysis.parcels import to_utm, to_wgs84

STAC = "https://earth-search.aws.element84.com/v1/search"
RAW_DIR = s2.DATA_DIR / "raw" / "aws"
BANDS = {"red": 10, "nir": 10, "nir08": 20, "swir22": 20}  # kanal → rezolucija (m)
MASKED = (0, 1, 8, 9, 10, 11)  # iste SCL klase kao u `s2.EVALSCRIPT`
MONTHS = (4, 10)  # osnovica za maj–septembar traži i ±30 dana oko njega
MARGIN_M = 60
MAX_SCENE_CLOUD = 90
MIN_CLEAR = 0.3  # ispod ovoga detektor ne koristi snimak, pa se ostali kanali ne preuzimaju
THREADS = 16  # veza je usko grlo; sa više niti čitanja ističu

os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
os.environ.setdefault("GDAL_HTTP_TIMEOUT", "120")
os.environ.setdefault("GDAL_HTTP_MAX_RETRY", "4")
os.environ.setdefault("GDAL_HTTP_RETRY_DELAY", "1")


@dataclass(frozen=True)
class Stack:
    """Snimci jedne parcele na zajedničkoj mreži od 10 m; NaN je oblak ili van snimka."""

    dates: list[date]
    ndvi: np.ndarray  # (snimak, red, kolona)
    nbr: np.ndarray
    inside: np.ndarray  # piksel čije je središte u parceli
    transform: rasterio.Affine


def window_bounds(case: Case) -> tuple[float, float, float, float]:
    """Okvir parcele sa rezervom, poravnat na 20 m da se poklope svi kanali (UTM 34N)."""
    geom, _ = s2.target(case)
    minx, miny, maxx, maxy = geom.buffer(MARGIN_M).bounds
    return (
        20 * np.floor(minx / 20),
        20 * np.floor(miny / 20),
        20 * np.ceil(maxx / 20),
        20 * np.ceil(maxy / 20),
    )


def _search(body: dict) -> dict:
    for attempt in range(6):
        response = requests.post(STAC, json=body, timeout=60)
        if response.ok:
            return response.json()
        time.sleep(1 + attempt)
    response.raise_for_status()
    raise RuntimeError("STAC pretraga nije uspela")


def scenes(area: BaseGeometry, start: date, end: date) -> Iterator[dict]:
    body = {
        "collections": ["sentinel-2-l2a"],
        "intersects": mapping(area),
        "datetime": f"{start.isoformat()}T00:00:00Z/{end.isoformat()}T23:59:59Z",
        "query": {"eo:cloud_cover": {"lte": MAX_SCENE_CLOUD}},
        "limit": 100,
    }
    while True:
        page = _search(body)
        yield from page["features"]
        following = [link for link in page.get("links", []) if link["rel"] == "next"]
        if not following:
            return
        body = following[0]["body"]


def pick(features: list[dict], bounds) -> dict[str, dict]:
    """Jedan snimak po danu: ista pločica za celu seriju, novija obrada, veći broj."""

    def tile(f: dict) -> str:
        return f["id"].split("_")[1]

    def covers(f: dict) -> bool:
        t = f["assets"]["red"]["proj:transform"]
        return (
            tile(f).startswith("34")
            and t[2] <= bounds[0]
            and t[5] >= bounds[3]
            and t[2] + 109_800 >= bounds[2]
            and t[5] - 109_800 <= bounds[1]
        )

    whole = [f for f in features if covers(f)]
    if not whole:
        raise ValueError("nijedna pločica ne pokriva celu parcelu")
    chosen_tile = min(tile(f) for f in whole)

    def rank(f: dict) -> tuple[str, int]:
        return f["properties"].get("s2:processing_baseline", "00.00"), int(f["id"].split("_")[3])

    best: dict[str, dict] = {}
    for f in whole:
        day = f["properties"]["datetime"][:10]
        if tile(f) == chosen_tile and (day not in best or rank(f) > rank(best[day])):
            best[day] = f
    return best


def _read(feature: dict, asset: str, bounds) -> np.ndarray:
    with rasterio.open(feature["assets"][asset]["href"]) as src:
        window = from_bounds(*bounds, transform=src.transform).round_offsets().round_lengths()
        return src.read(1, window=window)


def fetch_scene(feature: dict, bounds, path: Path) -> bool:
    """Sačuva isečak; False kad je parcela pod oblakom pa su sačuvani samo SCL podaci."""
    scl = _read(feature, "scl", bounds)
    p = feature["properties"]
    meta = {
        "scene": feature["id"],
        "baseline": p.get("s2:processing_baseline", ""),
        "offset_applied": str(p.get("earthsearch:boa_offset_applied")),
    }
    clear = float((~np.isin(scl, MASKED)).mean())
    bands = {b: _read(feature, b, bounds) for b in BANDS} if clear >= MIN_CLEAR else {}
    temporary = path.with_suffix(".tmp.npz")
    np.savez_compressed(temporary, scl=scl, bounds=np.array(bounds), **meta, **bands)
    temporary.rename(path)
    return bool(bands)


def fetch(case: Case) -> None:
    bounds = window_bounds(case)
    folder = RAW_DIR / case.id
    folder.mkdir(parents=True, exist_ok=True)
    start, end = s2.time_range(case, date.today())
    area = to_wgs84(box(*bounds))
    seasons = [
        (date(y, MONTHS[0], 1), min(end, date(y, MONTHS[1], 31)))
        for y in range(start.year, end.year + 1)
        if date(y, MONTHS[0], 1) <= end
    ]
    with ThreadPoolExecutor(4) as pool:
        found = [f for part in pool.map(lambda s: list(scenes(area, *s)), seasons) for f in part]
    todo = {d: f for d, f in pick(found, bounds).items() if not (folder / f"{d}.npz").exists()}

    def one(item: tuple[str, dict]) -> bool | None:
        day, feature = item
        try:
            return fetch_scene(feature, bounds, folder / f"{day}.npz")
        except rasterio.errors.RasterioIOError as error:
            print(f"  {case.id} {day}: {error}", flush=True)
            return None

    with ThreadPoolExecutor(THREADS) as pool:
        results = list(pool.map(one, todo.items()))
    print(
        f"{case.id}: novih {len(todo)}, čistih {results.count(True)}, "
        f"neuspelih {results.count(None)}, ukupno {len(list(folder.glob('*.npz')))}",
        flush=True,
    )


def offset_missing(baseline: str, applied: str, red: np.ndarray, clear: np.ndarray) -> bool:
    """Da li sirovim vrednostima još treba oduzeti 1000.

    Od obrade 04.00 ESA dodaje 1000, pa ispod toga skoro da nema piksela dok se offset
    ne oduzme. Ako ih ima, oduzet je, šta god da oznaka kaže.
    """
    if baseline < "04.00" or applied == "True" or not clear.any():
        return False
    return bool(np.percentile(red[clear], 5) >= 1000)


def _index(high: np.ndarray, low: np.ndarray) -> np.ndarray:
    total = high + low
    return np.where(total > 0, (high - low) / np.where(total > 0, total, 1), np.nan)


def load(case: Case, cloud_buffer_px: int = 0) -> Stack:
    """Keš parcele kao indeksi po pikselu. `cloud_buffer_px` širi masku oblaka."""
    bounds = window_bounds(case)
    dates, ndvi, nbr = [], [], []
    for path in sorted((RAW_DIR / case.id).glob("????-??-??.npz")):
        with np.load(path) as d:
            if "red" not in d:
                continue
            up = {
                b: (d[b] if res == 10 else np.kron(d[b], np.ones((2, 2), d[b].dtype)))
                for b, res in BANDS.items()
            }
            scl = np.kron(d["scl"], np.ones((2, 2), "uint8"))
            baseline, applied = str(d["baseline"]), str(d["offset_applied"])
        cloud = np.isin(scl, (8, 9, 10))
        if cloud_buffer_px:
            cloud = ndimage.binary_dilation(cloud, iterations=cloud_buffer_px)
        bad = np.isin(scl, MASKED) | cloud | np.any([v == 0 for v in up.values()], axis=0)
        shift = 1000.0 if offset_missing(baseline, applied, up["red"], ~bad) else 0.0
        v = {b: np.maximum(a.astype("float32") - shift, 0) for b, a in up.items()}
        dates.append(date.fromisoformat(path.stem))
        ndvi.append(np.where(bad, np.nan, _index(v["nir"], v["red"])))
        nbr.append(np.where(bad, np.nan, _index(v["nir08"], v["swir22"])))
    transform = from_origin(bounds[0], bounds[3], 10, 10)
    inside = polygon_mask(s2.target(case)[0], ndvi[0].shape, transform)
    return Stack(dates, np.stack(ndvi), np.stack(nbr), inside, transform)


def polygon_mask(geom_utm: BaseGeometry, shape: tuple[int, int], transform) -> np.ndarray:
    return geometry_mask([geom_utm], out_shape=shape, transform=transform, invert=True)


def change_mask(change: Case, stack: Stack, buffer_m: float = 0) -> np.ndarray:
    geom = to_utm(change.geometry).buffer(buffer_m)
    return polygon_mask(geom, stack.inside.shape, stack.transform)


def main(ids: list[str]) -> None:
    by_id = {c.id: c for c in load_cases()}
    for case_id in ids:
        fetch(by_id[case_id])


if __name__ == "__main__":
    main(sys.argv[1:])
