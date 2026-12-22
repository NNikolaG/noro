# Podaci i atribucije

Noro koristi podatke trećih strana. Svaki izvor ima svoje uslove, a aplikacija i izveštaji moraju da prikažu atribuciju navedenu ovde.

## U upotrebi

| Izvor | Šta koristimo | Licenca i uslovi | Atribucija koja se prikazuje |
| --- | --- | --- | --- |
| Copernicus Sentinel-1 i Sentinel-2 (preko Copernicus Data Space Ecosystem) | Radarska i optička merenja po parceli | Besplatni i otvoreni podaci po pravnom obaveštenju za Sentinel podatke | "Sadrži izmenjene Copernicus Sentinel podatke [godina]" (engl. "Contains modified Copernicus Sentinel data [year]") |
| OpenStreetMap | Podloga mape, granice opština (mesto parcele), naselja, potesi i vrhovi (pretraga mesta) | ODbL; podaci u bazi se ne dele i ne objavljuju ([odluka 0011](docs/odluke/0011-opstine-iz-osm.md)) | "© OpenStreetMap contributors", sa linkom na https://www.openstreetmap.org/copyright |

## Samo u `analysis/` (provera detektora)

Granice poznatih promena u `analysis/cases/` izvedene su iz ovih izvora. Aplikacija ih ne prikazuje.

| Izvor | Šta koristimo | Licenca i uslovi | Navod |
| --- | --- | --- | --- |
| Hansen Global Forest Change v1.13 | Godina gubitka šume i gustina krošnji (`hansen-*.geojson`) | CC BY 4.0 | "Hansen/UMD/Google/USGS/NASA" |
| Copernicus Emergency Management Service, EMSR914 | Granice požara iz avgusta 2026. (`ems-emsr914.geojson`) | Besplatno, uz navod izvora | "Copernicus Emergency Management Service (© European Union), EMSR914" |
| geoBoundaries | Granica Srbije za izbor uzorka (ne ide u git) | CC BY 4.0 | "geoBoundaries" |

## U planu

Kod ove izvore još ne koristi. Kad neki uđe u kod, prelazi u prvu tabelu, a dopunjuju se i dokumenti u `docs/pravno/`.

| Izvor | Za šta | Licenca i uslovi | Atribucija koja se prikazuje |
| --- | --- | --- | --- |
| NASA FIRMS | Aktivni požari | Otvoreni podaci NASA-e, traži se navođenje izvora | "NASA FIRMS" |
| Global Forest Watch (DIST-ALERT) | Upozorenja o gubitku vegetacije | CC BY 4.0 | "Global Forest Watch, World Resources Institute" |
| Open-Meteo / ERA5 | Vreme i istorija vremena | CC BY 4.0 (Open-Meteo), Copernicus licenca (ERA5) | "Weather data by Open-Meteo.com"; za ERA5 "Contains modified Copernicus Climate Change Service information [godina]" |

Komercijalni snimci (SkyWatch, UP42, SkyFi, Planet) nisu ovde: za svaki je potrebna pisana potvrda provajdera da snimak sme da se prikaže krajnjem korisniku, pre nego što se doplata pusti. Vidi deo "Licence i pravna pitanja" u [planu proizvoda](docs/plan-proizvoda.md).

Podaci o parcelama dolaze samo od korisnika (crtanje ili otpremanje KML, KMZ, GeoJSON ili shapefile datoteke). Podaci RGZ-a i GeoSrbije se ne preuzimaju bez pisane saglasnosti.
