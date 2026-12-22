# Uslovi korišćenja za Noro

> **Nacrt, nije konačan tekst.** Napisan je prema onome što kod Noro-a radi 18. 12. 2026. (main, commit 29f54b8). Pre prvih korisnika koji plaćaju treba da ga pregleda advokat i da se popune polja u uglastim zagradama `[...]`. Napomene `[ADVOKAT: ...]` su pitanja za pregled i brišu se iz objavljenog teksta. Kad se promeni ono što Noro radi, paketi ili način plaćanja, menjaju se i ovi uslovi.

Važi od: [DATUM OBJAVE]
Verzija: 0.1 (nacrt)

## 1. Ko smo i šta su ovi uslovi

Noro pruža:

- [NAZIV: ime i prezime preduzetnika sa nazivom radnje, ili naziv društva]
- [PRAVNA FORMA: preduzetnik ili doo]
- [ADRESA SEDIŠTA]
- Matični broj: [MB], PIB: [PIB]
- Email za podršku: [EMAIL ZA PODRŠKU]

U ovim uslovima "Noro", "mi" i "nas" označavaju tog pružaoca usluge. "Ti" si osoba koja ima nalog na Noro-u ili ga koristi na vebu ili u mobilnoj aplikaciji.

Ovi uslovi su ugovor između tebe i nas o korišćenju Noro-a. Kad praviš nalog, potvrđuješ da si ih pročitao i da ih prihvataš. Ako ih ne prihvataš, nemoj da koristiš Noro.

Kako postupamo sa tvojim podacima o ličnosti piše u [Politici privatnosti](politika-privatnosti.md), koja je poseban dokument.

Za kupovinu plaćenog paketa važe i uslovi prodavca preko kog plaćaš (tačka 7).

## 2. Pojmovi

- **Parcela:** površina koju si sam nacrtao na mapi ili uvezao iz svog fajla (KML, KMZ, GeoJSON ili zipovan shapefile), sa imenom i vrstom zemljišta.
- **Praćenje:** redovna obrada novih satelitskih snimaka za tvoje parcele kako bi Noro primetio promene na zemljištu.
- **Upozorenje:** obaveštenje da je na parceli primećena promena. Može biti **moguća promena** (prvi sumnjiv snimak, vidi se samo u aplikaciji) ili **potvrđeno** (promena se vidi na više snimaka zaredom; samo potvrđeno upozorenje šaljemo i emailom).
- **Paket:** obim usluge koji koristiš (Besplatno ili neki od plaćenih), sa ograničenjima broja parcela i površine.

## 3. Šta Noro jeste, a šta nije

### Šta radi

Noro koristi besplatne snimke evropskih satelita Sentinel-1 (radar) i Sentinel-2 (optika) iz programa Copernicus. Radar je deo plaćenih paketa i probnog perioda; besplatan paket koristi samo optiku (tačka 6). Za svaku parcelu koju pratiš poredi nove snimke sa ranijim i javlja ti kad primeti promenu koja liči na seču, požar, krčenje ili oštećenje vegetacije. Uz upozorenje vidiš zonu promene na mapi i istoriju merenja.

### Šta ne može

Satelitsko praćenje ima granice koje ne zavise od nas i zbog kojih Noro **ne može da primeti svaku promenu, niti da je primeti odmah**:

- **Učestalost snimanja.** Sateliti ne snimaju istu tačku svaki dan. Novi snimak stiže na nekoliko dana, a Copernicus ga objavljuje sa zakašnjenjem koje mi ne određujemo.
- **Oblaci, magla, sneg i senke.** Optički snimci ne vide kroz oblake. Kad je oblačno, promenu možemo da vidimo tek na radarskim snimcima (ako ih tvoj paket ima) ili na prvom vedrom snimku, što može da bude nedeljama kasnije.
- **Doba godine.** Na optičkim snimcima promene tražimo samo od maja do septembra, dok je vegetacija zelena. Od oktobra do aprila upozorenja daje samo radar.
- **Rezolucija.** Jedan piksel pokriva oko 10 × 10 metara. Promene manje od nekoliko piksela, seča pojedinačnih stabala, seča ispod krošnji i promene na uskim ili malim parcelama mogu da prođu neprimećeno.
- **Potvrda.** Da bi broj lažnih uzbuna bio mali, potvrđeno upozorenje šaljemo tek kad se promena vidi na više snimaka zaredom. To znači da potvrđeno upozorenje stiže kasnije od prvog snimka na kom se promena vidi.
- **Lažne uzbune.** Promenu mogu da izazovu i košenje, žetva, oranje, poplava, sneg, sezonske promene ili tvoji sopstveni radovi. Upozorenje znači da se nešto promenilo na snimku, a ne da je neko počinio štetu.
- **Granice parcele** su onakve kako si ih ti nacrtao ili uvezao. Noro ih ne proverava u katastru.

Zato Noro **nije**:

- obezbeđenje, čuvarska služba ni zamena za policiju, šumsku inspekciju ili lugara;
- garancija da će svaka seča, krađa, požar ili šteta biti otkrivena, niti da će biti otkrivena na vreme da se spreči;
- dokaz o vlasništvu, granicama, površini ni o tome ko je i kada nešto uradio. Snimke i upozorenja možeš da pokažeš policiji, osiguravaču ili sudu, ali o njihovoj dokaznoj vrednosti odlučuju oni;
- stručna procena (šumarska, agronomska, geodetska ili pravna).

Upozorenja su **pomoć** da na vreme odeš i proveriš svoje imanje. Odluke koje doneseš na osnovu njih su tvoje.

## 4. Nalog

- Noro mogu da koriste samo **punoletna lica** (18 godina i više).
- Za nalog ti trebaju ime, email adresa i lozinka. Podaci treba da budu tačni, a email adresa treba da bude tvoja i da je redovno čitaš, jer na nju stižu upozorenja i važna obaveštenja.
- Email adresu potvrđuješ preko linka koji ti šaljemo. Pre potvrde neki delovi Noro-a nisu dostupni.
- Lozinku čuvaš ti i ne daješ je drugima. Ako posumnjaš da je neko drugi ušao u tvoj nalog, promeni lozinku i odjavi ostale uređaje (Podešavanja > Nalog > Uređaji), pa nam piši.
- Odgovoran si za ono što se radi preko tvog naloga, osim ako je do toga došlo našom krivicom.
- Nalog je lični. Ne prodaješ ga i ne prenosiš na drugoga bez našeg pristanka.
- Nalog možeš da obrišeš kad god hoćeš (Podešavanja > Nalog > Brisanje naloga). Šta se tada briše piše u Politici privatnosti. **Brisanje naloga ne otkazuje plaćenu pretplatu**; vidi tačku 7.

## 5. Parcele i dozvoljena upotreba

### Koje parcele smeš da pratiš

Smeš da dodaješ samo parcele na kojima imaš **pravo ili opravdan razlog** da pratiš promene: tvoje su, u suvlasništvu su, imaš ih u zakupu ili na korišćenju, upravljaš njima, ili ti je vlasnik ili korisnik dao pristanak. Dodavanjem parcele potvrđuješ da je to tako.

Zabranjeno je da Noro koristiš da bi pratio tuđe imanje bez takvog prava, posebno da bi uhodio, uznemiravao ili nadzirao druge ljude, njihovo kretanje ili navike.

### Šta je još zabranjeno

- da kršiš zakone Srbije ili zemlje iz koje koristiš Noro;
- da zaobilaziš ograničenja paketa, na primer otvaranjem više naloga da bi više puta dobio probni period ili besplatni paket;
- da automatski skupljaš podatke iz Noro-a (scraping), da ga preopterećuješ ili da zaobilaziš ograničenja broja zahteva;
- da pokušaš da uđeš u tuđi nalog, u delove sistema koji ti nisu namenjeni, ili da tražiš i iskorišćavaš ranjivosti, osim prijavom po pravilima iz SECURITY.md u repozitorijumu;
- da otpremaš fajlove sa zlonamernim sadržajem ili fajlove koji nisu granice parcela;
- da kopiraš, menjaš, rastavljaš (reverse engineering) ili praviš izvedena dela od Noro aplikacije, osim koliko zakon to izričito dozvoljava;
- da preprodaješ ili iznajmljuješ Noro ili pristup njemu drugima bez pisanog dogovora sa nama.

Upozorenja, snimke i izveštaje za svoje parcele smeš da koristiš za svoje potrebe, da ih pokažeš porodici, saradnicima, policiji, osiguravaču ili sudu, i da ih objaviš uz atribuciju iz tačke 9.

## 6. Paketi

- **Besplatno:** praćenje jedne parcele površine do 10 hektara, bez vremenskog ograničenja. Koristi samo optičke snimke, koje proveravamo jednom nedeljno. **Od oktobra do aprila besplatan paket ne šalje upozorenja o novim promenama**; seča iz tog perioda može da se primeti tek od maja. Izostanak upozorenja zato ne znači da se na parceli ništa nije desilo.
- **Plaćeni paketi** (trenutno Čuvar i Imanje) daju više parcela, veću ukupnu površinu i radarske snimke tokom cele godine, a nove snimke proveravamo na svaka 3 dana. Tačna ograničenja i cene vidiš u aplikaciji (Podešavanja > Paket) i na stranici za kupovinu pre nego što platiš. Važe ograničenja i cena prikazani u trenutku kupovine.
- **Probni period:** posle potvrde email adrese dobijaš paket Čuvar besplatno na 30 dana, jednom po nalogu. Za probni period ne tražimo podatke o plaćanju i on se sam završava; posle njega prelaziš na Besplatno ako ne kupiš paket.
- **Kad pređeš ograničenje paketa,** na primer kad istekne probni period ili plaćeni paket, ne brišemo ti parcele. Praćenje ostaje uključeno za onoliko parcela koliko paket dozvoljava, prednost imaju parcele koje su se već pratile, pa one ranije dodate, a ostale **pauziramo** i javljamo ti emailom koje. Kad paket ponovo dozvoli, praćenje se samo nastavlja. Za vreme pauze Noro ne prati te parcele i ne šalje upozorenja za njih.
- Pakete, ograničenja i cene možemo da menjamo. Promena ne važi za period koji si već platio; za plaćene pakete važi tačka 7.

## 7. Plaćanje

### Ko ti prodaje

Plaćene pakete na vebu prodaje **Paddle** (Paddle.com Market Limited, London, Ujedinjeno Kraljevstvo, ili drugo Paddle društvo koje se prikaže pri kupovini) kao ovlašćeni preprodavac. To znači:

- ugovor o kupovini zaključuješ sa Paddle-om, po njegovim uslovima za kupce: https://www.paddle.com/legal/buyer-terms i pravilima o povraćaju: https://www.paddle.com/legal/refund-policy;
- Paddle naplaćuje, izdaje račun, obračunava porez i obrađuje podatke o plaćanju; mi ne vidimo broj tvoje kartice;
- uslugu Noro ti i dalje pružamo mi, po ovim uslovima.

### Obnavljanje i otkaz

- Pretplata se obnavlja automatski za isti period (na primer godinu dana) dok je ne otkažeš.
- Otkazuješ je kod Paddle-a, preko linka iz mejla koji ti je Paddle poslao posle kupovine, ili nam piši i pomoći ćemo. Otkaz važi od kraja već plaćenog perioda; do tada koristiš plaćeni paket.
- **Brisanje Noro naloga ne otkazuje pretplatu kod Paddle-a.** Otkaži je pre nego što obrišeš nalog.
- Ako naplata obnove ne uspe, Paddle može da pokuša ponovo. Ako ni tada ne uspe, paket ističe i važi tačka 6 o prelasku ograničenja.

### Odustanak i povraćaj novca

- Ako si potrošač u Evropskoj uniji, EEP ili Ujedinjenom Kraljevstvu, Paddle ti daje pravo da odustaneš od kupovine u roku od 14 dana, bez navođenja razloga, osim u slučajevima koje navode Paddle-ovi uslovi (na primer ako si izričito tražio da usluga počne pre isteka roka i počeo da je koristiš).
- Ostale zahteve za povraćaj rešava Paddle po svojim pravilima. Zahtev šalješ Paddle-u preko linka iz mejla o kupovini, ili nama, pa ga prosleđujemo.
- Ništa u ovim uslovima ne ograničava prava koja ti kao potrošaču daje Zakon o zaštiti potrošača Republike Srbije ili obavezni propisi zemlje u kojoj živiš.

[ADVOKAT: proveriti kako se pravo na odustanak iz Zakona o zaštiti potrošača primenjuje na kupce iz Srbije kad je prodavac Paddle, strani preprodavac, i da li treba dodati poseban obrazac za odustanak.]

### Promena cene

O promeni cene plaćenog paketa obaveštavamo te emailom najmanje 30 dana pre obnove na koju se odnosi. Nova cena važi tek od sledeće obnove. Ako je ne prihvataš, otkaži pretplatu pre obnove.

### Druge platforme

Kad Noro bude dostupan u mobilnim prodavnicama, paket kupljen u App Store-u ili Google Play-u naplaćuju Apple ili Google, po svojim uslovima, i tamo ga otkazuješ i tražiš povraćaj. Paket važi za ceo tvoj Noro nalog, na svim uređajima. Na jednom nalogu može biti aktivna jedna plaćena pretplata.

## 8. Tvoji podaci i sadržaj

- Parcele, njihova imena i granice, i tvoji odgovori na upozorenja ("Tačno", "Lažna uzbuna", "Moja seča", a za moguću promenu "Da" ili "Ne") ostaju tvoji.
- Daješ nam pravo da ih čuvamo i obrađujemo koliko je potrebno da ti pružimo Noro: da pratimo parcele, šaljemo upozorenja, čuvamo istoriju i popravljamo otkrivanje promena. Odgovore na upozorenja koristimo i da bismo smanjili broj lažnih uzbuna; kako to radimo i na kom pravnom osnovu piše u Politici privatnosti.
- Svoje podatke možeš da preuzmeš kad god hoćeš (Podešavanja > Nalog > Tvoji podaci).
- Odgovoran si da granice i podaci koje uneseš ne krše tuđa prava.

## 9. Satelitski podaci, mapa i atribucije

- Noro koristi **Copernicus Sentinel** podatke, koji su besplatni i otvoreni po pravnom obaveštenju Evropske unije za Sentinel podatke. Sentinel-2 su optički snimci, iz kojih računamo koliko je vegetacija zelena i zdrava (indeksi NDVI i NBR). Sentinel-1 su radarski snimci, iz kojih računamo jačinu odbijenog signala (VV i VH). Merenja za granice tvoje parcele preuzimamo preko servisa Copernicus Data Space Ecosystem, poredimo ih sa ranijim godinama i iz razlike pravimo upozorenja. Rezultati u Noro-u su zato izmenjeni Copernicus podaci, a ne originalni snimci. Kad ih objavljuješ ili prosleđuješ, navedi: **"Sadrži izmenjene Copernicus Sentinel podatke [godina]"**.
- Evropska unija, Evropska svemirska agencija (ESA) i Copernicus program ne stoje iza Noro-a, ne odgovaraju za njega niti za to kako su njihovi podaci kod nas obrađeni.
- Satelitska slika na mapi je **Esri World Imagery** (izvori: Esri, Vantor, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN i zajednica GIS korisnika). Služi da na mapi nađeš i označiš svoju parcelu. Može da bude stara više godina i ne pokazuje stanje na dan upozorenja. Kad koristiš mapu sa tom slikom, obavezuješ se i na [uslove kompanije Esri](https://www.esri.com/en-us/legal/terms/full-master-agreement). Sliku ne smeš da preuzimaš, čuvaš ni koristiš van Noro-a. [ADVOKAT: potvrditi da ovako prihvaćeni Esri uslovi ispunjavaju njihov ugovor (3.1.c.5) i koji dokument treba navesti.]
- Ulična podloga mape je iz **OpenStreetMap**-a, © OpenStreetMap contributors, pod licencom Open Database License (ODbL).
- Kad Noro počne da koristi druge izvore podataka, navodimo ih u aplikaciji i u ovim uslovima.

## 10. Intelektualna svojina

Noro aplikacija, njen kod, dizajn, tekstovi, način otkrivanja promena, naziv i znak "Noro" pripadaju nama ili našim davaocima licenci, i sva prava su zadržana. Kod je javno vidljiv, ali nije otvorenog koda. Ovim uslovima dobijaš samo pravo da Noro koristiš za sebe, dok traje ugovor, na način koji uslovi dozvoljavaju. Nijedno drugo pravo ti ne prenosimo.

Ako nam pošalješ predlog ili ideju za Noro, smemo da je iskoristimo bez obaveze prema tebi.

## 11. Dostupnost i izmene usluge

- Trudimo se da Noro radi bez prekida, ali ne garantujemo neprekidan rad. Noro može da bude nedostupan zbog održavanja, kvara, napada ili zbog toga što ne radi neka usluga od koje zavisi, na primer Copernicus Data Space Ecosystem, hosting ili slanje emaila. Kad Copernicus ne objavljuje snimke, Noro nema šta da obradi.
- Noro razvijamo i menjamo: dodajemo, menjamo i uklanjamo funkcije, i popravljamo način otkrivanja promena. Zbog toga se i upozorenja za iste podatke mogu vremenom razlikovati.
- Ako uklonimo ili bitno smanjimo deo plaćenog paketa dok traje period koji si platio, obavestićemo te unapred i omogućiti da otkažeš pretplatu, uz povraćaj srazmernog dela cene za neiskorišćeni period.

## 12. Odgovornost

### Šta ne garantujemo

Noro pružamo onakav kakav jeste, sa ograničenjima opisanim u tački 3. Ne garantujemo da će otkriti svaku promenu, da će upozorenje stići do određenog trenutka, da je svako upozorenje stvarna šteta, niti da Noro odgovara baš tvojoj nameni.

### Za šta ne odgovaramo

U meri u kojoj zakon to dozvoljava, ne odgovaramo za:

- štetu na tvom imanju (seču, krađu, požar, bolest šume, poplavu i slično), jer je ne prouzrokujemo mi;
- to što Noro neku promenu nije otkrio, otkrio je kasnije, ili je javio promenu koje nije bilo;
- odluke i troškove koje si imao na osnovu upozorenja ili zbog izostanka upozorenja, na primer odlazak na imanje, prijavu policiji ili angažovanje stručnjaka;
- prekide, greške i kašnjenja u uslugama koje ne kontrolišemo (Copernicus, Paddle, mrežni i email provajderi, prodavnice aplikacija);
- izmaklu dobit i posrednu štetu.

Ukupna odgovornost prema tebi po osnovu ovog ugovora ograničena je na iznos koji si nam platio za Noro u poslednjih 12 meseci pre događaja koji je prouzrokovao štetu, a ako nisi ništa platio, na [IZNOS] dinara.

### Šta važi uvek

Ova ograničenja **ne važe** za:

- štetu koju prouzrokujemo namerno ili krajnjom nepažnjom, jer se odgovornost za nju ne može unapred isključiti ni ograničiti (Zakon o obligacionim odnosima, član 265);
- štetu po život, telo ili zdravlje;
- prava koja ti kao potrošaču pripadaju po Zakonu o zaštiti potrošača ili po obaveznim propisima zemlje u kojoj živiš, a koja se ugovorom ne mogu isključiti.

[ADVOKAT: proveriti da li gornja granica i lista izuzetaka mogu da se smatraju nepravičnim ugovornim odredbama prema potrošačima po Zakonu o zaštiti potrošača i da li je iznos za besplatne korisnike prihvatljiv.]

### Tvoja odgovornost

Ako kršenjem ovih uslova prouzrokuješ štetu nama ili drugima, na primer praćenjem tuđeg imanja bez prava, za nju odgovaraš po opštim pravilima o naknadi štete.

## 13. Suspenzija i prestanak

### Ako prekidaš ti

Možeš da prestaneš da koristiš Noro kad god hoćeš i da obrišeš nalog. Plaćenu pretplatu otkazuješ posebno, kako piše u tački 7.

### Ako prekidamo mi

Nalog možemo da **suspendujemo** (privremeno onemogućimo prijavu i korišćenje naloga) ili da ga **ugasimo** ako:

- ozbiljno ili ponovljeno kršiš ove uslove, naročito tačku 5;
- je to potrebno da bismo zaštitili druge korisnike, sistem ili treća lica, na primer kod sumnje da je nalog provaljen;
- to od nas zahteva zakon, sud ili nadležni organ.

Kad je moguće i kad to ne ugrožava bezbednost ili istragu, unapred ti javljamo razlog i dajemo rok da uočeni problem otkloniš. Ako misliš da smo pogrešili, piši nam i ponovo ćemo razmotriti odluku.

Možemo i potpuno da obustavimo rad Noro-a. Tada te obaveštavamo najmanje 30 dana unapred, dajemo ti vreme da preuzmeš svoje podatke, otkazujemo obnove i vraćamo srazmerni deo cene za neiskorišćeni plaćeni period.

### Šta se tada dešava

- Kad nalog ugasimo bez tvoje krivice, vraćamo srazmerni deo cene za neiskorišćeni plaćeni period.
- Kad ga ugasimo zbog tvog ozbiljnog kršenja uslova, ne vraćamo plaćeni iznos, osim ako zakon kaže drugačije.
- Podatke posle prestanka brišemo kako piše u Politici privatnosti.
- Odredbe koje po svojoj prirodi treba da važe i posle prestanka (tačke 9, 10, 12, 16 i 17) nastavljaju da važe.

## 14. Obaveštenja

Obaveštenja ti šaljemo na email adresu naloga i prikazujemo ih u aplikaciji. Smatra se da je obaveštenje stiglo kad ga pošaljemo na tu adresu, zato je drži tačnom. Nama pišeš na [EMAIL ZA PODRŠKU].

## 15. Izmene uslova

Uslove možemo da menjamo kad se promeni Noro, način plaćanja ili propisi. O bitnim izmenama obaveštavamo te emailom i u aplikaciji najmanje 30 dana pre nego što počnu da važe, osim kad izmenu traži zakon ili je potrebna zbog bezbednosti, pa mora ranije. Ako se ne slažeš, možeš da prestaneš da koristiš Noro i otkažeš pretplatu pre nego što izmene počnu da važe; za već plaćeni period važe stari uslovi dok taj period ne istekne. Ako nastaviš da koristiš Noro posle tog datuma, važe novi uslovi. Izmene ne važe unazad.

Prethodne verzije uslova čuvamo i dajemo na zahtev.

## 16. Merodavno pravo i sporovi

- Na ovaj ugovor primenjuje se pravo Republike Srbije.
- Prvo nam piši; većinu nesporazuma možemo da rešimo dogovorom. Na reklamaciju odgovaramo najkasnije u roku od 8 dana od prijema, kako traži Zakon o zaštiti potrošača. [ADVOKAT: proveriti rok i način prijema reklamacija po važećem zakonu.]
- Ako si potrošač u Srbiji, spor možeš da pokušaš da rešiš i vansudski, pred telom za vansudsko rešavanje potrošačkih sporova sa liste ministarstva nadležnog za zaštitu potrošača. [ADVOKAT: navesti da li pristajemo na vansudsko rešavanje i koje telo; obaveza obaveštavanja po Zakonu o zaštiti potrošača.]
- Za sporove je nadležan stvarno nadležni sud u [GRAD]. Ako si potrošač, ti možeš da pokreneš postupak i pred sudom prema svom prebivalištu, a mi tebe možemo da tužimo samo pred sudom koji je nadležan po zakonu.
- Ako si potrošač i živiš u Evropskoj uniji ili drugoj zemlji, izbor srpskog prava ne oduzima ti zaštitu koju ti daju obavezni propisi tvoje zemlje, niti pravo da se obratiš sudu ili organu za zaštitu potrošača u svojoj zemlji kad ti ga ti propisi daju.
- Za kupovinu preko Paddle-a, odnos između tebe i Paddle-a uređuju Paddle-ovi uslovi i pravo koje oni određuju.

## 17. Ostale odredbe

- Ako se neka odredba ovih uslova pokaže nevažećom, ostale važe, a nevažeća se tumači tako da što bliže ostvari svoju svrhu u granicama zakona.
- Ako neko pravo iz ovih uslova ne iskoristimo odmah, to ne znači da smo ga se odrekli.
- Ugovor možemo da prenesemo na pravnog sledbenika ili kupca Noro-a, uz obaveštenje tebi; tvoja prava po ovim uslovima time se ne smanjuju.
- Ovi uslovi, Politika privatnosti i uslovi prodavca za kupovinu čine ceo dogovor o korišćenju Noro-a.
- Uslovi su pisani na srpskom jeziku. Ako postoji prevod, u slučaju razlike važi srpski tekst, osim ako obavezni propisi tvoje zemlje kažu drugačije.

## 18. Kontakt

[NAZIV], [ADRESA SEDIŠTA]
Podrška: [EMAIL ZA PODRŠKU]
Privatnost: [EMAIL ZA PRIVATNOST]
