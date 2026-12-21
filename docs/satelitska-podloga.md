# Satelitska podloga za crtanje parcele

Stanje: 22. 12. 2026. Poređenje i predlog; izbor je na vlasniku proizvoda. Ovo nije pravni savet.

Potrebna je slika na kojoj vlasnik prepozna i nacrta svoju parcelu. Odlučuje **dozvola**, ne cena: mi čuvamo nacrtanu granicu i naplaćujemo uslugu, a većina provajdera precrtavanje preko svoje slike komercijalno zabranjuje.

## Poređenje

| Izvor | Crtanje i čuvanje granice u komercijalnoj usluzi | Cena | Zaključak |
| --- | --- | --- | --- |
| Google Maps | Zabranjeno (3.2.3); ne sme ni uz drugu mapu | nije gledana | Ne |
| Mapbox | Zabranjeno: „trace” samo nekomercijalno ili za OpenStreetMap (Product Terms 1.6) | 750.000 pločica mesečno besplatno | Ne |
| MapTiler | Zabranjeno komercijalno (7.3, 5.5); besplatan paket je nekomercijalan | od 30 $ mesečno | Ne |
| Stadia Maps | Zabranjeno: slika samo za prikaz (30.1) | satelit od 80 $ mesečno | Ne |
| Esri World Imagery | Dozvoljeno korisnicima ArcGIS aplikacija; za našu aplikaciju nije jasno | 2 mil. pločica mesečno besplatno, pa 0,15 $ na 1.000 | Moguće, uz pisanu potvrdu |
| RGZ ortofoto (30 i 40 cm) | Zvanični uslovi nisu nađeni; raniji nalaz: sadržaj RGZ-a traži pisanu saglasnost | nepoznata | Najbolji detalji, uz pisanu saglasnost |
| EOX Sentinel-2, 2018–2025. | Komercijalno uz kupljenu licencu; o crtanju nije provereno | delovi mozaika od 1.500 € | Moguće, ali isto dobijamo besplatno |
| **Copernicus tromesečni mozaik** | Copernicus podaci smeju komercijalno i da se menjaju, uz navod izvora koji već imamo | podaci besplatni; naš prostor i saobraćaj | **Da, kao početna podloga** |

HERE i Azure Maps: javne stranice nisu dale odgovor o crtanju, pa nisu ocenjeni.

## Predlog

1. **Odmah: sopstvena podloga iz Copernicus mozaika.** Slika Srbije bez oblaka za leto 2026, koju služimo sami (TiTiler i S3 već postoje u `infra/`). Nema plaćanja po prikazu ni zabrane crtanja.
   - Slaba strana je detalj: jedan piksel je verovatno 10 m. Vide se šuma, njiva, put i reka, a međa i uska parcela često ne. Zato uz nju ostaju ulice iz OpenStreetMap-a, uvoz datoteke i poruka da granica služi samo za praćenje.
   - To je ista slika iz koje detektor meri promenu, pa korisnik vidi ono što vidi i Noro.
2. **Uporedo: pisani upit RGZ-u i Esri-ju** za sliku na kojoj se vidi međa. Ko prvi pismeno dozvoli, ide kao drugi sloj. Šalje ga vlasnik proizvoda.

## Upit za slanje

> Razvijamo veb aplikaciju Noro, komercijalnu uslugu u kojoj vlasnik zemljišta na mapi sam nacrta granicu svoje parcele, a mi pratimo promene vegetacije iz Copernicus snimaka. Želimo da kao podlogu prikazujemo vaš snimak. Molimo za pisani odgovor: 1) da li je dozvoljen prikaz u komercijalnoj veb aplikaciji sa bibliotekom MapLibre; 2) da li korisnik sme da nacrta granicu preko snimka, a mi da je trajno čuvamo i koristimo u plaćenoj usluzi; 3) cena i ograničenja; 4) kako se navodi izvor.

## Nije provereno

- Kako mozaik izgleda nad šumama u Srbiji i da li je 10 m (jedna najava pominje i 20 m). Treba preuzeti jednu ploču, oko 750 MB. Pravi snimci se ne preuzimaju bez odobrenja, pa je to prvi korak posle njega.
- Koliko prostora traži cela Srbija posle obrade. Izvorno je 18 ploča, 13,5 GB (letnji mozaik 2026, prebrojano u javnom katalogu).
- Da li za preuzimanje treba nov pristupni ključ.

## Javne OpenStreetMap pločice

Crtanje sada počinje od `tile.openstreetmap.org`, čija pravila ne garantuju rad komercijalnoj aplikaciji. Pre objave ih treba zameniti plaćenim provajderom ili sopstvenim pločicama.

## Izvori

[Google](https://cloud.google.com/maps-platform/terms), [Mapbox Product Terms](https://www.mapbox.com/legal/product-terms), [MapTiler](https://www.maptiler.com/terms/cloud/), [Stadia](https://stadiamaps.com/terms-of-service/), [Esri: dozvoljene upotrebe](https://www.arcgis.com/home/item.html?id=8e90a00a0a6845a49262e0b756f57a10) i [cene](https://location.arcgis.com/pricing/), [EOX licenca](https://cloudless.eox.at/documentation/license) i [cene](https://cloudless.eox.at/pricing), [Copernicus mozaici](https://dataspace.copernicus.eu/news/2023-11-28-quarterly-cloudless-sentinel-2-mosaics-available-data-collections-and-copernicus), [RGZ OGC servisi](https://geosrbija.rs/lat/ogc-servisi-lat/).
