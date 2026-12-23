from datetime import date, timedelta

import numpy as np

from noro_analysis import aws
from noro_analysis.pixel_detector import PixelSettings, detect

SETTINGS = PixelSettings(confirmations=3, min_area_ha=0.1)
PATCH = np.s_[5:9, 5:9]  # 0,16 ha


def forest() -> tuple[list[date], np.ndarray, np.ndarray]:
    dates = [date(y, 5, 1) + timedelta(days=10 * k) for y in (2021, 2022, 2023) for k in range(15)]
    noise = np.random.default_rng(1).normal(0, 0.02, (len(dates), 20, 20))
    return dates, 0.85 + noise, np.ones((20, 20), dtype=bool)


def test_small_clearing_is_found_where_it_is():
    dates, ndvi, inside = forest()
    cut = date(2023, 6, 15)
    ndvi[[i for i, d in enumerate(dates) if d >= cut], 5:9, 5:9] -= 0.4
    (alert,) = detect(dates, [ndvi, ndvi], inside, SETTINGS)
    seen = [d for d in dates if d >= cut]
    assert (alert.first_seen, alert.confirmed) == (seen[0], seen[2])
    expected = np.zeros_like(inside)
    expected[PATCH] = True
    assert (alert.mask == expected).all()


def test_cloud_over_clearing_delays_but_does_not_hide_it():
    dates, ndvi, inside = forest()
    after = [i for i, d in enumerate(dates) if d >= date(2023, 6, 15)]
    ndvi[after, 5:9, 5:9] -= 0.4
    ndvi[after[1], 5:9, 5:9] = np.nan
    (alert,) = detect(dates, [ndvi, ndvi], inside, SETTINGS)
    assert alert.confirmed == dates[after[3]]


def test_drought_and_passing_shadow_are_not_a_clearing():
    dates, ndvi, inside = forest()
    after = [i for i, d in enumerate(dates) if d >= date(2023, 7, 20)]
    ndvi[after] -= 0.3  # cela parcela posmeđi
    ndvi[after[0] - 2, 5:9, 5:9] -= 0.4  # senka na dva snimka
    ndvi[after[0] - 1, 5:9, 5:9] -= 0.4
    assert detect(dates, [ndvi, ndvi], inside, SETTINGS) == []


def test_offset_is_decided_from_pixels_not_from_flag():
    clear = np.ones((10, 10), dtype=bool)
    forest_red = np.full((10, 10), 280, dtype="uint16")
    assert not aws.offset_missing("04.00", "False", forest_red, clear)
    assert aws.offset_missing("04.00", "False", forest_red + 1000, clear)
    assert not aws.offset_missing("05.00", "True", forest_red + 1000, clear)
