"""Proba detektora po pikselu na oko 20 parcela, uporedo sa postojećim detektorom.

Izbor (stalno seme, pre ijednog rezultata):
- promašene: svako mesto od 2019. na kome postojeći detektor (optika i radar) nema
  nijedno upozorenje, po jedna parcela (naizmenično 10% i 30%). Za 2018. arhiva nema
  dovoljno snimaka za osnovicu (2016–2017).
- pogođene: 5 sa drugih mesta; mirne: 5 kvadrata od 36 ha.
Svaka grupa je podeljena na `tune` (podešavanje) i `final` (konačna ocena).

    uv run python -m noro_analysis.pixel_pilot cases
    uv run python -m noro_analysis.pixel_pilot tune     # samo skup za podešavanje
    uv run python -m noro_analysis.pixel_pilot final    # zaključana pravila

Pogodak je upozorenje u prozoru iz `evaluate` čija je bar polovina površine na Hansen
gubitku (sa rezervom od jednog Landsat piksela). Upozorenje drugde na parceli je lažno.
Merilo za podešavanje, zadato unapred: najviše (pogoci − lažna), pa manje lažnih, pa
strože pravilo (više potvrda, veća površina, veći pad).
"""

from __future__ import annotations

import itertools
import random
import sys
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from datetime import date, timedelta
from functools import cache

import numpy as np
import pandas as pd

from noro_analysis import aws
from noro_analysis.cases import Case, Expected, load_cases
from noro_analysis.detector import detect_parcel
from noro_analysis.evaluate import GRACE_DAYS, evaluate, load_samples, outcome
from noro_analysis.pixel_detector import PixelAlert, PixelSettings, detect

SEED = 20261222
FIRST_YEAR = 2019
HITS = STABLE = 5


@dataclass(frozen=True)
class Pick:
    case: Case
    group: str  # promašena, pogođena, mirna
    split: str  # tune ili final


def _alternate(parcels: list[Case]) -> list[Case]:
    """Po jedna parcela sa mesta: gde su moguće obe, uzima se ređi udeo do sada."""
    sites: dict[str, list[Case]] = {}
    for c in parcels:
        sites.setdefault(c.parent, []).append(c)
    chosen: list[Case] = []
    for options in sorted(sites.values(), key=len):
        small = sum((c.change_fraction or 0) < 0.2 for c in chosen)
        want_small = small <= len(chosen) - small
        options.sort(key=lambda c: ((c.change_fraction or 0) < 0.2) != want_small)
        chosen.append(options[0])
    return chosen


def picks() -> list[Pick]:
    parcels = [c for c in load_cases() if c.ready and c.parent]
    old = {o.case.id: o for o in evaluate(parcels, load_samples())}
    change = [
        c for c in parcels if c.expected == Expected.CHANGE and c.event_start.year >= FIRST_YEAR
    ]
    missed = _alternate([c for c in change if not old[c.id].hit and not old[c.id].false_alerts])
    used = {c.parent for c in missed}
    rng = random.Random(SEED)
    hit = _alternate([c for c in change if old[c.id].hit and c.parent not in used])
    hit = rng.sample(sorted(hit, key=lambda c: c.id), HITS)
    stable = [c for c in parcels if c.expected == Expected.NO_CHANGE]
    stable = rng.sample(sorted(stable, key=lambda c: c.id), STABLE)
    out = []
    for name, group in (("promašena", missed), ("pogođena", hit), ("mirna", stable)):
        group = sorted(group, key=lambda c: c.id)
        rng.shuffle(group)
        half = len(group) // 2
        out += [Pick(c, name, "tune" if i < half else "final") for i, c in enumerate(group)]
    return out


# Zaključano 23. 12. 2026. posle `tune`, pre prvog `final`. Ne menjati po konačnoj oceni.
LOCKED: PixelSettings | None = PixelSettings(
    drop=0.25, require_both=True, common_quantile=0.5, confirmations=4, min_area_ha=0.2
)
CLOUD_BUFFER_PX = 2
PLACE_BUFFER_M = 30
GRID = [
    PixelSettings(
        drop=drop,
        require_both=both,
        common_quantile=common,
        confirmations=confirmations,
        min_area_ha=area,
    )
    for drop, both, common, confirmations, area in itertools.product(
        (0.15, 0.2, 0.25), (False, True), (None, 0.5, 0.75), (2, 3, 4), (0.05, 0.1, 0.2)
    )
]


@dataclass(frozen=True)
class Result:
    pick: Pick
    hit: PixelAlert | None
    early: int  # na mestu gubitka, ali pre prozora
    elsewhere: int  # van gubitka, ili bilo gde na mirnoj šumi
    precision: float = float("nan")  # deo javljene površine koji je na gubitku
    recall: float = float("nan")  # deo gubitka koji je javljen
    shift_m: float = float("nan")  # razmak središta javljene površine i gubitka
    change_ha: float = float("nan")


@cache
def all_cases() -> dict[str, Case]:
    return {c.id: c for c in load_cases()}


@cache
def stack_of(case_id: str) -> aws.Stack:
    return aws.load(all_cases()[case_id], CLOUD_BUFFER_PX)


def judge(pick: Pick, settings: PixelSettings) -> Result:
    case, stack = pick.case, stack_of(pick.case.id)
    alerts = detect(stack.dates, [stack.ndvi, stack.nbr], stack.inside, settings)
    if case.expected == Expected.NO_CHANGE:
        return Result(pick, None, 0, len(alerts))
    change = all_cases()[case.parent]
    near = aws.change_mask(change, stack, PLACE_BUFFER_M)
    end = case.event_end + timedelta(days=GRACE_DAYS[case.geometry_source])
    alerts = [a for a in alerts if a.confirmed <= end]
    placed = [a for a in alerts if near[a.mask].mean() >= 0.5]
    hit = next((a for a in placed if a.confirmed >= case.event_start), None)
    early = sum(a.confirmed < case.event_start for a in placed)
    elsewhere = len(alerts) - len(placed)
    if hit is None:
        return Result(pick, None, early, elsewhere)
    exact = aws.change_mask(change, stack) & stack.inside
    both = (hit.mask & exact).sum()
    centers = [np.array(np.nonzero(m)).mean(axis=1) for m in (hit.mask, exact)]
    return Result(
        pick,
        hit,
        early,
        elsewhere,
        both / hit.mask.sum(),
        both / exact.sum(),
        float(np.hypot(*(centers[0] - centers[1]))) * 10,
        exact.sum() / 100,
    )


def parcel_samples(case_id: str) -> pd.DataFrame:
    """Isti AWS snimci kao statistika parcele, da i postojeći detektor radi na njima."""
    stack = aws.load(all_cases()[case_id])
    rows = []
    for i, day in enumerate(stack.dates):
        for index, values in (("ndvi", stack.ndvi), ("nbr", stack.nbr)):
            v = values[i][stack.inside]
            clear = v[~np.isnan(v)]
            if len(clear):
                p5, p50 = np.percentile(clear, (5, 50))
                rows.append((day, "s2", index, p5, p50, len(clear) / len(v), 0.0))
    names = ["acquired", "sensor", "index", "p5", "p50", "valid_fraction", "scl_shadow"]
    return pd.DataFrame(rows, columns=names)


def _score(settings: PixelSettings, chosen: list[Pick]) -> dict:
    results = [judge(p, settings) for p in chosen]
    hits, early = sum(r.hit is not None for r in results), sum(r.early for r in results)
    wrong = sum(r.elsewhere for r in results)
    return {
        "drop": settings.drop,
        "both": settings.require_both,
        "common": settings.common_quantile,
        "conf": settings.confirmations,
        "area": settings.min_area_ha,
        "hits": hits,
        "early": early,
        "wrong": wrong,
        "score": hits - wrong,
        "missed": ",".join(r.pick.case.id[5:] for r in results if not r.hit and r.change_ha),
    }


def tune(chosen: list[Pick]) -> pd.DataFrame:
    with ProcessPoolExecutor() as pool:
        table = pd.DataFrame(pool.map(_score, GRID, [chosen] * len(GRID), chunksize=6))
    order = ["score", "wrong", "conf", "area", "drop"]
    return table.sort_values(order, ascending=[False, True, False, False, False])


def report(chosen: list[Pick], settings: PixelSettings) -> pd.DataFrame:
    samples = load_samples()
    by_case = dict(tuple(samples.groupby("case_id")))
    rows = []
    for p in chosen:
        case = p.case
        own = by_case[case.id]
        old = {
            "optika+radar": outcome(case, own, detect_parcel),
            "optika": outcome(case, own[own["sensor"] == "s2"], detect_parcel),
            "optika AWS": outcome(case, parcel_samples(case.id), detect_parcel),
        }
        new = judge(p, settings)
        # Isti gubitak kao sopstvena parcela: najraniji dan koji postojeći detektor može.
        parent = None
        if case.parent and case.expected == Expected.CHANGE:
            whole = by_case[case.parent]
            parent = outcome(
                all_cases()[case.parent], whole[whole["sensor"] == "s2"], detect_parcel
            )

        def day(alert) -> date | str:
            return alert.confirmed if alert else "-"

        rows.append(
            {
                "slučaj": case.id,
                "grupa": p.group,
                **{k: day(o.hit) for k, o in old.items()},
                "piksel": day(new.hit),
                "ceo gubitak": day(parent.hit) if parent else "-",
                **{f"lažno {k}": o.false_alerts for k, o in old.items()},
                "lažno piksel": new.elsewhere,
                "rano piksel": new.early,
                "ha": new.change_ha,
                "javljeno ha": new.hit.area_ha if new.hit else np.nan,
                "preciznost": new.precision,
                "obuhvat": new.recall,
                "pomak m": new.shift_m,
            }
        )
    return pd.DataFrame(rows)


def main(args: list[str]) -> None:
    pd.set_option("display.width", 250, "display.max_columns", 40, "display.max_rows", 400)
    command = args[0] if args else "cases"
    if command == "cases":
        for p in picks():
            print(p.split, p.group, p.case.id, p.case.area_ha, p.case.change_fraction)
        return
    chosen = [p for p in picks() if p.split == command]
    if command == "tune":
        table = tune(chosen)
        table.to_csv(aws.s2.DATA_DIR / "samples" / "pixel-tune.csv", index=False)
        print(table.head(40).to_string(index=False))
    if LOCKED is None:
        return
    print(LOCKED)
    table = report(chosen, LOCKED)
    table.to_csv(aws.s2.DATA_DIR / "samples" / f"pixel-{command}.csv", index=False)
    print(table.round(2).T.to_string())


if __name__ == "__main__":
    main(sys.argv[1:])
