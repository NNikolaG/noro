# Proba: detekcija piksel po piksel

Stanje 23. 12. 2026. **Zaključak: na konačnom skupu nije bolja od postojećeg detektora.** Pun skup se ne preporučuje.

## Postavka

- **Podaci:** Sentinel-2 L2A iz javne AWS arhive, april–oktobar, bez CDSE kvote.
- **Slučajevi:** 21 parcela iz `cases/hansen-parcels.geojson`: 11 seča bez ijednog upozorenja postojećeg detektora, 5 pogođenih i 5 mirnih šuma od 36 ha. Bez 2018, jer arhiva za 2016–2017. ima premalo snimaka za osnovicu.
- **Podela:** 9 za podešavanje, 12 za konačnu ocenu, zadata pre prvog rezultata.
- **Izbor pravila:** 324 kombinacije, merilo zadato unapred: pogoci − lažna.
- **Zaključano pravilo:** NDVI i NBR padnu bar 0,25 ispod osnovice piksela, posle oduzimanja medijane pada cele parcele; 4 potvrde; bar 0,2 ha susednih piksela; maj–septembar.
- **Pogodak:** upozorenje u istom prozoru kao u `evaluate`, sa bar polovinom površine na Hansen gubitku.

## Konačna ocena (12 parcela)

| | Po pikselu | Postojeći, optika i radar | Postojeći, optika na AWS snimcima |
| --- | --- | --- | --- |
| Ranije promašene | 0 / 6 | 0 / 6 (tako su birane) | 0 / 6 |
| Ranije pogođene | 2 / 3 | 3 / 3 (tako su birane) | 3 / 3 |
| Lažne na 3 mirne šume | 1 | 1 | 1 |
| Lažne na parcelama sa sečom | 1 | 0 | 0 |

- **Lažna na mirnoj šumi** je kod oba detektora `stable-forest-05-600m`, jun 2025, verovatno prava promena koju Hansen nema.
- **Lažna na parceli sa sečom** je `loss-2025-5-500ha-10-p30`, maj 2026, van gubitka. Brojanje ovde nije isto: za postojeći detektor se broje samo upozorenja pre godine seče, a za piksele i kasnija van gubitka.
- **Kašnjenje** (Hansen zna samo godinu, pa se porede datumi upozorenja):

| Slučaj | Po pikselu | Optika i radar | Optika CDSE | Optika AWS |
| --- | --- | --- | --- | --- |
| `loss-2019-1-5ha-02-p30` | 29. 6. 2019. | 19. 7. 2019. | 19. 7. 2019. | 19. 6. 2019. |
| `loss-2020-5-500ha-03-p30` | 10. 7. 2020. | 25. 3. 2020. | 30. 7. 2020. | 30. 7. 2020. |
| `loss-2024-1-5ha-09-p10` | promašeno | 28. 5. 2024. | 28. 5. 2024. | 28. 5. 2024. |

- **Mesto i površina** (dva pogotka): 92–93% javljene površine je na gubitku, ali je javljeno samo 10–22% gubitka (0,54 od 4,79 ha; 1,73 od 7,44 ha). Mesto je dobro, površina na dan upozorenja nije upotrebljiva. Postojeći detektor mesto i površinu ne daje.

## Skup za podešavanje (9 parcela, ulepšano jer je pravilo birano na njemu)

Po pikselu 3 / 5 ranije promašenih i 1 / 2 pogođenih, bez lažnih. Postojeći detektor na AWS snimcima: 2 / 5 i 2 / 2, bez lažnih. Te dve dodatne nisu stvarna dobit, vidi sledeći deo.

## AWS i CDSE merenja su praktično ista

Na 21 parceli, za iste dane sa bar 80% čistih piksela, medijana razlike p50 po parceli je najviše 0,01, a p5 najviše 0,02. Dve seče koje postojeći detektor hvata samo na AWS snimcima su na samoj ivici praga od 0,2:

- `loss-2021-5-500ha-04-p10`: prvi od četiri snimka ima pad 0,213 na AWS i 0,196 na CDSE; ostala tri prelaze prag na oba.
- `loss-2024-5-500ha-09-p30`: u AWS arhivi nema snimka od 19. 8. 2022. Vrednosti p5 − p50 su bile oko −0,4 u 2022. i oko −0,1 u 2023, pa medijana osnovice stoji između dve grupe i jedan snimak je pomeri za 0,04.

Prag pravila `PARTIAL` na svim CDSE merenjima (samo optika):

| Prag | Seča na 30% (od 33) | Seča na 10% (od 28) | Pre prozora | Lažne, mirna šuma |
| --- | --- | --- | --- | --- |
| 0,16 | 22 | 16 | 31 | 6 |
| 0,18 | 21 | 17 | 24 | 2 |
| 0,19 | 21 | 17 | 22 | 2 |
| **0,20** | 21 | 16 | 21 | 2 |
| 0,21 | 21 | 14 | 20 | 2 |
| 0,22 | 20 | 13 | 20 | 2 |

Prelazak na AWS merenja ili niži prag ne donosi dobit: 0,19 daje jednu seču više i jedno upozorenje pre prozora više. Podešavanje ostaje isto.

## Zašto ne hvata promašene (naknadna analiza)

- Pet od šest promašenih su gubici od 0,12–0,6 ha. Unutar Hansen granice NBR u sezoni seče padne za samo 0,06–0,18 (medijana), a do sledećeg leta uglavnom nestane.
- Na šestoj (`loss-2025-5-500ha-10-p30`, 15,9 ha) preko praga u proseku sezone padne 7–12% gubitka: proređena ili rasuta promena.
- Blaže pravilo ne spasava stvar. Najviše pogodaka na ovih 9 seča, i kad se pravilo bira baš na njima, je 7, uz 8 lažnih na 12 parcela.

## Ograničenja

- Uzorak je mali: jedan slučaj menja sliku. Proba ne dokazuje da metoda ne može da bude bolja, samo da ovde nije pokazala dobit.
- Promašene su birane po ishodu postojećeg detektora, pa odnos pogodaka u tabeli nije procena tačnosti na svim parcelama.
- Hansen granica (Landsat, 30 m) nije tačna istina po pikselu, naročito ispod 0,5 ha.
- Radar po pikselu nije ispitan.

## Ponavljanje

```
uv run python -m noro_analysis.pixel_pilot cases    # izbor
uv run python -m noro_analysis.aws ID [ID...]       # isečci u data/raw/aws/
uv run python -m noro_analysis.pixel_pilot tune
uv run python -m noro_analysis.pixel_pilot final
```

Podela zavisi od `data/samples/` (ishodi postojećeg detektora).
