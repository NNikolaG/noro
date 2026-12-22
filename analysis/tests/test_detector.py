from datetime import date
from pathlib import Path

from noro_analysis.detector import OPTICAL, Settings, detect, detect_parcel
from noro_analysis.sample import read_samples

# Gabrovnica (EMSR914 AOI03): požar posle 26. 7. 2026, prvi snimak sa zgarištem 5. 8.
# Snimak 6. 7. ima pravu senku oblaka (NDVI pao sa ~0,87 na ~0,63), a sledeći je čist.
SAMPLES = Path(__file__).parent / "fixtures" / "s2-samples-gabrovnica.csv"


def gabrovnica():
    samples = read_samples(SAMPLES)
    samples["acquired"] = samples["acquired"].dt.date
    return samples


def test_one_shadowed_scene_is_not_an_alert_but_the_fire_is():
    alerts = detect(gabrovnica())

    assert [(a.first_seen, a.confirmed) for a in alerts] == [(date(2026, 8, 5), date(2026, 8, 8))]
    assert alerts[0].drops["nbr"] > 0.2


def test_without_confirmation_the_shadow_raises_a_false_alert():
    alerts = detect(gabrovnica(), Settings(confirmations=1))

    assert alerts[0].confirmed == date(2026, 7, 6)


# Hansen gubitak 2020 (0,3–1 ha): seča zimi; radar je vidi u januaru, optika tek u junu.
WINTER_CLEARING = Path(__file__).parent / "fixtures" / "samples-winter-clearing.csv"


def test_radar_reports_a_winter_clearing_once_and_optics_confirm_it():
    samples = read_samples(WINTER_CLEARING)
    samples["acquired"] = samples["acquired"].dt.date

    alerts = detect_parcel(samples)

    assert len(alerts) == 1
    assert alerts[0].confirmed == date(2020, 1, 19)
    assert set(alerts[0].sensors) == {"s1-asc", "s1-desc", "s2"}


# Hansen gubitak 2022 (1,3 ha) usred šume, na parceli od 4,4 ha: seča je 30% parcele.
PARTIAL_CLEARING = Path(__file__).parent / "fixtures" / "s2-samples-partial-clearing.csv"


def test_clearing_on_a_third_of_the_parcel_is_seen_only_below_its_median():
    samples = read_samples(PARTIAL_CLEARING)
    samples["acquired"] = samples["acquired"].dt.date

    assert detect(samples, OPTICAL) == []
    alerts = detect_parcel(samples)

    assert [(a.first_seen, a.confirmed) for a in alerts] == [(date(2022, 5, 21), date(2022, 6, 15))]


# Hansen gubitak 2025 (0,5 ha kod Raške): upozorenje u maju 2025, a šuma u maju 2026. kasno
# lista i do kraja juna se vrati na prošlogodišnju vrednost.
LATE_LEAVES = Path(__file__).parent / "fixtures" / "s2-samples-late-leaves.csv"


def test_late_leaves_a_year_after_an_alert_are_not_a_new_clearing():
    samples = read_samples(LATE_LEAVES)
    samples["acquired"] = samples["acquired"].dt.date

    assert [a.confirmed for a in detect_parcel(samples)] == [date(2025, 5, 15)]
    impatient = detect(samples, Settings(wait_full_baseline=False))
    assert [a.confirmed for a in impatient] == [date(2025, 5, 15), date(2026, 5, 27)]
