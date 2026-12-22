# Noro: plan proizvoda za nadzor imanja

Verzija od 11. 12. 2026, stanje i odluke dopunjeni 22. 12. 2026. Izvor: Claude Doc "Plan proizvoda: satelitski nadzor parcela i terena". Gde se plan i kasnija odluka razlikuju, važi odluka iz [docs/odluke/](odluke/README.md).

Gradimo jedan proizvod (API, obrada satelitskih podataka, veb i nativne mobilne aplikacije za iOS i Android) za nadzor zemljišta iz satelita, koja počinje upozorenjem o seči i krčenju na parceli, a kasnije dodaje izveštaje o šteti, snimke na zahtev, panel za opštine i praćenje pomeranja tla.

- **Prvi servis:** nadzor parcele i šume na besplatnim Sentinel podacima; u Srbiji niko to ne prodaje po parceli.
- **Naplata:** besplatna jedna parcela, paket Čuvar 39 € godišnje, paket Imanje 119 € godišnje, snimci visoke rezolucije kao doplata od 29 €.
- **Trošak:** podaci su besplatni, a za prve korisnike dovoljan je besplatan server (Oracle Cloud); plaćeni server od oko 100 € mesečno treba tek za obradu cele Srbije.
- **Naplata iz Srbije:** na vebu Paddle (odluka `docs/odluke/0016-paddle-za-veb.md`; Stripe ne radi sa srpskim firmama), domaći IPS kasnije, u aplikacijama App Store i Google Play, faktura za firme i opštine. Jedna pretplata po nalogu važi svuda (odluka `docs/odluke/0015-naplata-po-platformi-ista-pretplata.md`).
- **Glavni rizik:** licenca za prikaz komercijalnih snimaka korisniku; doplata čeka pisanu potvrdu provajdera.
- **Gde smo:** provera algoritma (faza 0) je završena, a MVP na vebu (faza 1) je u izradi; vidi [stanje faze 1](#stanje-faze-1).

## Servisi i redosled uvođenja

Prvi servis je nadzor parcele i šume protiv seče, jer radi na besplatnim Sentinel podacima, jedan developer ga može napraviti za nekoliko nedelja, a u Srbiji niko ne prodaje upozorenje po parceli. Svaki sledeći servis koristi iste parcele, iste naloge i isti backend, pa se dodaje kao modul.

| Red | Servis | Kupac | Problem koji rešava | Izvor podataka | Težina za jednog developera |
| --- | --- | --- | --- | --- | --- |
| 1 | Nadzor parcele i šume (seča, krčenje, požar) | Privatni vlasnici šuma, voćnjaci, plantáže, poljoprivrednici sa udaljenim parcelama | Vlasnik sazna za seču tek kad ode na imanje, nekad posle više meseci | Sentinel-2 (optika, 10 m, novi snimak oko svakih 5 dana) i Sentinel-1 (radar, vidi kroz oblake, oko 6 dana) | Srednja: indeksi vegetacije i radarska promena, pragovi po parceli, obaveštenja |
| 2 | Dnevnik parcele i izveštaj o šteti (grad, suša, poplava) | Poljoprivrednici, kasnije osiguravajuće kuće i proceniteljke štete | Teško je dokazati kada je i koliko je štete nastalo | Isti Sentinel snimci, istorija od 2015/2017, vremenski podaci (ERA5) | Niska: gotov PDF sa snimcima pre i posle i grafikonom |
| 3 | Snimak na zahtev (visoka rezolucija 30–50 cm) | Vlasnici koji su dobili upozorenje i žele dokaz | Sentinel 10 m pokaže da se nešto desilo, ali ne i ko je i šta tačno | Komercijalni provajder preko API-ja (SkyFi, UP42, SkyWatch) | Srednja: najviše posla je u licenci i naplati, ne u kodu |
| 4 | Panel promena za opštine i javna preduzeća (seča, divlje deponije, nova gradnja, poplave) | Opštine, JP Srbijašume, JP Vojvodinašume, inspekcije | Nemaju pregled promena na celoj teritoriji | Sentinel-1/2, po potrebi komercijalni snimci | Srednja: isto jezgro kao servis 1, ali veće površine i više korisnika po nalogu |
| 5 | Praćenje pomeranja tla (InSAR) | Putevi Srbije, Infrastruktura železnice, Srbijagas, EPS, rudnici, investitori i projektanti | Klizišta i sleganje se primete kad je šteta već nastala; evropski servis EGMS ne pokriva Srbiju | Sentinel-1 SLC snimci, obrada vremenskih serija | Visoka: teška obrada, puno računanja, potrebna provera na terenu |

### Šta namerno ne pravimo

- **Opšta aplikacija za zdravlje useva (NDVI):** AgroSense je besplatan i ima više od 10.000 korisnika u Srbiji, pa se tu ne može naplatiti.
- **Uvoz granica parcela iz katastra (RGZ/GeoSrbija):** uslovi RGZ ne dozvoljavaju prenošenje sadržaja bez pisane saglasnosti. Korisnik sam crta parcelu ili otprema KML/GeoJSON.

### Zašto ovim redom

1. Servisi 1 i 2 koriste samo besplatne podatke, pa trošak po korisniku je skoro nula dok se ne nađu kupci.
2. Servis 3 je prva doplata i dolazi tek kad postoji baza korisnika koji dobijaju upozorenja.
3. Servis 4 je isti proizvod prodat instituciji; traži reference iz servisa 1.
4. Servis 5 donosi najveće ugovore, ali traži najviše znanja; počinje kao pilot na jednoj trasi ili jednom klizištu.

## Funkcionalnosti

Korisnik nacrta parcelu, dobije upozorenje kad se na njoj nešto promeni, ode na teren navigacijom do tačnog mesta i iz aplikacije izveze izveštaj za policiju, šumariju ili osiguranje. Sve ostalo služi tom toku. Kolona "Kada" prati faze iz plana.

### Jezgro (zajedničko za sve servise)

| Funkcija | Šta korisnik radi | Veb | Mobilna | Kada |
| --- | --- | --- | --- | --- |
| Nalog | Prijava e-poštom ili Google nalogom; srpski i engleski (za dijasporu) | da | da | MVP |
| Crtanje parcele | Crta poligon na satelitskoj podlozi, daje ime i tip (šuma, voćnjak, njiva, livada, plac) | da | da | MVP |
| Uvoz parcele | Otprema KML, KMZ, GeoJSON ili zipovan shapefile, npr. od geometra | da | ne | MVP |
| Obilazak granice | Hoda duž granice sa telefonom, aplikacija od GPS traga pravi poligon | ne | da | Faza 2 |
| Grupe parcela | Grupiše parcele (npr. "Šuma Gornji kraj") i podešava ih zajedno | da | da | Faza 2 |
| Mapa i vremenska traka | Satelitska podloga da korisnik prepozna svoje imanje (za početak iz Copernicus snimaka, jer MapTiler i Mapbox ne dozvoljavaju komercijalno crtanje preko svoje slike, vidi [satelitska-podloga.md](satelitska-podloga.md)), a preko nje Sentinel slojevi: prave boje, zelenilo (NDVI), radar i označene promene. Klizičem prolazi kroz datume. Sentinel (10 m) ne prikazujemo kao "fotografiju šume": izbliza je mutan i ne prepoznaje se ni selo | da | da | MVP |
| Pre/posle | Podeljen ekran: dva datuma jedan pored drugog | da | da | MVP |
| Obaveštenja | Bira kanal (push, e-pošta), osetljivost po parceli i tihe sate | da | da | MVP e-pošta, Faza 2 push |
| Dnevnik parcele | Hronologija: upozorenja, kupljeni snimci, beleške i fotografije sa terena | da | da | MVP |
| Deljenje | Daje pristup članu porodice ili čuvaru, samo za gledanje ili sa obaveštenjima | da | da | Faza 2 |
| Nedeljni pregled | E-pošta sa stanjem svih parcela, i kad nema upozorenja ("sve mirno") | da | ne | MVP |

### Modul 1: nadzor parcele i šume

| Funkcija | Opis | Kada |
| --- | --- | --- |
| Upozorenje o seči ili krčenju | Pad zelenila na Sentinel-2 u odnosu na isto doba prethodnih godina, uz masku oblaka | MVP |
| Radarska potvrda | Promena radarskog odziva na Sentinel-1; radi i kad je oblačno, pa zimi i u kasnu jesen hvata seču ranije | MVP |
| Kartica upozorenja | Datum, površina promene u hektarima, pouzdanost (optika, radar ili oba), slika pre i posle, tačka na mapi | MVP |
| Navigacija do mesta | Dugme otvara navigaciju do centra promene; na terenu pokazuje gde je korisnik u odnosu na zonu | Faza 2 (mobilna) |
| Odgovor na upozorenje | "Tačno", "lažna uzbuna" ili "moja seča"; odgovori podese prag za tu parcelu i mere tačnost | MVP |
| Terenska fotografija | Fotografija sa koordinatama i vremenom ide u dnevnik parcele, uz upozorenje | Faza 2 |
| Upozorenje o požaru | Aktivni požari u blizini parcele (NASA FIRMS) i pregorela površina posle požara | Faza 2 |
| Druga provera | Poređenje sa Global Forest Watch upozorenjima za šume | Faza 2 |

### Modul 2: izveštaj o šteti

| Funkcija | Opis | Kada |
| --- | --- | --- |
| PDF izveštaj | Parcela, koordinate, datumi, snimci pre i posle, površina promene, izvor podataka | MVP osnovni, Faza 2 pun |
| Događaj | Korisnik bira grad, poplavu, sušu ili seču i period; aplikacija sama bira najbolje snimke | Faza 2 |
| Vreme | Padavine, temperatura i vetar za taj period (Open-Meteo/ERA5) | Faza 2 |
| Poplava | Mapa plavljenja iz Sentinel-1 radara | Faza 3 |
| Zaštita od izmene | Otisak (hash) svakog izveštaja čuva se na serveru, pa se može pokazati da izveštaj nije menjan | Faza 2 |

### Modul 3: snimak na zahtev

| Funkcija | Opis | Kada |
| --- | --- | --- |
| Pretraga arhive | Lista dostupnih snimaka visoke rezolucije za parcelu: datum, oblačnost, rezolucija, cena | Faza 2 |
| Kupovina | Cena unapred, plaćanje, snimak stiže u aplikaciju i dnevnik parcele | Faza 2, posle potvrde licence |
| Novo snimanje | Porudžbina snimanja u narednim danima; grupna porudžbina za više korisnika iz istog kraja | Faza 3 |

### Modul 4: panel za opštine i javna preduzeća

| Funkcija | Opis | Kada |
| --- | --- | --- |
| Teritorija | Cela opština ili područje gazdinstva umesto pojedinačnih parcela | Faza 3 |
| Mesečni izveštaj promena | Seča, nova gradnja, divlje deponije, plavljenje, sa listom lokacija po prioritetu | Faza 3 |
| Radni nalozi | Lokacija ide inspektoru, on na terenu potvrdi ili odbaci, uz fotografiju | Faza 3 |
| Izvoz | GeoJSON i shapefile za njihov GIS | Faza 3 |
| Uloge | Više korisnika: administrator, inspektor, posmatrač | Faza 3 |

### Modul 5: pomeranje tla (InSAR)

| Funkcija | Opis | Kada |
| --- | --- | --- |
| Mapa tačaka | Tačke na trasi ili objektu obojene po brzini pomeranja (mm godišnje) | Faza 4 |
| Grafikon po tački | Pomeranje kroz vreme za izabranu tačku | Faza 4 |
| Upozorenje na ubrzanje | Obaveštenje kad tačka počne brže da se pomera | Faza 4 |

### Šta aplikacija ne može da vidi

Ovo treba jasno reći korisniku, na sajtu i u uslovima korišćenja, da ne bi očekivao više nego što satelit daje.

- **Pojedinačna stabla:** na 10 m po pikselu vide se čistine i veće proredne seče, ne jedno isečeno stablo.
- **Krađa roda:** obrano voće, ukradena mehanizacija ili sadnice se ne vide; vidi se tek kad nestane veći deo zasada.
- **Brzina:** optika kasni kad je oblačno; radar ne kasni, ali vidi samo veće promene. Upozorenje stiže danima posle događaja, ne u trenutku.
- **Oštra slika današnjeg stanja:** besplatni snimci imaju piksel od 10 m. Za prikaz služi oštra podloga koja je stara mesecima ili godinama; oštar snimak posle događaja je doplata.

### Tačnost po veličini promene

Korisnik mora da zna sa kojom sigurnošću nešto tvrdimo. Kartica upozorenja zato uvek nosi površinu promene i nivo pouzdanosti, a uz parcelu koja je premala ili preuska piše da je nadzor ograničen. Brojevi ispod su polazna pretpostavka (piksel Sentinel-2 je 10 × 10 m, dakle 100 m²); faza 0 ih je uglavnom potvrdila (`analysis/RESULTS.md`).

| Promena | Piksela | Šta tvrdimo |
| --- | --- | --- |
| 1 ha i više | 100+ | Pouzdano: "Na parceli je nestalo oko X ha šume između datuma A i B" |
| 0,3–1 ha | 30–100 | Verovatno, posle potvrde na dva uzastopna snimka ili radarom |
| 0,1–0,3 ha | 10–30 | "Moguća promena, proverite na terenu" |
| Ispod 0,1 ha, preborna seča, pojedinačna stabla | manje od 10 | Ne vidimo |

Ograničenja parcele:
- **Parcela ispod oko 0,5 ha ili uža od oko 30 m** (tri piksela) ima premalo "čistih" piksela, jer ivični pikseli mešaju parcelu sa susedima. Takvu parcelu prihvatamo, ali korisniku piše da se vide samo promene na celoj parceli.
- **Njive i livade** se menjaju same od sebe (košenje, žetva, oranje). Upozorenje o seči važi samo za piksele koji su prethodnih godina bili stabilna šuma; za njive i voćnjake treba drugačija pravila.
- **Jedan snimak nije dovoljan.** Senka oblaka ili izmaglica koju maska ne uhvati izgleda kao nagli pad zelenila. Upozorenje ide tek kad se pad vidi na dva snimka zaredom ili ga potvrdi radar.

## Drugi izvori nadzora

Satelit vidi veće promene danima posle događaja, a kamera, senzor ili čovek na terenu vide ih odmah, ali samo na jednom mestu. Zato Noro prima i druge izvore, ali ne pravi posebnu vezu za svaki uređaj i proizvođača. Otvara nekoliko opštih ulaza u koje većina uređaja već ume da šalje, a svaki događaj postaje isto upozorenje kao i satelitsko, uz oznaku izvora.

### Ulazi

| Ulaz | Šta korisnik radi | Ko ga koristi | Kada |
| --- | --- | --- | --- |
| Mejl adresa po parceli | U kameri ili njenoj aplikaciji upiše adresu parcele (npr. `suma-gornji-kraj@...`); svaka poruka sa slikom postaje upozorenje na toj parceli | Vlasnici lovačkih i 4G kamera bez ikakvog programiranja | Prvi ulaz, faza 2 |
| Ručna prijava i otpremanje | Fotografija sa telefona sa lokacijom, snimak drona, GPX trag obilaska | Vlasnik, čuvar, komšija sa pristupom parceli | Fotografija u dnevnik već u MVP-u; dron i GPX faza 2 |
| Webhook sa našim formatom | Jedan URL po nalogu i jedan JSON opis događaja (parcela ili tačka, vreme, vrsta, slika) | Ko ume da programira ili koristi n8n, Make ili Home Assistant | Faza 3, uz API za firme |
| Standardni protokoli | MQTT za sopstvene senzore; LoRaWAN preko The Things Network za senzore u šumi i polju bez mobilnog signala | Udruženja šumovlasnika, plantaže, opštine | Faza 3 ili kasnije, kad neko to traži |

Posebnu vezu za jednog proizvođača pravimo tek kad je traži više plaćenih korisnika. Za početak samo mejl, jer pokriva kamere bez ikakvog koda na strani korisnika.

### Vrste izvora

| Izvor | Šta javlja | Kako ulazi | Napomena |
| --- | --- | --- | --- |
| Lovačke i 4G kamere | Kretanje, ljudi, vozila, fotografija | Mejl; kasnije webhook | Deo kamera šalje slike na mejl preko SMTP-a; poznati brendovi uglavnom šalju samo u svoju aplikaciju (vidi ispod) |
| GPS uređaji na mehanizaciji | Traktor ili prikolica ulazi u parcelu ili je napušta | Webhook (npr. iz Traccar servera) | Nije provereno koji uređaji i servisi šalju događaje van svoje platforme |
| Akustični senzori za motornu testeru | Zvuk testere u šumi | MQTT ili LoRaWAN | Nije provereno da li se takvi senzori prodaju pojedincima u Srbiji i po kojoj ceni |
| Javni podaci o požarima | Aktivni požar na ili pored parcele | API: NASA FIRMS, EFFIS | FIRMS je već u planu; EFFIS je evropski sistem za šumske požare |
| Upozorenja o vremenu | Oluja, grad, jak vetar za opštinu parcele | API: RHMZ ili Meteoalarm | Služi da se upozorenje o šteti poveže sa uzrokom; nije provereno da li RHMZ daje mašinski čitljiv izvor |
| Prijava komšije ili čuvara | Opis i fotografija sa terena | Ručna prijava kroz deljen pristup parceli | Koristi postojeće deljenje parcele iz faze 2 |

### Kako se izvori spajaju

1. **Isto upozorenje, drugi izvor.** Događaj iz kamere, senzora ili prijave upisuje se kao upozorenje na parceli, sa izvorom, vremenom, tačkom ili površinom i prilogom (slika, GPX). Danas tabela upozorenja zna samo za satelitske dokaze (optika i radar), pa ovo traži proširenje šeme kad dođe faza 2.
2. **Satelit potvrđuje.** Kad kamera javi vozilo u šumi, Noro posle prvog sledećeg snimka proveri da li je na tom mestu nestalo zelenila i to upiše uz isto upozorenje. Obrnuto, satelitsko upozorenje dobija sliku sa kamere ako je ona tog dana nešto snimila.
3. **Jedno obaveštenje, ne deset.** Kamera može da pošalje desetine slika na sat. Događaji sa istog izvora u kratkom razmaku spajaju se u jedno upozorenje, a korisnik bira osetljivost po izvoru.
4. **Mejl se proverava.** Prima se samo sa adresa koje je korisnik upisao kao svoje kamere, uz ograničenje broja poruka po satu, da adresa parcele ne postane ulaz za spam.

### Šta nije provereno

- **Koje kamere šalju na mejl.** Uputstvo za Hunter Premium PRO 4G kaže da kamera šalje fotografije na upisane mejl adrese preko SMTP-a ili MMS-a. Reolinkov vodič kaže da većina 4G kamera šalje slike u svoju aplikaciju, a za mejl pominje samo obaveštenja. Pre faze 2 treba proveriti 5–10 kamera koje se prodaju u Srbiji i napraviti spisak onih koje rade sa aplikacijom Noro.
- **Kamere koje rade samo kroz aplikaciju** (veliki brendovi sa oblakom): nije provereno da li neka od njih može da prosledi sliku na mejl ili webhook. Ako ne može, za njih ostaje ručno prosleđivanje ili posebna veza kad je traži više korisnika.
- **U koji paket ide koji ulaz** odlučuje se zajedno sa cenama.
- **Lični podaci:** kamera snima ljude, a snimak sa licem ili tablicom je lični podatak. Pre faze 2 proveriti šta Zakon o zaštiti podataka o ličnosti traži za čuvanje takvih slika (rok čuvanja, ko ih vidi, brisanje).

## Paketi

Besplatan paket daje jednu parcelu sa pravim upozorenjima, da korisnik vidi vrednost; plaća se veća površina, brže i češće obaveštavanje i izveštaji. Snimci visoke rezolucije su uvek doplata po komadu, jer svaki ima stvaran trošak.

### Privatni korisnici

| Funkcija | Besplatno | Čuvar | Imanje |
| --- | --- | --- | --- |
| Površina | 1 parcela, do 10 ha | do 50 ha, neograničen broj parcela | do 300 ha |
| Satelitski izvori | Sentinel-2 (optika) | Sentinel-2 i Sentinel-1 (radar, radi i kad je oblačno) | Isto kao Čuvar |
| Upozorenje o seči ili krčenju | Provera jednom nedeljno; samo optika, pa od oktobra do aprila nema upozorenja | Provera na 3 dana, cele godine; e-pošta, kasnije push | Isto, plus više primalaca (porodica, čuvar, lovočuvar) |
| Istorija parcele | 12 meseci | od 2017. | od 2017. |
| Izveštaj o šteti (PDF pre/posle) | ne | 2 mesečno | neograničeno |
| Deljenje parcele sa drugim nalogom | ne | ne | da |
| Snimak visoke rezolucije | doplata | doplata | doplata, 10% popusta |

U kodu su za sada površina, broj parcela, radar i učestalost provere ([odluka 0012](odluke/0012-paketi-kao-podaci.md)). Istorija je u svim paketima ista, od 1. januara pre dve godine, a mejl o upozorenju stiže i u besplatnom paketu. Ostali redovi se uvode kad dođe njihova funkcija.

### Doplate (za sve pakete)

- **Arhivski snimak 30–50 cm:** kupuje se kad upozorenje stigne, da se vidi šta se tačno desilo.
- **Novo snimanje na zahtev:** satelit snima parcelu u narednim danima; skupo zbog minimalne površine od 25 km², pa je realno za šume i velike plantaže ili kad više korisnika iz istog kraja deli porudžbinu.
- **Dodatni hektari:** iznad limita paketa, po hektaru godišnje.

### Firme i javni sektor

| Kupac | Šta dobija | Kako se naplaćuje |
| --- | --- | --- |
| Veća gazdinstva, plantaže, udruženja šumovlasnika, lovačka udruženja | Više korisnika, grupe parcela, izvoz podataka, API | Po hektaru godišnje, uz minimalni godišnji iznos |
| Osiguravajuće kuće i procenitelji | Izveštaji o šteti po polisi, pristup istoriji parcele | Po izveštaju ili godišnji ugovor |
| Opštine, Srbijašume, Vojvodinašume, inspekcije | Panel promena za celu teritoriju: seča, deponije, nova gradnja, poplave | Godišnja licenca po opštini ili po području |
| Putevi Srbije, železnica, Srbijagas, EPS, rudnici, projektanti | Mapa pomeranja tla (InSAR) za trasu, objekat ili klizište | Projekat (pilot), pa godišnje praćenje po km² ili po km trase |

## Model naplate i troškovi

Osnovni servisi koštaju skoro ništa po hektaru, jer su Sentinel podaci besplatni i za komercijalnu upotrebu; na početku je dovoljan besplatan server, a plaćeni od oko 100 € mesečno treba tek kad se obrađuje cela Srbija. Snimci visoke rezolucije se nikad ne daju besplatno: svaki se prodaje sa maržom preko nabavne cene.

Cene su predlog za početak, u evrima, preračunate po kursu od oko 117 dinara za evro (kurs proveriti na dan objave cenovnika). Cene za firme i javni sektor su procena i treba ih proveriti u razgovorima sa prvim kupcima.

### Predlog cena

| Stavka | Mesečno | Godišnje | Napomena |
| --- | --- | --- | --- |
| Besplatno | 0 | 0 | 1 parcela do 10 ha |
| Čuvar (do 50 ha) | 4,99 € (oko 585 RSD) | 39 € (oko 4.560 RSD) | godišnja je 35% jeftinija |
| Imanje (do 300 ha) | 14,99 € (oko 1.750 RSD) | 119 € (oko 13.900 RSD) |  |
| Dodatni hektar |  | 0,40 € po ha | iznad limita paketa |
| Arhivski snimak 50 cm, do 1 km² |  | 29 € po snimku | nabavna cena oko 10 $ |
| Arhivski snimak 30–49 cm, do 1 km² |  | 39 € po snimku | nabavna cena oko 19 $ |
| Novo snimanje 30–49 cm, do 1 km² |  | 59 € po snimanju | nabavna cena od 29 $, ako provajder potvrdi minimum od 1 km² za Srbiju |
| Firme (gazdinstva, udruženja) |  | 0,50 € po ha, najmanje 300 € | API i više korisnika |
| Opština, panel promena |  | 2.500–6.000 € | procena; ispod 1.000.000 RSD opština može da kupi bez tendera (prag proveriti u Zakonu o javnim nabavkama) |
| InSAR pilot (jedna trasa ili klizište) |  | 8.000–20.000 € po projektu | procena, nije provereno na tržištu |

### Nabavne cene snimaka visoke rezolucije

| Provajder | Arhiva | Novo snimanje | Najmanja površina | Izvor i datum |
| --- | --- | --- | --- | --- |
| SkyWatch | 50–99 cm od 10 $/km²; 30–49 cm od 19 $/km² | 50–99 cm od 12 $/km²; 30–49 cm od 29 $/km² | arhiva 1 km²; novo snimanje 30–49 cm 1 km², 50–99 cm 25 km² | [skywatch.com/data](https://skywatch.com/data), strana menjana 17. 6. 2026. |
| UP42 | vrlo visoka rezolucija od 6,80 €/km² | od 12,00 €/km² | Pléiades 0,1–1 km², Pléiades Neo 0,1–5 km², Planet 25 km² (zavisi od načina isporuke) | [up42.com/pricing](https://up42.com/pricing) i [docs.up42.com](https://docs.up42.com/data/catalog-min-charges), pročitano 11. 12. 2026. Krediti: 100 = 1 €, najmanja kupovina 100 €, važe 24 meseca |
| SkyFi | 31–50 cm 8 $/km²; 51 cm–1 m 5 $/km² | 31–50 cm 12 $/km²; 51 cm–1 m 8 $/km² | arhiva 5 km², novo snimanje 25 km² | [cenovnik avgust 2025](https://skyfi.com/files/SkyFi_Pricing_August_2025.pdf) |
| Planet (PlanetScope, 3 m, skoro dnevno) | Samouslužni plan Flex od 99 €/mes, samo snimci stariji od 30 dana; 50–450 kredita po km² (kredit oko 0,01 €) | Novije snimke daje samo ugovor | 1 km² po snimku | [planet.com/pricing](https://www.planet.com/pricing/), [krediti](https://docs.planet.com/platform/monitoring-credits/), pročitano 11. 12. 2026. |
| Planet Agriculture, Tier 3 (Srbija) | 0,32 €/ha godišnje, dnevni snimci i 2 godine arhive | | paketi od 500 ha | [planet.com/pricing/agriculture](https://www.planet.com/pricing/agriculture/), pročitano 11. 12. 2026. **Samo za poljoprivredu**; za šume cena po ugovoru |
| Planet SkySat (50 cm) preko UP42 ili SkyWatch | 6–10 $/km² | 12 $/km² (flexible), 40 $/km² (assured) | 25 km² | [docs.up42.com/data/planet](https://docs.up42.com/data/planet), [skywatch.com](https://skywatch.com/geospatial-data-providers/planet/) |

Najjeftiniji ulaz za doplatu je SkyWatch ili UP42, zbog minimalne površine od 1 km² ili manje. SkyFi ima nižu cenu po km², ali minimum od 5 km² diže cenu jednog snimka na oko 40 $.

### Besplatni izvori i njihove granice

- **Copernicus Data Space (CDSE), Sentinel Hub:** dokumentacija navodi 10.000 zahteva i 10.000 jedinica obrade (PU) mesečno, 300 u minuti ([kvote CDSE](https://documentation.dataspace.copernicus.eu/Quotas.html), pročitano 11. 12. 2026). Naš nalog ima 30.000 zahteva i 30.000 PU (tabla naloga, 22. 12. 2026); nije potvrđeno da je to trajno.
- **Preuzimanje sirovih snimaka (S3, OData, STAC):** 12 TB mesečno, posle toga brzina pada na 1 MB/s.
- **openEO:** 10.000 kredita mesečno.
- **Jedinica obrade:** slika 512×512 piksela sa 3 kanala; najmanji trošak po zahtevu je 0,005 PU (Process API) ili 0,01 PU (Statistical API) ([definicija PU](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/ProcessingUnit.html)).

### Računica po korisniku i hektaru

1. Jedna mala parcela (okvir do oko 26 ha) dobija oko 28 snimaka mesečno: 10 Sentinel-2 i 18 Sentinel-1. API ih traži na svaka 3 dana, posebno za optiku i za svaki od dva radarska prolaza, pa troši oko 31 zahtev i oko 3,7 PU mesečno. Istorija pri prijavi parcele je jednokratnih 9 zahteva i oko 28 PU (20–35). Računica i pretpostavke su u `analysis/RESULTS.md`, deo "Kapacitet besplatne kvote".
2. Uz granicu od 27.000 zahteva i 27.000 PU (10% ispod kvote našeg naloga) to pokriva oko 870 parcela pod nadzorom ili oko 960 novih parcela mesečno. API podrazumevano staje na 9.000, pa do podizanja te granice staje trećina, kao i ako kvota padne na 10.000 iz dokumentacije. Nadzor ograničava broj zahteva, a istoriju PU. Kad besplatni nalozi dobijaju samo optiku jednom nedeljno, kao u paketima, a plaćeni radar i optiku na 3 dana, staje oko 1.225 naloga (980 besplatnih i 245 plaćenih sa po 3 parcele). Sličice nisu uračunate.
3. Kad parcele više ne staju u besplatnu kvotu, backend sam preuzima cele snimke za Srbiju i obrađuje ih na svom serveru. Procena je nekoliko stotina GB mesečno, daleko ispod 12 TB, pa podaci ostaju besplatni.
4. Server: Hetzner AX42 (8 jezgara, 64 GB RAM, 2×512 GB NVMe) košta 99 € mesečno bez PDV-a i 49 € jednokratno ([hetzner.com](https://hetzner.com/dedicated-rootserver/ax42), pročitano 11. 12. 2026). Takav server treba tek kad backend sam obrađuje celu Srbiju. Za prvih nekoliko stotina parcela dovoljan je besplatan Oracle Cloud server (Ampere A1: 2 jezgra, 12 GB RAM, 200 GB diska, 10 TB saobraćaja mesečno), jer obradu radi Copernicus Sentinel Hub ([Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm), pročitano 11. 12. 2026). Oracle je 15. 6. 2026. prepolovio ovu kvotu ([InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)) i može da ugasi instancu koja 7 dana radi ispod 20% opterećenja, pa podaci moraju imati rezervnu kopiju van tog servera.
5. Na početku su fiksni troškovi skoro nula: besplatan server, domen i nalozi u prodavnicama aplikacija. Oko 150 € mesečno postaju tek sa plaćenim serverom i sopstvenom obradom cele Srbije. Po hektaru to je praktično nula: ako se obrađuje cela Srbija, isti trošak važi za 10 ili 100.000 parcela.
6. Naplata preko Paddle-a košta 5% + 0,50 $ po transakciji ([paddle.com/pricing](https://www.paddle.com/pricing), pročitano 11. 12. 2026). Na mesečnih 4,99 € to je oko 15%, a na godišnjih 39 € oko 6%. Zato je godišnja pretplata podrazumevana.
7. Prelomna tačka sa plaćenim serverom: oko 50 godišnjih pretplata na Čuvar (svaka donosi neto oko 36 €) pokriva fiksne troškove od 150 € mesečno. Dok radi besplatan server, svaka pretplata je skoro čista zarada.

### Kada se isplati pretplata na komercijalne snimke

- **Snimci visoke rezolucije:** pretplata se ne isplati. SkyWatch nema platformsku naknadu ni godišnji minimum, a UP42 krediti važe 24 meseca, pa se kupuje po porudžbini i odmah naplaćuje korisniku.
- **Skoro dnevni nadzor (PlanetScope, 3 m):** PlanetScope nije oštra slika (3 m, ne vide se stabla), već češći i nešto oštriji nadzor. Za njive Planet Agriculture košta oko 0,32 €/ha godišnje (500 parcela od 5 ha: oko 2.600 € godišnje sa kreditima). Za šume taj plan nije dozvoljen, pa treba ponuda; dok ne stigne, računa se oko 1,5 €/ha godišnje ili više (500 šumskih parcela od 5 ha: oko 8.000 € godišnje). Kupovina snimak po snimak ne ide, jer je najmanja naplata 1 km² po snimku, 20 puta više od parcele od 5 ha. Copernicus (CCM) daje Planet snimke besplatno samo javnim institucijama, ne firmama. Licenca dozvoljava prikaz snimaka i upozorenja vlasniku parcele u aplikaciji, ali ne javno deljenje ni preuzimanje za dalju distribuciju. Isplati se tek kad zbir doplata za dnevni nadzor pokrije godišnju ponudu Planeta. Pravilo: broj korisnika × godišnja doplata ≥ cena Planet paketa za njihovu ukupnu površinu. Primer: ako Planet ponudi paket od 3.000 € godišnje, a doplata za dnevni nadzor je 60 € godišnje po korisniku, potrebno je najmanje 50 korisnika koji je plaćaju. Pre toga treba dobiti ponudu i partnerski ugovor koji dozvoljava prikaz snimaka korisnicima.

## Naplata iz Srbije

Za pretplate na vebu najlakši put je Paddle, jer je on prodavac prema kupcu i sam obračunava porez u inostranstvu; Stripe ne radi sa firmama iz Srbije. Domaće firme i javni sektor plaćaju fakturom na tekući račun.

| Način | Radi za srpskog preduzetnika ili firmu | Za koga | Trošak | Izvor |
| --- | --- | --- | --- | --- |
| Paddle (prodavac u ime tvoje firme) | Verovatno da: Srbija nije na listi nepodržanih zemalja, ni za prodavce ni za kupce | Pretplate i doplate na vebu, domaći i strani kupci | 5% + 0,50 $ po transakciji, bez mesečne naknade | [Paddle, podržane zemlje](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle); [Paddle cene](https://www.paddle.com/pricing), pročitano 11. 12. 2026. Konačno se potvrđuje pri verifikaciji naloga |
| Stripe | Ne: Srbija nije na listi zemalja |  |  | [stripe.com/global](https://stripe.com/global), pročitano 11. 12. 2026 |
| Lemon Squeezy | Ne prima nove prijave i gasi se 31. 3. 2027. |  |  | [Lemon Squeezy](https://docs.lemonsqueezy.com/help/getting-started/supported-countries) |
| Kartice preko domaće banke ili Monri | Da: banke nude prihvatanje kartica na internetu, Monri posluje u Srbiji | Domaći kupci u dinarima | po ugovoru sa bankom | [Monri](https://monri.com/about-us) |
| NBS IPS QR (instant plaćanje iz m-banking aplikacije) | Da: svaka banka koja prima kartice na internetu mora da ponudi i IPS | Domaći kupci, jednokratno plaćanje (godišnja pretplata, doplata) | isti kao na fizičkom prodajnom mestu, po ugovoru sa bankom | [NBS IPS za internet trgovce](https://ips.nbs.rs/en/trgovci/prihvatanje-instant-placanja-na-internet-prodajnim-mestima) |
| Faktura i uplata na račun | Da | Firme, opštine, javna preduzeća | nema provizije | e-faktura preko SEF-a; detalje proveriti sa knjigovođom |

### Predlog

1. **Prva verzija:** procesor plaćanja na vebu Paddle (odluka 0016), za godišnje i mesečne pretplate i doplate za snimke.
2. **Kad domaći kupci počnu da traže dinare:** ugovor sa bankom ili Monrijem za kartice i IPS QR. IPS nema automatsko ponavljanje plaćanja, pa je tu godišnja pretplata pravilo.
3. **Firme i javni sektor:** predračun i faktura; za opštine iznos ispod praga javne nabavke ubrzava prvi ugovor.
4. **Mobilna aplikacija:** pretplata se kupuje i u aplikaciji, preko Apple In-App Purchase i Google Play Billing. Apple dozvoljava naplatu samo na vebu jedino "reader" aplikacijama (pravilo 3.1.3), a Noro to nije. Pretplata je vezana za nalog i važi na svim platformama, ma gde je kupljena (odluka `docs/odluke/0015-naplata-po-platformi-ista-pretplata.md`).
5. **PayPal** nije dobar izbor: prilivi se automatski menjaju u dinare, a NBS nema nadzor nad njegovim radom u Srbiji ([zuniclaw.com, ažurirano oktobra 2025](https://zuniclaw.com/paypal-u-srbiji)).

## Arhitektura

Jedno jezgro (nalozi, parcele, paketi, obaveštenja) i odvojeni moduli za svaki servis; novi servis se dodaje kao modul koji čita iste parcele i upisuje svoja upozorenja, bez izmena u aplikacijama. Što više posla radi PostgreSQL (prostorni upiti, statistika po parceli, red poslova, raspored), to je manje koda u API-ju i manje Pythona. Sve što radi na serveru pakuje se u Docker.

```mermaid
flowchart TB
  subgraph Izvori
    SH[Copernicus Sentinel Hub: statistika i sličice po parceli]
    RAW[Sentinel-1 i Sentinel-2 cele scene]
    EXT[FIRMS, GFW, Open-Meteo]
    VHR[Kupljeni snimci: SkyWatch, UP42, SkyFi]
  end
  subgraph Backend["Docker Compose na jednom serveru (prvo besplatan Oracle, kasnije Hetzner)"]
    API[API: Laravel Go]
    DB[(PostgreSQL: PostGIS, pgmq, pg_cron)]
    S3[(S3 skladište, COG)]
    TT[TiTiler]
    W[Python obrada: tek od sopstvene obrade]
  end
  subgraph Aplikacije
    WEB[Veb: Angular + MapLibre GL JS]
    IOS[iOS: Swift, SwiftUI + MapLibre Native]
    AND[Android: Kotlin, Compose + MapLibre Native]
  end
  SH & EXT & VHR --> API
  RAW -.-> W
  API --> DB & S3
  DB -. pgmq .-> W
  W -.-> DB & S3
  S3 --> TT
  WEB & IOS & AND --> API
  WEB & IOS & AND --> TT
```

Isprekidane linije su deo koji se uvodi tek kad backend sam obrađuje cele scene (kad parcele više ne staju u besplatnu kvotu, vidi "Računica po korisniku i hektaru"). Do tada Sentinel Hub radi obradu na svojoj strani, a API samo šalje poligon parcele i dobija statistiku i sličicu.

### Delovi i alati

| Deo | Predlog | Zašto |
| --- | --- | --- |
| API | Laravel Go (beta), uz plan B: Goravel ili čist Go sa pgx (vidi ispod) | Nalozi, parcele, paketi, naplata, obaveštenja i pozivi ka Sentinel Hub-u |
| Baza | PostgreSQL sa proširenjima (vidi ispod) | Parcele, prostorni upiti, vremenske serije, red poslova i raspored na jednom mestu |
| Obrada, faze 1–2 | Sentinel Hub Statistical i Process API, poziva ih API direktno preko HTTP-a | Dok parcele staju u besplatnu kvotu, obrada je na strani Copernicusa, pa Python na serveru ne treba |
| Obrada, od sopstvene obrade i faze 4 | Python radnici: rasterio, xarray, GDAL, pystac-client; za InSAR SNAP, ISCE2, MintPy | Za cele scene i InSAR alati postoje samo u Pythonu. Python ovde nije spor: računanje rade GDAL i NumPy, koji su napisani u C-u |
| Red poslova | `database` drajver Laravel Go-a ([odluka 0010](odluke/0010-red-poslova.md)); pgmq tek za razmenu sa Python obradom | Radi nad istim PostgreSQL-om, bez Redisa i bez našeg koda za red |
| Raspored | Raspored iz Laravel Go; pg_cron za čist SQL | Provera novih snimaka, čišćenje isteklih podataka |
| Skladište | S3-kompatibilno skladište (RustFS lokalno), snimci kao Cloud Optimized GeoTIFF (COG) | Isečci po parceli, jeftino čuvanje |
| Prikaz mapa | Vektorske pločice parcela iz PostGIS-a (`ST_AsMVT`), rasterske pločice iz TiTilera, MapLibre GL JS na vebu i MapLibre Native na telefonima | Bez komercijalnih servisa za mape; isti stil na sve tri platforme |
| Veb | Angular (poslednja verzija, sada 22) | Tvoj alat; pravila su u "Veb aplikacija" |
| iOS | Swift, SwiftUI, MapLibre Native, push preko APNs | Bolja mapa, rad sa lokacijom na terenu i pozadinska obaveštenja |
| Android | Kotlin, Jetpack Compose, MapLibre Native, push preko Firebase Cloud Messaging | Isto kao iOS |
| Ugovor API-ja | OpenAPI specifikacija u `contracts/`; iz nje se generišu klijenti za Angular (TypeScript), iOS (Swift) i Android (Kotlin) | Laravel Go ne pravi OpenAPI sam, pa se specifikacija piše ručno (uz agenta) i proverava testom protiv API-ja |
| Pakovanje | Docker image za API, obradu i TiTiler; Docker Compose za lokalni rad i server | Oracle Ampere je ARM, pa se image-i grade za `linux/arm64` i `linux/amd64` |

### API: Laravel Go ili Laravel Rust

Laravel je 1. i 2. decembra 2026. izbacio prve beta verzije zvaničnih okvira za Rust i Go ([Laravel Rust](https://laravel.com/blog/introducing-laravel-for-rust), [Laravel Go](https://laravel.com/blog/introducing-laravel-for-go)). Oba imaju isto što i Laravel PHP: modele i migracije za PostgreSQL, sirov SQL, redove poslova (baza, Redis, SQS), e-poštu (Resend, SES), prijavu i raspored, a kompajliraju se u jedan binarni fajl.

| | Laravel Go | Laravel Rust |
| --- | --- | --- |
| Osnova | Go standardna biblioteka (`net/http`) | Axum i Tokio |
| Provera grešaka | Pri pokretanju i u testovima; pogrešno polje u validaciji ne prolazi kompajliranje | Pri kompajliranju: kolone, relacije i dozvole |
| Kompajliranje | Brzo, malo prostora na disku | Sporo, mnogo prostora na disku; u Docker build-u treba keš |
| Rad sa agentima | Brz krug izmena i testova; Go je jednostavan i agentima i za čitanje | Kompajler hvata više grešaka agenta, ali je svaki krug sporiji |
| Zrelost | Beta, bez obećanja o stabilnosti API-ja | Beta, verzije 0.1.x se brzo menjaju; Laravel tvrdi da je skoro izjednačen sa PHP verzijom |

Predlog: **Laravel Go.** Brže kompajliranje znači brži rad sa agentima, image je mali i staje na besplatan Oracle server, a performanse su za ovaj API više nego dovoljne.

Rizici i kako se smanjuju:

1. **Oba okvira su stara nedelju dana.** Agenti ih skoro ne poznaju iz učenja, pa dokumentacija okvira ide u repo ili u kontekst agenta (`api/CLAUDE.md` sa linkovima i primerima), a verzija se zaključava.
2. **PostGIS se ne pominje u dokumentaciji.** Prostorni upiti se pišu kao sirov SQL i SQL funkcije u bazi, ne preko ORM-a. To je ionako najbolji način za PostGIS, a uz to logika ostaje u bazi ako se okvir promeni.
3. **Plan B:** ako se Laravel Go pokaže nestabilnim pre faze 1, prelazi se na Goravel (stariji okvir za Go po uzoru na Laravel, verzija 1.19) ili čist Go sa pgx. Pošto je logika u SQL-u i OpenAPI ugovoru, prelazak ne dira bazu ni aplikacije.

### Šta radi PostgreSQL

| Proširenje | Za šta | Od kada |
| --- | --- | --- |
| PostGIS | Parcele kao poligoni, provera i popravka geometrije (`ST_MakeValid`), površina, preklapanja, uvoz KML i GeoJSON (`ST_GeomFromKML`, `ST_GeomFromGeoJSON`), vektorske pločice (`ST_AsMVT`) | Faza 1 |
| pgmq | Red poslova između API-ja i Python obrade | Od sopstvene obrade; instaliran, još se ne koristi |
| pg_cron | Periodični poslovi u samoj bazi | Kad zatreba; instaliran, još se ne koristi |
| Particionisane tabele (ugrađeno) ili TimescaleDB | Vremenske serije indeksa po parceli (NDVI, radarski odziv po datumu), brzi upiti za grafik i za prag upozorenja | Faza 1 particije; TimescaleDB samo ako zatreba |
| postgis_raster | Statistika po parceli nad COG-om van baze (`ST_Clip`, `ST_SummaryStats`) | Sopstvena obrada: deo "statistika po parceli" može iz Pythona da pređe u SQL |
| h3-pg | Heksagonalna mreža za zbirni prikaz promena po opštini | Faza 3 |

Šta PostgreSQL ne može da zameni: preuzimanje i pripremu celih scena (maska oblaka, kalibracija radara, mozaik) i InSAR. To ostaje Python, ali tek kad dođe sopstvena obrada i faza 4.

### Veb aplikacija

- Angular poslednje verzije (sada 22.3), ažurira se na svaku glavnu verziju preko `ng update`.
- Samostalne (standalone) komponente, signali za stanje, rad bez zone.js (podrazumevano od verzije 21), novi kontrolni tok u šablonima (`@if`, `@for`), `inject()` umesto konstruktora, lenje učitavanje ruta.
- Tipovi za API se generišu iz `contracts/openapi.yaml` (`npm run api:types`), ne pišu se ručno.
- MapLibre GL JS za mapu; parcele su zasad GeoJSON iz API-ja. Vektorske pločice iz PostGIS-a dolaze kad parcela bude mnogo, a snimci iz TiTilera sa satelitskom podlogom.

### Lokalni razvoj i Docker

Docker služi da backend i baza rade isto na laptopu i na serveru. Za frontend to ne važi: Angular se razvija lokalno kao i do sada, a Docker se koristi samo za produkcijski build.

| Deo | Lokalno | Produkcija |
| --- | --- | --- |
| PostgreSQL, RustFS (S3), TiTiler | Docker Compose | Docker Compose |
| API (Laravel Go) | Docker Compose sa automatskim restartom na izmenu, ili `go run` lokalno | Docker image, jedan binarni fajl |
| Veb (Angular) | `ng serve` direktno na Mac-u, sa proxy-jem ka API-ju u Dockeru | Docker image: build u Node kontejneru, statički fajlovi u Caddy kontejneru |
| iOS, Android | Xcode, Android Studio | Prodavnice aplikacija, build u GitHub Actions |

Zašto Angular ne radi u Dockeru tokom razvoja: na macOS-u Docker vidi fajlove preko deljenog foldera, pa je praćenje izmena sporije, osvežavanje ponekad kasni, a `node_modules` mora u poseban volume. Lokalni `ng serve` je brži i radi isto kao do sada. Produkcijski build ipak ide kroz Docker, pa se razlike u okruženju vide pre objave.

Komande u korenu repoa:

- `make up` diže bazu, skladište i TiTiler.
- `make api` pokreće API, radnika reda i raspored.
- `make web` pokreće `ng serve` sa proxy-jem.
- `make release` pokreće produkcijski image API-ja lokalno.
- Ostale: `make help`.

### Organizacija koda

Tačna struktura, domeni i standard za svaki folder su u [docs/arhitektura.md](arhitektura.md), a odluke u [docs/odluke/](odluke/). Ovde je pregled.

Sve je u jednom GitHub repou (monorepo), podeljeno po folderima. Svaki folder ima svoj alat za build, a ugovor između njih je OpenAPI specifikacija.

```
noro/
├── api/                # Laravel Go: nalozi, parcele, paketi, naplata, obaveštenja, Sentinel Hub; šema baze u api/database/
├── processing/         # Python: sopstvena obrada scena i InSAR; pravi se tek kad zatreba
├── analysis/           # Python: faza 0, skripte i notebook-ovi
├── web/                # Angular + MapLibre GL JS
├── ios/                # Xcode projekat, SwiftUI
├── android/            # Gradle projekat, Kotlin + Compose
├── contracts/
│   └── openapi.yaml    # ugovor API-ja; iz njega se generišu klijenti
├── infra/
│   ├── compose.yaml    # PostgreSQL (PostGIS, pgmq, pg_cron), RustFS, TiTiler, api
│   └── deploy/         # podešavanje servera, rezervne kopije
├── docs/
├── Makefile
└── README.md
```

Pravila:

1. **Jedan repo, bez git submodule-a.** Promena API-ja i svih klijenata ide u jednom commitu.
2. **Folderi ne uvoze kod jedni od drugih.** Razgovaraju samo preko API-ja, baze (pgmq i SQL funkcije) i `contracts/openapi.yaml`.
3. **Svaki folder ima svoj `CLAUDE.md`** sa komandama za build i test i pravilima za taj deo, da agent radi samo sa onim što mu treba.
4. **CI po folderu** (još nije podešen). GitHub Actions pokreće samo poslove za folder koji se promenio (`paths: [api/**]`, `paths: [ios/**]` i tako dalje).
5. **Folderi se prave kad dođe njihova faza**, da repo ne bude pun praznih kostura.
6. **Izdvajanje kasnije.** Ako neki deo dobije svoj tim ili javni repo, izdvaja se sa istorijom preko `git subtree split`.

### Kako modul radi

1. Modul se prijavi za vrstu podataka koja mu treba (Sentinel-2, Sentinel-1, kupljeni snimak).
2. Kad stigne nova scena, za svaku parcelu sa pravom na taj modul upisuje se posao u red.
3. Posao dobija statistiku za parcelu (dok staje u besplatnu kvotu, od Sentinel Hub-a, kasnije iz sopstvene obrade), upisuje je u vremensku seriju, a detektor (Go, [odluka 0013](odluke/0013-detektor-u-go.md)) je poredi sa prethodnim stanjem; ako je prag pređen, upisuje upozorenje.
4. API šalje obaveštenje i pokazuje upozorenje u aplikacijama; pravo na modul i učestalost dolaze iz paketa korisnika.
5. Za kupljene snimke postoji jedan adapter po provajderu (SkyWatch, UP42, SkyFi), pa se provajder menja bez izmena u modulima.

## Plan po fazama i prvi korisnici

Prvo se proverava da li upozorenja o seči pogađaju stvarne slučajeve, pa tek onda pravi aplikacija; prvi plaćeni proizvod je veb aplikacija sa paketima Besplatno i Čuvar. Trajanja su procena za jednog developera koji radi pored drugih poslova, uz agente za programiranje (Claude Code) za većinu koda.

| Faza | Šta se pravi | Okvirno trajanje | Kada se ide dalje |
| --- | --- | --- | --- |
| 0. Provera ideje | Skripta koja na 5–10 poznatih slučajeva seče u Srbiji (iz vesti i Global Forest Watch upozorenja) računa promenu iz Sentinel-1 i Sentinel-2 | 2 nedelje | Kad algoritam vidi većinu poznatih seča, a lažnih upozorenja je malo |
| 1. MVP na vebu | Nalog, crtanje ili otpremanje parcele (KML/GeoJSON), upozorenja e-poštom, osnovni PDF izveštaj, paketi Besplatno i Čuvar (do prve naplate daju se ručno), politika privatnosti | 6–8 nedelja | Kad prvih 50 korisnika ima aktivne parcele i bar nekoliko plaća |
| 2. Mobilna i doplate | Nativne aplikacije, Android pa iOS (Kotlin i Swift), push obaveštenja, paket Imanje, deljenje parcele, istorija od 2017, doplata za arhivski snimak visoke rezolucije, mejl adresa po parceli za kamere, ručna prijava sa terena | 4–6 nedelja | Doplata se pušta tek posle pisane potvrde provajdera da snimak sme da se isporuči korisniku |
| 3. Firme i opštine | Grupe parcela, API, webhook za druge izvore nadzora, panel promena za opštinu, izveštaji za osiguranje | 6–8 nedelja | Pilot sa jednom opštinom ili jednim udruženjem šumovlasnika |
| 4. InSAR pilot | Mapa pomeranja tla za jednu trasu, klizište ili rudnik | 2–3 meseca učenja i obrade | Kad postoji kupac spreman da plati pilot i stručni partner za proveru na terenu |

### Stanje faze 1

Stanje 22. 12. 2026. Faza 0 je završena: uslov je ispunjen za požare i seče od 0,3 ha naviše (`analysis/RESULTS.md`).

| Deo MVP-a | Stanje |
| --- | --- |
| Nalog, sesije, izvoz i brisanje podataka | Urađeno; prijava Google nalogom i engleski jezik nisu |
| Crtanje i uvoz parcele, pretraga mesta | Urađeno; satelitska podloga nije |
| Nadzor i upozorenja mejlom | Urađeno, isključeno do probe sa oko 10 parcela u januaru 2027. |
| Paketi, probni period, ručno dodeljivanje | Urađeno |
| Naplata na vebu (Paddle) | Radi u sandbox-u; nalog za pravu naplatu još ne postoji. Nije uslov za MVP |
| Politika privatnosti i uslovi | Nacrti su u aplikaciji; čekaju podatke firme i advokata (`docs/pravno/README.md`) |
| PDF izveštaj, slike pre i posle, beleške, nedeljni pregled | Nije počelo |
| Server, slanje mejlova, rezervne kopije, CI | Nije počelo |

Pre objave treba završiti [Esri stavke za server](satelitska-podloga.md#pre-objave-na-server), zameniti i javne OpenStreetMap pločice ([satelitska-podloga.md](satelitska-podloga.md)) i proveriti aplikaciju na pravom telefonu, u Safariju i Firefox-u i sa čitačem ekrana.

## Pristup tržištu u Srbiji

Prvi kupac je privatni vlasnik šume koji ne živi pored nje: privatne šume pokrivaju oko 1,2 miliona hektara, vlasnik sam odgovara za njihovu zaštitu, a krađu je teško dokazati. Ulaz je besplatna provera istorije parcele, a tek posle nje pretplata.

Zašto baš oni: svaka seča, i u privatnoj šumi, traži doznaku ovlašćenog šumarskog inženjera ili tehničara, a Srbijašume obeležavaju posečeno drvo ([Kurir, jul 2023](https://biznis.kurir.rs/odrziva-buducnost/4196598/cak-ni-privatne-sume-nije-dozvoljeno-seci-bez-doznake/)). Za fizička lica kazne su 10.000–100.000 dinara, svedoci se plaše da svedoče, a Srbija je 2023. izgubila oko 7.900 ha šume, skoro duplo više nego 2022. ([NIN preko 021.rs, septembar 2024](https://www.021.rs/info/srbija/387655/hiljade-hektara-sume-u-srbiji-nestaju-ko-ih-pustosi-i-kakva-je-kaznena-politika)). Datirani satelitski snimak je tu dokaz koji vlasniku inače fali.

### Kome prvo

| Red | Segment | Zašto bi platio | Gde ih naći |
| --- | --- | --- | --- |
| 1 | Privatni šumovlasnici koji ne žive uz šumu | Saznaju za seču za nekoliko dana umesto meseci, i imaju dokaz za policiju i inspekciju | Facebook grupe sela i šumovlasnika, lokalne šumarije koje rade doznaku, udruženja šumovlasnika |
| 2 | Dijaspora sa imanjem u Srbiji | Ne mogu da obiđu imanje, a već plaćaju u evrima | Zavičajna udruženja i Facebook grupe dijaspore, oglasi ciljani po zemlji |
| 3 | Kupci i prodavci zemljišta i šuma | Jednokratni izveštaj o istoriji parcele pre kupovine (seča, plavljenje, gradnja) | Geometri, agencije za nekretnine, oglasi za prodaju šuma i njiva |
| 4 | Lovačka udruženja i veća gazdinstva | Velika površina koju niko ne obilazi redovno | Lovački savezi, poljoprivredne savetodavne službe |
| 5 | Voćari i ratari | Izveštaj o šteti od grada, poplave ili suše, ne krađa roda | Savetodavne službe, portali Agroklub i Agromedia, Međunarodni poljoprivredni sajam u Novom Sadu (svake godine u maju) |
| 6 | Opštine i javna preduzeća | Pregled promena na celoj teritoriji | Tek kad postoje reference iz segmenata 1–4 |

Segment 3 je nova ideja: izveštaj o istoriji parcele može da se prodaje jednokratno, bez pretplate, i koristi isti kod kao faza 0.

### Korak po korak

1. **Razgovori pre koda (nedelje 1–2):** 15–20 razgovora sa vlasnicima šuma i ljudima iz dijaspore, sa pitanjima ispod. Cilj je da se čuje kako sada saznaju za seču i koliko bi platili.
2. **Ručna provera parcele (nedelje 2–4):** jednostavna stranica na kojoj vlasnik nacrta parcelu; skripta iz faze 0 napravi izveštaj o promenama u poslednje 2–3 godine i šalje se e-poštom. Besplatno za prvih 30. To meri interes i daje stvarne primere za promociju, uz dozvolu vlasnika.
3. **Stranica sa listom čekanja:** jasna ponuda, primeri pre/posle iz javnih slučajeva seče, prijava e-poštom. Od nje kreće MVP iz faze 1.
4. **Sadržaj:** kratki video snimci pre/posle za Facebook, Instagram, TikTok i YouTube; tekstovi na sajtu tipa "Šta da radim kad mi iseku šumu" (policija, šumarska inspekcija, šumarija), jer ih ljudi traže baš tada.
5. **Partneri koji već imaju kontakt sa vlasnicima:** geometri (imaju granice parcela u digitalnom obliku), lokalne šumarije, savetodavne službe, agencije za nekretnine.
6. **Prelaz na plaćeno:** posle besplatne parcele i 30 dana paketa Čuvar, korisnik bira da li nastavlja.

### Pitanja za razgovore

1. Gde je imanje i koliko često ga obilazite?
2. Da li vam se desila seča ili krađa? Kako ste saznali i posle koliko vremena?
3. Šta ste uradili posle: policija, inspekcija, ništa? Šta vam je falilo kao dokaz?
4. Ko sada pazi na imanje (komšija, rođak, čuvar) i da li ga plaćate?
5. Da li imate granice parcele od geometra, ili biste ih crtali na mapi?
6. Koliko biste godišnje platili da za seču saznate u roku od nekoliko dana?

### Poruka

- **Glavna:** "Saznajte za seču na svojoj šumi za nekoliko dana, ne za nekoliko meseci."
- **Druga:** "Datirani satelitski snimak kao dokaz za policiju i inspekciju."

### Šta izbegavati

- **Obećanja:** aplikacija ne sprečava krađu i ne vidi pojedinačna stabla; to pisati otvoreno.
- **Kontakt iz katastra:** ne tražiti vlasnike preko podataka RGZ-a; to su lični podaci, a uslovi RGZ ne dozvoljavaju preuzimanje.
- **Opštine na početku:** prodaja javnom sektoru traje dugo i traži reference; ide posle prvih plaćenih korisnika.

### Šta meriti od prvog dana

1. Koliko upozorenja korisnik potvrdi kao tačna (dugme "tačno / lažna uzbuna" uz svako upozorenje).
2. Koliko besplatnih korisnika pređe na plaćeni paket u prvih 60 dana.
3. Koliko korisnika kupi snimak visoke rezolucije posle upozorenja.

## Licence i pravna pitanja

Najveće otvoreno pitanje je licenca za snimke visoke rezolucije: obična kupovina dozvoljava samo internu upotrebu kupca, pa doplata ne sme da se pusti pre pisane potvrde provajdera. Sve ostalo se rešava pravilima u samoj aplikaciji. Ovo nije pravni savet.

- **Sentinel podaci:** slobodni i za komercijalnu upotrebu; u aplikaciji i izveštajima navodi se izvor (Copernicus Sentinel podaci).
- **Komercijalni snimci:** SkyFi EULA dozvoljava samo internu upotrebu kupca (provereno u katalogu, cenovnik avgust 2025). Planet ima partnerski program koji dozvoljava isporuku krajnjim korisnicima uz njihov EULA. Pre faze 2 treba pismeno pitati SkyWatch i UP42 da li smeju da se kupuju snimci za krajnjeg korisnika preko API-ja.
- **Granice parcela:** podaci RGZ/GeoSrbija se ne preuzimaju bez pisane saglasnosti RGZ-a. Korisnik crta parcelu ili otprema svoj KML/GeoJSON i potvrđuje da ima pravo da je prati.
- **Lični podaci (Zakon o zaštiti podataka o ličnosti):** lokacija parcele uz ime vlasnika je lični podatak. Potrebni su politika privatnosti, jasna svrha, rok čuvanja i brisanje naloga na zahtev. Za server u EU (Hetzner u Nemačkoj ili Finskoj) proveriti da li je prenos dozvoljen bez dodatnih mera.
- **Snimci sa kamera:** fotografije koje korisnik šalje sa svojih kamera mogu da sadrže lica i tablice. Treba odrediti rok čuvanja, ko ih vidi i kako se brišu, i u uslovima korišćenja reći da korisnik odgovara za postavljanje kamere.
- **Tuđe parcele:** aplikacija ne sme da postane alat za praćenje tuđeg imanja; prijava parcele uz izjavu korisnika i mogućnost prijave zloupotrebe.
- **Šta upozorenje ne garantuje:** pri 10 m po pikselu ne vide se pojedinačna stabla, a oblaci kasne optiku. Izveštaj je pomoćni dokaz sa datumom i izvorom, ne veštačenje. To treba pisati u uslovima korišćenja.
- **Firma i porezi:** oblik (preduzetnik ili DOO), PDV i e-faktura za firme i javni sektor dogovoriti sa knjigovođom pre prve naplate.

## Izvori

Cene i uslovi pročitani 11. 12. 2026, osim gde piše drugačije.

- [Laravel, Introducing Laravel for Rust](https://laravel.com/blog/introducing-laravel-for-rust), 1. 12. 2026
- [Laravel, Introducing Laravel for Go](https://laravel.com/blog/introducing-laravel-for-go), 2. 12. 2026
- [Goravel](https://www.goravel.dev/)
- [Hunter Premium PRO 4G, uputstvo, strana 20](https://manualslib.com/manual/2782475/Hunter-Premium-Pro-4g.html?page=20), pročitano 12. 12. 2026
- [Reolink, vodič za 4G kamere](https://reolink.com/blog/cellular-trail-cameras-buying-guide/), pročitano 12. 12. 2026
- [SkyWatch, cene snimaka](https://skywatch.com/data) (strana menjana 17. 6. 2026)
- [UP42, cene](https://up42.com/pricing)
- [UP42, minimalne površine](https://docs.up42.com/data/catalog-min-charges)
- [SkyFi, cenovnik avgust 2025](https://skyfi.com/files/SkyFi_Pricing_August_2025.pdf)
- [Planet, samostalna kupovina, maj 2025](https://www.planet.com/pulse/planet-enables-self-service-purchasing-for-small-customers-on-planet-insights-platform/)
- [Planet, paketi Insights Platform, avgust 2026](https://support.planet.com/hc/en-us/articles/38620848896285)
- [CDSE, kvote](https://documentation.dataspace.copernicus.eu/Quotas.html)
- [CDSE, definicija jedinice obrade](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/ProcessingUnit.html)
- [Hetzner AX42](https://hetzner.com/dedicated-rootserver/ax42)
- [Paddle, podržane zemlje](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle)
- [Paddle, cene](https://www.paddle.com/pricing)
- [Stripe, zemlje](https://stripe.com/global)
- [Lemon Squeezy, podržane zemlje i gašenje](https://docs.lemonsqueezy.com/help/getting-started/supported-countries)
- [NBS IPS za internet trgovce](https://ips.nbs.rs/en/trgovci/prihvatanje-instant-placanja-na-internet-prodajnim-mestima)
- [Monri, tržišta](https://monri.com/about-us)
- [PayPal u Srbiji, zuniclaw.com](https://zuniclaw.com/paypal-u-srbiji) (ažurirano oktobra 2025)
- [Katalog satelitskih podataka i proizvoda](https://claude.ai/artifact/D9RfHgkfGZAAyg87yYoXUR): EGMS ne pokriva Srbiju, oko 47% šuma privatno, AgroSense, uslovi RGZ, SkyFi EULA

* [Oracle Cloud, Always Free resursi](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm)
* [InfoQ, smanjenje Oracle besplatne kvote, jul 2026](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)
* [Kurir, seča u privatnim šumama i doznaka, jul 2023](https://biznis.kurir.rs/odrziva-buducnost/4196598/cak-ni-privatne-sume-nije-dozvoljeno-seci-bez-doznake/)
* [NIN preko 021.rs, gubitak šuma i kazne, septembar 2024](https://www.021.rs/info/srbija/387655/hiljade-hektara-sume-u-srbiji-nestaju-ko-ih-pustosi-i-kakva-je-kaznena-politika)
