# Satelitska podloga za crtanje parcele

Stanje: 23. 12. 2026. Odluka vlasnika: Esri slika se koristi i za prikaz i za crtanje parcele, lokalno i u javnoj verziji (vidi „Esri podloga”). Besplatna Copernicus podloga ostaje rezerva. Upiti RGZ-u i Esri-ju se za sada ne šalju. Za okolinu Užica i Požege podloga od javnog snimka radi u lokalnoj aplikaciji. Otvoreno: da li na isti način slažemo celu Srbiju ili pravimo Copernicus ključ za gotov mozaik. Ovo nije pravni savet.

Potrebna je slika na kojoj vlasnik prepozna i nacrta svoju parcelu. Odlučuje **dozvola**, ne cena: mi čuvamo nacrtanu granicu i naplaćujemo uslugu, a većina provajdera precrtavanje preko svoje slike komercijalno zabranjuje.

## Poređenje

| Izvor | Crtanje i čuvanje granice u komercijalnoj usluzi | Cena | Zaključak |
| --- | --- | --- | --- |
| Google Maps | Zabranjeno (3.2.3); ne sme ni uz drugu mapu | nije gledana | Ne |
| Mapbox | Zabranjeno: „trace” samo nekomercijalno ili za OpenStreetMap (Product Terms 1.6) | 750.000 pločica mesečno besplatno | Ne |
| MapTiler | Zabranjeno komercijalno (7.3, 5.5); besplatan paket je nekomercijalan | od 30 $ mesečno | Ne |
| Stadia Maps | Zabranjeno: slika samo za prikaz (30.1) | satelit od 80 $ mesečno | Ne |
| Esri World Imagery | Dozvoljeno korisnicima ArcGIS aplikacija; za našu aplikaciju nije jasno | 2 mil. pločica mesečno besplatno, pa 0,15 $ na 1.000 | Da, odluka vlasnika 23. 12. 2026. bez pisane potvrde |
| RGZ ortofoto (30 i 40 cm) | Zvanični uslovi nisu nađeni; raniji nalaz: sadržaj RGZ-a traži pisanu saglasnost | nepoznata | Najbolji detalji, uz pisanu saglasnost |
| EOX Sentinel-2, 2018–2025. | Komercijalno uz kupljenu licencu; o crtanju nije provereno | delovi mozaika od 1.500 € | Moguće, ali isto dobijamo besplatno |
| **Copernicus tromesečni mozaik** | Copernicus podaci smeju komercijalno i da se menjaju, uz navod izvora koji već imamo | podaci besplatni; naš prostor i saobraćaj | **Da, kao početna podloga** |

HERE i Azure Maps: javne stranice nisu dale odgovor o crtanju, pa nisu ocenjeni.

## Predlog

1. **Odmah: sopstvena podloga iz Copernicus mozaika.** Slika Srbije bez oblaka za leto 2026, koju služimo sami (TiTiler i S3 već postoje u `infra/`). Nema plaćanja po prikazu ni zabrane crtanja.
   - Slaba strana je detalj: jedan piksel je 10 m. Vide se šuma, njiva, put i reka, a međa i uska parcela često ne. Zato uz nju ostaju ulice iz OpenStreetMap-a, uvoz datoteke i poruka da granica služi samo za praćenje.
   - To je ista slika iz koje detektor meri promenu, pa korisnik vidi ono što vidi i Noro.
2. **Kasnije: pisani upit RGZ-u i Esri-ju** (odloženo, odluka vlasnika 22. 12. 2026) za sliku na kojoj se vidi međa. Ko prvi pismeno dozvoli, ide kao drugi sloj. Šalje ga vlasnik proizvoda.

## Proba (22. 12. 2026.)

Pregledan je Sentinel-2 snimak bez oblaka od 29. 7. 2026. (ploča 34TDP, Užice i Požega), iz javne AWS arhive `sentinel-cogs`, bez naloga. Lokalni TiTiler je pročitao samo potrebne delove, nekoliko megabajta.

- Rezolucija je 10 m. Na širini ekrana od oko 4 km slika je meka, ali se jasno razlikuju šuma, livada, njiva, put i kuće. Čistina od oko pola hektara se vidi.
- Međa unutar šume se ne vidi. Uske njive se naziru, ali se ivica ne pogađa tačno.
- Ulična mapa ume da pogreši vrstu zemljišta: probna parcela na 19,95 / 43,90 je na njoj većim delom van šume, a snimak pokazuje šumu. Satelit zato nije samo ukras.
- Tamna šuma traži posvetljavanje slike.
- Prikaz direktno iz tuđe arhive je spor (3 do 17 sekundi po slici), pa podloga mora da bude kod nas.

Mozaik nije preuzet: naš Copernicus ključ važi za merenja, a ne za preuzimanje datoteka („Token audience not allowed”). Mozaik traži poseban ključ sa istog naloga, koji pravi vlasnik. Druga mogućnost je da podlogu složimo od javnih snimaka bez oblaka, za šta ključ ne treba.

## Podloga u lokalnoj aplikaciji

Isti snimak (`S2B_34TDP_20260729_0_L2A`, datoteka `TCI.tif`, 321 MB) prerađen je u jednu sliku od 17 MB i stoji u lokalnom S3: `noro/basemap/uzice-pozega-2026-07-29-v2.tif`. Pokriva 19,77–21,12 i 43,27–44,25. Lokalni TiTiler vraća pločicu za 10 do 50 ms.

- **Posvetljavanje:** vrednost piksela `255 · (min(v, 200) / 200)^(1/1,9)`. Šuma se vidi, a grad i kamenolom ne pobele.
- **Format:** COG u projekciji veb mape (`rio-cogeo`, JPEG 88, pločice 512), najveće uvećanje 13.
- **Zamena slike ide pod novim imenom.** TiTiler pamti delove stare datoteke, pa prepisivanje pod istim imenom daje greške u čitanju.
- **Van područja** se ispod slike vidi ulična mapa (`imagery.bounds`), uz oba navoda izvora.
- Podešeno je samo za razvoj (`environment.development.ts`). Na računaru bez te datoteke mapa prelazi na skicu, a ulična se bira u „Slojevi”.
- Pri uvećanju za crtanje (oko 50 m na lenjiru) slika je mutna. Dobra je za nalaženje mesta i veće parcele, a za male treba uporediti sa uličnom mapom ili uvesti datoteku.

## Esri podloga

Od 23. 12. 2026. API daje prijavljenom korisniku adresu Esri World Imagery pločica (`GET /v1/map/imagery`). Ključ je u `api/.env` (`ESRI_API_KEY`); bez njega je odgovor null i veb koristi Copernicus podlogu.

- **Detalj:** vide se pojedinačne krošnje, put i naslagani trupci. Na pet probanih mesta (Užice, Požega, Tara, Medveđa, Majdanpek) slika postoji do uvećanja 18, a na 19 je nema.
- **Slika nije od danas.** Služi za nalaženje i crtanje parcele, ne za proveru promene.
- **Crtanje je dozvoljeno odlukom vlasnika** od 23. 12. 2026, i u javnoj verziji. Pisane potvrde Esri-ja za našu aplikaciju nema. Ugovor precrtavanje ne pominje, a sliku daje samo „for visualization purposes” (3.1.d.3). Poseban [Esri dokument o precrtavanju](https://www.arcgis.com/home/item.html?id=8e90a00a0a6845a49262e0b756f57a10) (22. 1. 2024) ga dozvoljava u ArcGIS aplikacijama i za otvorene podatke, a upotrebu kao što je naša (MapLibre, privatne granice, plaćena usluga) ne navodi. Vlasnik je preostali rizik prihvatio. Ako Esri prigovori, crtanje se gasi sa `ESRI_DRAWING_ALLOWED=false`.
- **Crtež se ne izvozi zajedno sa Esri slikom.** Izvoz podataka korisnika (`/me/export`) je bez slike i ostaje kakav jeste.
- **Ugovor** (ArcGIS Location Platform, E204, 21. 11. 2025) dozvoljava razvoj prototipa i aplikacije koje zarađuju, uz obavezu da naši uslovi obavežu korisnike na Esri uslove (3.1.c.5). Pločice ne smeju da se provlače kroz naš server ni da se čuvaju (3.1.d.2 i d.6). Uslove je pregledala druga sesija; ovo nije pravni savet.
- **Datum slike.** Esri za svako mesto navodi dan snimanja: Užice 22. 7. 2025, Požega 11. 9. 2021, Tara 24. 4. 2021. Daje ga javni servis bez ključa (`services.arcgisonline.com`, `identify`), a na šest mesta i četiri uvećanja njegove pločice su iste kao naše. Isti upit na adresi sa ključem ne postoji (404). [Uslovi javnih servisa](https://www.esri.com/en-us/legal/terms/web-site-service) (2.2) besplatno dozvoljavaju samo nekomercijalnu upotrebu, pa veb datum prikazuje samo u razvoju (`imageryDates`). U javnoj verziji piše „Slika za orijentaciju, može da bude stara više godina” dok Esri ne potvrdi da datum smemo da koristimo.
- **Navod izvora je obavezan**, uključujući „Powered by Esri”. API ga šalje uz adresu.
- **Ključ se vidi u pregledaču.** Pločice rade sa bilo koje adrese uz važeći ključ, pa ograničenje domena ne štiti od tuđe potrošnje. Zato ključ ima samo dozvolu za podloge i ističe 20. 12. 2027.

Esri je unet u nacrte uslova korišćenja (tačka 9) i politike privatnosti (tačka 6). Pre javne objave ostaje da ih pregleda advokat (`docs/pravno/README.md`, stavka 17).

## Pre objave na server

Odloženo odlukom vlasnika 23. 12. 2026; radi se pri migraciji i objavi, ne pre toga.

- [ ] Uključiti plaćanje po potrošnji (pay-as-you-go) na Esri nalogu. Esri ga traži za produkciju; bez njega slika staje kad se potroše 2 miliona besplatnih pločica mesečno. Preko toga je 0,15 $ na 1.000.
- [ ] Na Esri nalogu proveriti da li postoji upozorenje ili gornja granica potrošnje i podesiti ih.
- [ ] Napraviti poseban ključ za produkciju, samo sa dozvolom za podloge, i dodati adresu produkcije. Ograničenje adrese ne štiti same pločice, pa odlučiti kako se ključ štiti (na primer kratkotrajni ključevi) i kako se menja kad procuri.
- [ ] Potvrditi da objavljeni uslovi korišćenja obavezuju korisnike na Esri uslove (`docs/pravno/README.md`, stavka 17).
- [ ] Proveriti da se navod izvora i „Powered by Esri” vide na svakoj mapi, i na telefonu.

## Upit za slanje

> Razvijamo veb aplikaciju Noro, komercijalnu uslugu u kojoj vlasnik zemljišta na mapi sam nacrta granicu svoje parcele, a mi pratimo promene vegetacije iz Copernicus snimaka. Želimo da kao podlogu prikazujemo vaš snimak. Molimo za pisani odgovor: 1) da li je dozvoljen prikaz u komercijalnoj veb aplikaciji sa bibliotekom MapLibre; 2) da li korisnik sme da nacrta granicu preko snimka, a mi da je trajno čuvamo i koristimo u plaćenoj usluzi; 3) cena i ograničenja; 4) kako se navodi izvor.

## Nije provereno

- Kako izgleda sam mozaik (boje, ostaci oblaka i spojevi); proba je rađena na jednom snimku.
- Koliko prostora traži cela Srbija posle obrade. Izvorno je 18 ploča, 13,5 GB (letnji mozaik 2026, prebrojano u javnom katalogu).

## Javne OpenStreetMap pločice

Crtanje sada počinje od `tile.openstreetmap.org`, čija pravila ne garantuju rad komercijalnoj aplikaciji. Pre objave ih treba zameniti plaćenim provajderom ili sopstvenim pločicama.

## Izvori

[Google](https://cloud.google.com/maps-platform/terms), [Mapbox Product Terms](https://www.mapbox.com/legal/product-terms), [MapTiler](https://www.maptiler.com/terms/cloud/), [Stadia](https://stadiamaps.com/terms-of-service/), [Esri: dozvoljene upotrebe](https://www.arcgis.com/home/item.html?id=8e90a00a0a6845a49262e0b756f57a10) i [cene](https://location.arcgis.com/pricing/), [EOX licenca](https://cloudless.eox.at/documentation/license) i [cene](https://cloudless.eox.at/pricing), [Copernicus mozaici](https://dataspace.copernicus.eu/news/2023-11-28-quarterly-cloudless-sentinel-2-mosaics-available-data-collections-and-copernicus), [RGZ OGC servisi](https://geosrbija.rs/lat/ogc-servisi-lat/).
