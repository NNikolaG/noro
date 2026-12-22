"""Detektor promene: merenja jedne parcele ulaz, upozorenja izlaz.

Čista funkcija bez mreže i fajlova, da bi se kasnije prenela u SQL ili `processing/`.
Ulaz može da ima više serija (`sensor`: `s2`, `s1-asc`, `s1-desc`); svaka ima svoju
osnovicu, a potvrda može doći iz druge serije (optički pad pa radarski, ili obrnuto).

Kako radi:
1. Snimak je upotrebljiv ako je dovoljno piksela bez oblaka (`valid_fraction`) i ako
   senka oblaka ne pokriva previše (`scl_shadow`).
2. Za svaki upotrebljiv snimak osnovica je medijana istog indeksa iste serije na
   upotrebljivim snimcima iz prethodnih godina, u istom dobu godine (± `season_days`).
   Tako se jesenje žutilo i zima porede sa jeseni i zimom, a ne sa letom.
3. Snimak je sumnjiv kad je bar jedan indeks pao ispod osnovice za više od praga.
   U vegetaciji (`season`) važi `thresholds`, van nje `off_season`. Optički indeksi
   van vegetacije skaču i na mirnoj šumi (listopadna šuma bez lišća, žutilo, sneg na
   ivicama), pa ih podrazumevano nema u `off_season`; snimak bez ijednog indeksa koji
   se gleda preskače se, ne prekida niz.
4. Upozorenje ide tek kad je `confirmations` gledanih snimaka zaredom sumnjivo:
   jedan snimak sa senkom ili izmaglicom koju maska ne uhvati ne diže uzbunu.
5. Posle upozorenja osnovica počinje iznova od prvog sumnjivog snimka, a optika se
   ponovo ocenjuje tek kad je prozor osnovice ceo (vidi `detect`).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta

import numpy as np
import pandas as pd


@dataclass(frozen=True)
class Settings:
    # Pad ispod osnovice od kog je snimak sumnjiv, po indeksu (NDVI i NBR u jedinicama
    # indeksa, VV i VH u dB). Indeks kog nema u rečniku se ne gleda.
    thresholds: dict[str, float] = field(default_factory=lambda: {"ndvi": 0.2, "nbr": 0.2})
    off_season: dict[str, float] = field(default_factory=dict)
    season: tuple[int, ...] = (5, 6, 7, 8, 9)  # meseci vegetacije, u kojima važi `thresholds`
    statistic: str = "p50"  # kolona merenja: mean, p50, p25, p10, p5, p2
    # Ako je zadato, meri se razlika `statistic − relative_to` istog snimka, npr. p10 − p50:
    # koliko je donji deo parcele ispod njene sredine. Seča na delu parcele spusti samo
    # donji deo, a suša, žutilo i izmaglica pomere celu parcelu pa se razlika ne menja.
    relative_to: str | None = None
    min_valid_fraction: float = 0.8
    max_shadow: float = 1.0  # 1.0: senka ne isključuje snimak (sveže zgarište je često "senka")
    season_days: int = 30
    min_baseline: int = 3  # najmanje snimaka u osnovici
    confirmations: int = 2
    # Posle upozorenja se snimci ne ocenjuju dok ne prođe godina i `season_days` od prvog
    # sumnjivog. Ranije bi prozor osnovice bio odsečen na početku: maj bi se poredio samo
    # sa kasnijim, zelenijim danima, pa bi kasno listanje izgledalo kao nova seča.
    wait_full_baseline: bool = True


@dataclass(frozen=True)
class Alert:
    first_seen: date  # prvi sumnjiv snimak
    confirmed: date  # snimak koji je potvrdio promenu; tada ide upozorenje
    drops: dict[str, float]  # pad po indeksu (osnovica − vrednost), srednji na potvrdnim snimcima
    sensors: tuple[str, ...]  # serije čiji su snimci potvrdili promenu


def anomalies(samples: pd.DataFrame, settings: Settings) -> pd.DataFrame:
    """Odstupanje od osnovice po upotrebljivom snimku, hronološki.

    `samples` su redovi u obliku `Sample` za jednu parcelu. Izlaz ima kolone
    `acquired`, `sensor` i `delta_<indeks>` za svaki indeks iz podešavanja; NaN kad
    indeksa nema u toj seriji ili nema dovoljno osnovice.
    """
    usable = samples[
        (samples["valid_fraction"] >= settings.min_valid_fraction)
        & ~(samples["scl_shadow"] > settings.max_shadow)
    ]
    parts = [
        _series_anomalies(series, sensor, settings) for sensor, series in usable.groupby("sensor")
    ]
    if not parts:
        return pd.DataFrame(columns=["acquired", "sensor", *_columns(settings)])
    return (
        pd.concat(parts).sort_values(["acquired", "sensor"], kind="stable").reset_index(drop=True)
    )


def _indices(settings: Settings) -> list[str]:
    return list(dict.fromkeys([*settings.thresholds, *settings.off_season]))


def _columns(settings: Settings) -> list[str]:
    return [f"delta_{index}" for index in _indices(settings)]


def _series_anomalies(series: pd.DataFrame, sensor: str, settings: Settings) -> pd.DataFrame:
    wide = series.pivot_table(
        index="acquired", columns="index", values=settings.statistic, aggfunc="first"
    ).sort_index()
    if settings.relative_to:
        wide = (
            wide
            - series.pivot_table(
                index="acquired", columns="index", values=settings.relative_to, aggfunc="first"
            ).sort_index()
        )
    dates = pd.DatetimeIndex(wide.index)
    day = dates.day_of_year.to_numpy()
    year = dates.year.to_numpy()
    out = pd.DataFrame({"acquired": dates.date, "sensor": sensor})
    for index in _indices(settings):
        values = wide[index].to_numpy() if index in wide else np.full(len(wide), np.nan)
        delta = np.full(len(values), np.nan)
        for i in range(len(values)):
            if np.isnan(values[i]):
                continue
            season_gap = np.abs((day - day[i] + 182) % 365 - 182)
            base = values[(year < year[i]) & (season_gap <= settings.season_days)]
            base = base[~np.isnan(base)]
            if len(base) >= settings.min_baseline:
                delta[i] = values[i] - np.median(base)
        out[f"delta_{index}"] = delta
    return out


def detect(samples: pd.DataFrame, settings: Settings | None = None) -> list[Alert]:
    """Upozorenja za jednu parcelu, hronološki.

    Posle upozorenja stanje posle promene je nova normala: osnovica se gradi samo od
    snimaka od prvog sumnjivog nadalje, pa ista seča ne stiže ponovo sledeće zime, a
    nova promena se vidi tek kad se skupi godina nove osnovice (uz `wait_full_baseline`
    i još `season_days`).
    """
    settings = settings or Settings()
    alerts: list[Alert] = []
    while True:
        since = alerts[-1].first_seen if alerts else None
        part = samples if since is None else samples[samples["acquired"] >= since]
        judge_from = None
        if since is not None and settings.wait_full_baseline:
            judge_from = since + timedelta(days=365 + settings.season_days)
        alert = _first_alert(part, settings, judge_from)
        if alert is None or (since is not None and alert.first_seen <= since):
            return alerts
        alerts.append(alert)


def _first_alert(
    samples: pd.DataFrame, settings: Settings, judge_from: date | None = None
) -> Alert | None:
    indices = _indices(settings)
    table = anomalies(samples, settings)
    if judge_from is not None:
        table = table[table["acquired"] >= judge_from]
    in_season = np.array([d.month in settings.season for d in table["acquired"]], dtype=bool)
    limits = np.where(
        in_season[:, None],
        [-settings.thresholds.get(i, np.nan) for i in indices],
        [-settings.off_season.get(i, np.nan) for i in indices],
    )
    deltas = table[_columns(settings)].to_numpy(dtype=float).reshape(len(table), len(indices))
    watched = ~np.isnan(deltas) & ~np.isnan(limits)
    keep = watched.any(axis=1)
    table, deltas, limits, watched = table[keep], deltas[keep], limits[keep], watched[keep]
    with np.errstate(invalid="ignore"):
        suspicious = (watched & (deltas <= limits)).any(axis=1)

    run = 0
    for i in range(len(table)):
        run = run + 1 if suspicious[i] else 0
        if run >= settings.confirmations:
            span = slice(i - run + 1, i + 1)
            return Alert(
                first_seen=table["acquired"].iloc[span.start],
                confirmed=table["acquired"].iloc[i],
                drops={
                    index: float(-deltas[span, k][watched[span, k]].mean())
                    for k, index in enumerate(indices)
                    if watched[span, k].any()
                },
                sensors=tuple(dict.fromkeys(table["sensor"].iloc[span])),
            )
    return None


# Podešavanja izabrana u fazi 0 (RESULTS.md). Optika: pad od 0,2 u vegetaciji, dva
# snimka zaredom. Deo parcele: donjih 5% parcele padne 0,2 više od njene medijane, četiri
# snimka zaredom (seča na 10–30% parcele ne pomeri medijanu). Radar: pad VH od 2,5 dB
# cele godine, tri snimka zaredom iz oba prolaza (zimi smrznuto tlo i sneg spuste VH
# mirne šume i do 3 dB na jednom snimku). Radar posle upozorenja ne čeka ceo prozor
# osnovice: kasno listanje ga ne vara, a čekanje bi odložilo novu zimsku seču.
OPTICAL = Settings()
PARTIAL = Settings(statistic="p5", relative_to="p50", confirmations=4)
RADAR = Settings(
    thresholds={"vh": 2.5}, off_season={"vh": 2.5}, confirmations=3, wait_full_baseline=False
)
SAME_CHANGE_DAYS = 183


def detect_parcel(
    samples: pd.DataFrame,
    optical: Settings = OPTICAL,
    radar: Settings = RADAR,
    partial: Settings | None = PARTIAL,
) -> list[Alert]:
    """Upozorenja za parcelu iz optike (cela parcela i njen deo) i radara.

    Ako drugi senzor javi promenu u roku od `SAME_CHANGE_DAYS` posle prvog, to je
    ista promena (radar vidi zimsku seču, optika je potvrdi u maju): ostaje jedno
    upozorenje sa prvim datumom, a `sensors` kaže ko ju je sve video.
    """
    is_optical = samples["sensor"] == "s2"
    found = detect(samples[is_optical], optical) + detect(samples[~is_optical], radar)
    if partial is not None:
        found += detect(samples[is_optical], partial)
    merged: list[Alert] = []
    for alert in sorted(found, key=lambda a: a.confirmed):
        last = merged[-1] if merged else None
        if last and (alert.confirmed - last.confirmed).days <= SAME_CHANGE_DAYS:
            merged[-1] = Alert(
                first_seen=min(last.first_seen, alert.first_seen),
                confirmed=last.confirmed,
                drops=last.drops | {k: v for k, v in alert.drops.items() if k not in last.drops},
                sensors=tuple(dict.fromkeys(last.sensors + alert.sensors)),
            )
        else:
            merged.append(alert)
    return merged
