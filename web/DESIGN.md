# Dizajn jezik aplikacije Noro

Interfejs za praćenje parcela koristi kompaktne redove, neutralne površine i jedan zeleni akcenat. Glavno dugme je u boji teksta (`--noro-primary`), skoro crno u svetloj i belo u tamnoj temi. Zelena (`--noro-action`) označava izbor, fokus, link i granicu parcele, pa se na ekranu pojavljuje retko i uvek nešto znači. Naslov grupe određuje hijerarhiju. Primarna akcija završava tekući zadatak. Naziv parcele i tekst promene ostaju čitljivi i kada korisnik uveća tekst.

## Okvir aplikacije

Znak aplikacije Noro čine dva povezana prstena na dijagonali, po jedan za svako „o” u nazivu. Uz naziv se koristi `.noro-mark` iz `public/noro.svg`, u boji `--noro-action` i veličini `--noro-mark-size`. Uz vidljiv naziv znak je dekorativan. Za karticu pregledača koristi se deblji beli znak na zelenoj podlozi iz `public/favicon.svg`. Rezervni ICO sadrži veličine od 16 do 256 px. Za početni ekran telefona znak ima dodatnu marginu da ga sistemska maska ne odseče. PNG za Apple ima 180 px, a manifest navodi 192 i 512 px.

Zaglavlje i pretraga parcela ostaju vidljivi dok se sadržaj pomera. Pri kretanju tastaturom fokusirani red mora ceo stati ispod pretrage. Na računaru se meni uz red otkriva pokazivačem ili fokusom, a na dodir je uvek vidljiv. Ponovni pritisak na ⌘K ili Ctrl K zatvara paletu i vraća fokus. Držanje tastera ne ponavlja radnju.

Ruta `/` otvara `/parcels`. Okvir u `core/shell` ostaje prikazan dok Angular Router menja sadržaj između parcela i upozorenja. Na većem ekranu dugme u zaglavlju ili prečica ⌘\ (Ctrl \) skriva i prikazuje navigaciju. Do širine 52 rem ista prečica otvara navigaciju u nativnom dijalogu.

Zaglavlje ima jedan red, kao kod Linear-a i Notion-a. Stranica u njega ubacuje svoje kontrole kroz `ng-template noroPageToolbar` (`core/shell/page-toolbar.ts`), pa nema drugi red sa alatima. Desno su komande. Ono što se retko menja ne stoji u zaglavlju: tema i dizajn sistem su u meniju profila u dnu navigacije i u paleti komandi. Vrh navigacije čine znak, oznaka paketa (vodi na Paket, a opis kaže koliko se parcela prati) i dugme „Dodaj parcelu” sa crtanjem i uvozom. U dnu je red profila: inicijali, ime i email, a ceo red otvara meni. Rok paketa stoji iznad profila samo kad paket ističe; obnavljanje se vidi na ekranu Paket.

Pravilo protiv šuma: podatak se prikazuje jednom, na mestu gde se koristi. Naziv parcele je u zaglavlju, pa ga panel detalja ne ponavlja; na uskom ekranu ga nosi naslov dijaloga. Broj uz stavku navigacije stoji samo kad nešto čeka korisnika (upozorenja), ne kao ukupan broj. Panel detalja počinje onim što traži odgovor: upozorenje sa pitanjem je u okviru (`.noro-tray`) na vrhu, ispod su svojstva (`noro-parcel-properties`), pa pregled parcele. Pregled prelazi iznad svojstava kad nema upozorenja, a nije završen, ili kad pita za raniju promenu. Svojstvo je jedan red, a retka radnja je tiho dugme u redu svojstva koje menja: „Pauziraj” uz Praćenje, „Uredi” uz Granicu. Vremenska traka nema opisni tekst ni strelice; strelice se pojavljuju na niskom ekranu ili kada nema prostora za sve oznake ispod klizača. Upozorenja su spisak u okviru (`.noro-page`, `.noro-title`, `.noro-tray`), kao u administraciji: u sredini ekrana, sa naslovom iznad i biračem parcele desno od njega. Potvrđena promena bez odgovora ima oznaku „Čeka odgovor”; ostala stanja nosi samo ikonica. Ceo red je link: gore je promena, ispod parcela i mesto, a površina i datum su u svojim kolonama. Raspored redova zavisi od širine liste, uključujući prostor koji zauzima otvorena navigacija. Izabrana tema se čuva u `localStorage` pod ključem `noro-theme`. Skript u `index.html` je primenjuje pre prvog crtanja, da stranica ne trepne.

Na `/parcels?id=forest` parametar `id` bira parcelu. Pretraga privremeno sužava prikaz, a promena parcele poništava pretragu. Spisak i paleta koriste istu pretragu po rečima. Link iz detalja vodi na `/alerts?parcel=forest`. Bez parametra prikazana su sva upozorenja. Paleta komandi nudi stranice i pojedinačne parcele. Dugme „Komande” prikazuje prečicu za platformu (⌘K na Apple uređajima, Ctrl K na ostalim), a na dodirnim ekranima je skriva. Površine se prikazuju kroz `HectaresPipe` iz `ui/hectares.ts`: decimalni zarez, nedeljiv razmak pred „ha” i četiri decimale ispod 0,1 ha. Pretraga parcela ima ikonu, a Escape je prazni pre nego što zatvori dijalog.

### Kontinuitet između ekrana

U listi upozorenja strelice gore i dole pomeraju fokus, Home i End biraju prvi i poslednji red. Strelica desno otvara brzi pregled koji prati kretanje po listi. Strelica levo ili Escape zatvara pregled. Enter na linku otvara mapu. Po povratku su red i pregled vidljivi ispod zaglavlja. Ako je granica menjana posle upozorenja, pregled objašnjava promenu granice i izostavlja skicu i procenat.

Bočna navigacija i komande „Parcele” i „Upozorenja” vraćaju poslednji prikaz svakog odeljka. Adresa čuva izbor parcele i datum mape, odnosno filter upozorenja. Okvir aplikacije pamti pretragu i otvorene bočne panele do izlaska iz radnog prostora ili ponovnog učitavanja. Direktan link ima prednost.

U spisku parcela strelica nadole iz pretrage fokusira prvi rezultat. Strelice pomeraju fokus bez promene mape, a strelica nagore sa prvog reda vraća fokus u pretragu. Home i End vode na krajeve spiska. Enter otvara parcelu. Desni klik, Shift + F10 na linku i dugme sa tri tačke otvaraju isti Angular Aria meni. Detalji zadržavaju izabrani datum. Radnja za upozorenja otvara spisak filtriran po toj parceli.

Na širokom ekranu svaki panel ima svoj `noro-panel-resizer`. Pomeranje razdelnika, dugmad − i + i strelice levo/desno menjaju širinu. Home i End biraju najmanju i najveću širinu, Enter i dvoklik vraćaju početnu. Širine se pamte u lokalnom skladištu pregledača. Privremeno sužavanje prozora ograničava panele tako da mapi ostane bar 26 rem, bez prepisivanja izbora. Ispod 62 rem širine radnog prostora koriste se dijalozi.

Navigacija pokazuje šta čeka korisnika, a spisak šta korisnik ima. Odeljak „Čeka tvoj odgovor” ima do tri najnovija potvrđena upozorenja bez odgovora; ukupan broj je uz „Upozorenja”. Kartica nosi ime parcele, dan i naslov promene, otvara mapu na tom danu i detalje sa pitanjem „Da li je upozorenje tačno?”. Posle odgovora nestaje. Kad ništa ne čeka, nema ni odeljka, a ne prikazuje se ni na ekranu Upozorenja, gde bi se ponavljao. Moguća promena ne traži odgovor, pa nije među karticama. Na uskom ekranu red ispod mape nosi naslov upozorenja i otvara detalje.

Parcela se kači iz menija reda u spisku i važi na svim uređajima naloga. Zakačene parcele su grupa „Zakačene” na vrhu istog spiska, redom kačenja, a ispod njih su „Ostale”. Svaka parcela je u spisku jednom. Naslovi grupa postoje samo kad je nešto zakačeno. Red posle premeštanja zadržava fokus.

U upozorenjima klik na red otvara mapu na dan promene. Strelica na kraju reda je zasebno dugme za brzi pregled. Samo jedan pregled je otvoren. Escape u redu zatvara pregled. Povratak na isti spisak čuva pregled i vraća fokus na poslednje otvoreno upozorenje čak i posle promene parcele na mapi. Promena filtera briše taj izbor.

Kada korisnik otvori mapu iz upozorenja, strelica u zaglavlju vodi nazad na isti spisak i vraća fokus na otvoreni red. Promena datuma zadržava tu vezu. Izbor druge parcele ili promena filtera je uklanja. Na uskom ekranu dugmad za spisak i detalje prikazuju samo ikone i zadržavaju pristupačne nazive.

### Hijerarhija u radnom prostoru

U zaglavlju strelica razdvaja spisak parcela i naziv izabrane parcele kada ima prostora. Prečica za komande je deo dugmeta. U spiskovima naziv zadržava osnovnu boju teksta. Za mesto, površinu i datum služi `--noro-metadata`, a za tanke linije između redova `--noro-hairline`. Fokus ostaje zaseban i koristi `--noro-focus`.

Upozorenje je link u jednom redu. Uzvičnik u boji upozorenja označava da se čeka odgovor. Posle čuvanja odgovora zamenjuje ga neutralna kvačica u krugu. Na uskim ekranima mesto i površina prelaze u drugi red. U detaljima parcele ista ikona označava vezu do filtriranog spiska.

Moguća promena (odluka 0017) je tiha oznaka, a ne uzbuna. Ima naslov „Moguća promena”, neutralni sat i dodatak „čeka potvrdu sledećim snimkom”. Ne ulazi u broj u navigaciji i nema šrafuru na mapi. U spisku parcela je označava sat umesto uzvičnika, a u detaljima parcele obaveštenje sa istim satom. Kandidat koji sledeći snimak nije potvrdio ima prigušen red sa isprekidanim krugom i oznakom „nije potvrđeno”. Vidi se samo u istoriji parcele (`/alerts?parcel=…`), a ne u glavnoj listi ni na mapi. U brzom pregledu kandidata pitanje glasi „Da li se na parceli nešto promenilo?” (Da, Ne, Moja seča), a zona na skici je isprekidana kontura bez ispune. „Moguća promena” se ne koristi za slabu pouzdanost potvrđenog upozorenja; tada naslov dobija „proveri na terenu”.

Paleta komandi prikazuje tip zemljišta i mesto uz naziv parcele. Pretraga traži sve unete reči u nazivu i dopunskim podacima, bez obzira na redosled i dijakritike. Enter bira aktivan rezultat. Otvoren dijalog blokira prečicu za navigaciju u pozadini. Klik izvan palete ili mobilnog panela zatvara ga, kao i Escape.

Kontrole koriste [Lucide za Angular](https://lucide.dev/guide/angular) iz paketa `@lucide/angular`. Obaveštenja koriste `@defer (on immediate)` samo oko ikona. Tekst i dugme za zatvaranje dostupni su odmah, a rezervisan prostor sprečava pomeranje sadržaja. Za zajednički skup u `ui/icon.ts` uvozi se svaka potrebna ikona po imenu i dodeljuje joj se uloga tipa `IconName`. Šabloni koriste `<noro-icon name="search" />`. Komponenta vezuje izabranu ikonu preko `<svg [lucideIcon]="icons[name()]">` i `LucideDynamicIcon`. Boja prati `currentColor`, a potez se skalira sa ikonom. Popunjena zvezdica označava sačuvan izbor. Znak aplikacije, ilustracije i geometrija parcela ostaju zasebni. Ikone su dekorativne, a pristupačan naziv nosi kontrola. Paleta se otvara bez prelaza, a mobilni paneli koriste `--noro-motion-panel`. Uz smanjeno kretanje prikazuju se odmah.

### Izvor podataka i granice paketa

Uz svaki prikaz satelitskih rezultata stoji `noro-satellite-source`: „Sadrži izmenjene Copernicus Sentinel podatke {godina}” i link „O podacima” na `/terms#tacka-9`. To je obaveza iz licence. Godina je godina snimka, a za više snimaka raspon. Navod je ispod spiska upozorenja, u traci ispod mape (na uskom ekranu i u detaljima parcele) i među izvorima u dnu navigacije. Ne koriste se znakovi programa Copernicus, EU ni ESA, da ne izgleda kao da stoje iza Noro-a.

Kad paket nema radar, `noro-season-notice` kaže da od oktobra do aprila nema upozorenja o novim promenama. Stoji na ekranu Paket, ispod spiska upozorenja (i praznog) i u detaljima parcele koja se prati. Izostanak upozorenja nikad ne sme da izgleda kao da je parcela mirna, pa tekst postaje uslovan kad podaci o paketu nisu učitani.

### Administracija

Administracija ima isti okvir kao aplikacija: znak, navigacija i `noro-profile-menu` levo. Svaki odeljak počinje naslovom (`--noro-page-title`) iznad sadržaja, a detalji zapisa putanjom nazad do spiska. Izbor filtera važi odmah, a pretraga posle kratke pauze u kucanju ili na Enter, jer API svako čitanje upisuje u dnevnik. „Poništi” postoji samo kad pretraga ili izvor sužavaju spisak. Prethodni redovi ostaju dok novi ne stignu, a nestaju pri grešci ili kad korisnik izgubi dozvolu.

Pregled je tabla od panela (`.panel`: naslov i sažetak u zaglavlju, sadržaj ispod). Zbirovi na vrhu su ujedno izbor podatka na grafikonu. Grafikon ima broj iznad svakog stupca, pa mu ne treba osa, i menja se bez prelaza da ni na tren ne pokaže netačan odnos. Tekuća nedelja je svetlija jer još traje. Boja upozorenja stoji samo uz broj koji traži reakciju. Kad je nadzor isključen na serveru, to piše u panelu, a parcele koje čekaju se ne prikazuju kao kvar. Podatak koji API ne daje ne izvodi se na klijentu.

Spisak je tabela u okviru, u sredini ekrana, široka najviše `--noro-list-width`; ne ide od ivice do ivice. Iznad nje su naslov sa jednom rečenicom, kartice za najvažniji filter, pa red sa pretragom levo i redosledom desno. Nazivi kolona stoje na tamnijoj podlozi okvira (`.noro-tray`), a redovi na izdignutoj ploči (`.inner`). Kolone su najviše tri, sa glavnim podatkom i sitnijim ispod njega; ostalo je u detaljima. `noro-badge` stoji uz ime samo kad nešto odstupa: suspendovan nalog, nepotvrđen email, administrator ili pretplata koja nije aktivna. Istorija pretplata jednog naloga uvek prikazuje stanje. Strelica se vidi kad je red pod mišem ili u fokusu. U panelu isti spisak nema svoj okvir. Čitač ekrana dobija naziv kolone uz vrednost. Bez podatka o poslednjoj aktivnosti piše „Nema podataka”, jer se stare sesije brišu.

Detalji imaju glavni sadržaj levo i svojstva zapisa u uskoj koloni desno. ID se kopira klikom (`noro-copy-id`). Dnevnik je podeljen po danima, svaki u svom okviru. Uzastopni pregledi istog administratora su jedan red koji se otvara, sa brojem uz ponovljena čitanja istog zapisa, a izmena pristupa je uvek zaseban red i navodi samo ono što se promenilo.

### Ekrani bez prijave

Prijava, registracija, zaboravljena i nova lozinka i potvrda emaila dele `noro-account-frame`. Znak, izbor teme i primeri upozorenja ostaju na mestu dok se menja samo obrazac. Obrazac je širok `--noro-account-width` i poravnat ulevo. Polazi od iste visine umesto iz sredine, pa se naslov ne pomera kad se ekran promeni ili stigne greška. Uz miš su kontrole visoke 2,25 rem. Ispod 58 rem primeri su ispod obrasca, i to samo na prijavi i registraciji.

Greška zamenjuje uputstvo uz lozinku. Kad link iz emaila ne važi, glavno dugme je sledeći korak (novi link, prijava ili ponovni pokušaj). Adresa uneta na prijavi prelazi na zaboravljenu lozinku. Posle slanja ekran ostaje, prikazuje tu adresu i kaže „ako postoji nalog”, jer API ne otkriva da li postoji.

### Pravne stranice

`/privacy` i `/terms` su javne i nemaju navigaciju aplikacije. Tekst je širok najviše `--noro-document-width`, a široke tabele se pomeraju vodoravno u svom okviru. Iznad teksta stoji upozorenje da je nacrt dok ga advokat ne pregleda. Šabloni `privacy.html` i `terms.html` nastaju iz `docs/pravno` komandom `npm run legal` i ne menjaju se ručno.

## Mapa parcela

Mapa zauzima slobodan prostor između zaglavlja aplikacije i vremenske trake. Glavna navigacija je prvobitno sklopljena. Dugmad „Parcele” i „Detalji” nezavisno otvaraju bočne panele. Kada je raspoloživa širina manja od 62 rem, isti sadržaj otvara se u nativnom dijalogu pri dnu ekrana. Escape zatvara dijalog. Pretraga bez rezultata zadržava poslednji izbor i mapu.

Komanda „Slojevi” otvara nativni `details` sa uzorcima granice i promene. Escape sklapa kontrole i vraća fokus na naslov. Na niskoj mapi komande za zum i kadriranje staju u jedan vodoravan red.

Izabrana parcela ima dvostruku konturu. U pregledu svih parcela veću tačku prati istaknut naziv. Nazivi koji bi se preklopili se izostavljaju, a izbor ima prednost. Klik na naziv bira parcelu i vraća fokus na mapu. Spisak ostaje dostupan tastaturom.

Vremenska traka koristi datume upozorenja svih parcela. „Do” uključuje izabrani dan. Tačka uz datum označava upozorenje na izabranoj parceli. Datum, klizač i „Najnovije” su u jednom redu. Kada nema prostora za oznake, klizaču se pridružuju strelice, a na uskom ekranu „Najnovije” izostaje jer kraj klizača radi isto. Izbor druge parcele zadržava datum, a promena datuma zadržava kadar. Parametar `day` je u obliku `YYYY-MM-DD`, a pomeranje klizača ne dodaje unose u istoriju.

Šrafura na svakoj parceli prikazuje zonu njenog poslednjeg upozorenja do izabranog dana. Uz površinu u hektarima stoji udeo u površini izabrane parcele. Lupa kadrira zonu, oko uključuje ili skriva sve promene bez pomeranja mape. „Centriraj parcelu” vraća celu granicu u kadar. Upozorenje za prethodnu granicu ostaje u istoriji bez šrafure i procenta. Uređivanje je dostupno samo za granice sa jednim spoljnim prstenom bez rupa.

`noro-parcel-map` u `ui/parcel-map` učitava MapLibre GL JS na zahtev. Prima `parcels` i `selected`, a događaj `picked` vraća identifikator parcele. Mreža lokalne skice prati razmeru i položaj mape. Bez WebGL-a ostaje statična skica. Mapa počinje od satelitske slike, a bez nje od OpenStreetMap podloge, i šalje zahteve za prikazano područje njihovim serverima; korisnik može da isključi podlogu. Bez izabrane parcele kadrira celu Srbiju. Izvor je naveden uz mapu. Kad podloga ne radi, koristi se sledeća, a na kraju lokalna skica. Vremenska traka ne menja uličnu podlogu.

## Nova parcela

`/parcels/new` ima tri koraka nad istom mapom: mesto, crtanje, ime i vrsta. Tok i tekstovi su u `docs/prvih-5-minuta.md`. Novi nalog počinje ovde, a ne od praznog spiska. Naselja, koordinate i „Moja lokacija” samo pomeraju mapu. Crtanje se nudi tek kad se na mapi razlikuju putevi i međe.

Prva tačka zatvara ispravnu granicu. Ostale tačke se prevlače, ili se biraju za pomeranje i uklanjanje. Kad se linije seku, označena je tačka koju treba pomeriti. Na ekranu na dodir tačka se dodaje dugmetom, na mestu nišana u sredini mape. Nacrt se čuva u pregledaču, vezan za nalog, dok parcela ne bude sačuvana ili se korisnik ne odjavi. Link za potvrdu emaila vraća na započeti nacrt.

Satelitska podloga ima dva izvora, a u „Slojevi” je jedan prekidač „Satelitska slika”. Oštra slika stiže iz API-ja (`SHARP_IMAGERY`), a besplatna iz `environments/` (`imagery`). Redosled je oštra, besplatna, ulična, skica; pravilo je u `chooseBase` (`ui/parcel-map/imagery.ts`). Kad API kaže da crtanje preko oštre slike nije dozvoljeno, mapa dok traje nacrt koristi sledeću podlogu. Navod izvora satelitske slike je obavezan i dugačak, pa stoji ceo u traci ispod mape (`.source`), uz napomenu „Slika za orijentaciju, može da bude stara više godina”. U istu traku ekran parcela dodaje `noro-satellite-source` kao sadržaj mape. Datum snimanja se ne prikazuje. Kad besplatna slika pokriva samo deo zemlje (`imagery.bounds`), van njega se vidi ulična mapa i stoje oba navoda. Mapa sa slikom se ne izvozi i ne štampa iz aplikacije.

Mapa se pomera samo u oblasti koju Noro pokriva. Oblast i nazive zemalja daje API (`GET /map/area`, `MAP_AREA`), pa veb nema svoje brojeve ni spisak (`../docs/odluke/0019-oblast-kao-podatak.md`). Ista oblast važi za koordinate i „Moja lokacija”, a mapa ima i malo prostora uz ivicu. Za ranije sačuvanu parcelu van oblasti područje se širi. Dok oblast nije poznata, ništa se ne ograničava.

Mapa zauzima ceo ekran, a korake vodi jedan panel gore levo (`.noro-map-screen`, `.noro-map-panel`). Do 52 rem panel je ispod mape. Mapa iz `--noro-map-inset` zna koliko joj panel zaklanja, pa granicu kadrira u slobodnom delu. Linija nacrta ima obrub da se vidi na svakoj podlozi. Ulična mapa je svetla u obe teme, pa granice, promene i nacrt na njoj koriste boje svetle teme. Na satelitskoj slici, koja je tamna u obe teme, granice koriste `--noro-imagery-*`, a promene boje tamne teme. Tačka koju treba pomeriti je crvena i veća od ostalih. Nišan se vidi na dodir i pri radu tastaturom.

## Prvi pregled

Detalji parcele kažu šta je do sada pregledano. „Nema zabeleženih upozorenja” piše tek kad je važeća granica upoređena sa prethodnim godinama. Ranija promena je pitanje vlasniku i ne ulazi u upozorenja. Na uskom ekranu ispod mape stoji red koji otvara detalje dok pregled nije gotov ili pitanje čeka odgovor.

Posle promene koju je video optički snimak, `noro-optical-pause` u detaljima parcele i u brzom pregledu upozorenja kaže do kada optika nema sa čim da poredi parcelu i da li radar tada pokriva parcelu. Napomena je tiha (`--noro-caption`), nestaje kad rok prođe i ne stoji uz pauziranu parcelu.

## Uvoz parcela

Kada je spisak uspešno učitan i prazan, prvi ekran nudi crtanje na mapi, a ispod njega izbor datoteke. Izbor vodi na pregled preko prolaznog `NavigationExtras.info`. Datoteka se ne čuva u URL-u ni istoriji. Čuvanje počinje samo na potvrdu korisnika. Dok nema parcela, podsetnik za potvrdu emaila stoji uz prvi uvoz. Posle čuvanja prelazi u navigaciju.

Strelica u zaglavlju vraća na poslednju parcelu i datum. Granice iz datoteke odmah stoje na mapi. Jedna ispravna granica vodi pravo na ime i vrstu zemljišta, a njen oblik se čuva nepromenjen, sa odvojenim delovima i unutrašnjim prstenovima. Za više granica panel je spisak: broj u redu je isti kao broj na mapi i kadrira granicu, a klik na granicu vodi do njenog reda. Neizabrana granica je isprekidana. Prikaz na mapi ne menja izbor za čuvanje.

Unapred je izabrano samo ono što staje u paket. Kad ne staje sve, panel kaže koliko staje i šta može da se uradi: nalog bez potvrđenog emaila dobija „Email je potvrđen” (`noro-email-unlock`), a ostali link ka paketima. Granica koja ne može da se prati ostaje u spisku sa razlogom. Granica koja se već prati ima napomenu i nije unapred izabrana, ali može da se izabere. Čuvanje ide jednu po jednu. Sačuvane se zaključavaju, a „Pokušaj ponovo” šalje samo ostale. Posle više sačuvanih parcela stoji jedna poruka o pregledu za sve, bez procenta i redosleda, jer ih API ne zna.

## Uređivanje probne granice

Dugme „Uredi” u redu „Granica” u detaljima otvara nacrt izabrane parcele. Linija nacrta je u boji teksta, da se razlikuje od zelene granice; ona prati nacrt, a original ostaje vidljiv do potvrde. Klik na mapu dodaje tačku na kraj niza. Dugme na temenu bira tačku za pomeranje ili uklanjanje. Kada mapa ima fokus, strelice pomeraju prikaz, a Enter postavlja tačku na krstić u centru. „Crtaj iznova” prazni nacrt. „Poništi korak” vraća prethodni niz tačaka.

Potvrda zahteva najmanje tri tačke i jednostavan poligon površine bar jednog kvadratnog metra. Prikaz hektara je približan i koristi lokalnu ravansku projekciju. Otkazivanje, promena parcele ili izlazak iz prikaza odbacuju nepotvrđen nacrt. Potvrđene probne izmene postoje u memoriji do ponovnog učitavanja. Ranija upozorenja ostaju u istoriji, a njihove zone se ne prikazuju preko nove geometrije.

## Katalog

Pregled na `/design` povezuje kontrole u primer praćenja parcele. Stranica `/design/tokens` sadrži pretragu tokena. Svaki primer komponente ima adresu `/design/components/<id>`. Na manjim ekranima dugme „Katalog” otvara navigaciju u nativnom dijalogu. Paleta komandi pretražuje sve stranice.

Spisak u `src/app/gallery/catalog.ts` određuje nazive, putanje, opise, grupe i stavke palete. Angular Router učitava pregled, galeriju tokena i primere na zahtev. Tema i stanje omiljene parcele ostaju zajednički za vreme posete. Lokalni primeri se pri povratku na stranicu pokreću iz početnog stanja.

Kratki šabloni pripadaju dekoratoru `@Component` u istom fajlu kao klasa. Duži šabloni sa više celina koriste zaseban HTML fajl. Stilovi komponente ostaju enkapsulirani. Za zajednički izgled koriste se semantički tokeni, javne klase kontrola i ulazne vrednosti. Ne koristiti `::ng-deep`, zastarele dubinske selektore ni isključivanje enkapsulacije radi menjanja unutrašnjih stilova druge komponente.

## Gustina i ivice

Visina kontrole je 1,75 rem uz miš i 2,75 rem na dodir. Tekst u poljima koristi `--noro-input-text`, koji na dodir ima 16 px da iPhone ne zumira stranicu pri fokusu. Tekst u spiskovima koristi `--noro-label` (debljina 450), a dugmad `--noro-control` (500). Dugmad i birači imaju tihu ivicu `--noro-button-border`, jer ih označava tekst. Polja za unos zadržavaju `--noro-outline`, sa kontrastom od bar 3:1. Dijalozi, meniji i liste imaju tanku ivicu i zajedničku senku `--noro-popup-shadow`. Hvataljka za širinu panela se uz miš pokazuje tek pri prelasku ili fokusu.

U spisku parcela naziv je u prvom redu, a tip, mesto i površina u drugom. Uz miš meni reda zauzima mesto površine i oznake dok je red pod pokazivačem ili u fokusu. Spisak upozorenja je širok najviše `--noro-list-width`.

## Kretanje

Učestalost određuje da li se nešto pomera. Paleta komandi, kretanje kroz liste i sve što pokreće tastatura prikazuje se odmah. Meni, birač i oblačić otvoreni mišem rastu od svog okidača za `--noro-motion-popup` (140 ms), a zatvaraju se bez prelaza. Zajednički ulazak je u `styles/_popup.scss`. Dijalog se blago pojavi, a bočni i donji paneli ulaze sa svoje ivice za `--noro-motion-panel` (220 ms). Podloga u `.noro-segments` klizi do nove opcije gde pregledač podržava CSS sidra.

Koriste se prelazi sa `@starting-style`, a ne ključni kadrovi, da mogu da se prekinu. Pomeranje je uvek unutar `prefers-reduced-motion: no-preference`. Potvrda (`noro-toast`) ulazi i izlazi istim putem, izlazak je brži, a ne nestaje dok je kartica pregledača u pozadini. Prvi opis dugmeta se pojavi blago, a sledeći u nizu odmah. Kvačice i strelice birača su Lucide ikone.

## Ugovor tokena

| Sloj | Izvor | Kada ga koristiti |
| --- | --- | --- |
| Referentne vrednosti | `src/styles/tokens/_reference.scss` | Paleta, ritam razmaka, radijusi, tipografija i trajanje. Broj u nazivu razmaka označava broj jedinica od 0,25 rem. Font je Inter Variable sa optičkom veličinom (`@fontsource-variable/inter`, lokalno, bez spoljnih zahteva); browser preuzima samo skupove znakova koje stranica koristi. Varijante `cv05` i `cv08` razlikuju l, I i 1. |
| Semantičke uloge | `src/styles/tokens/_semantic.scss` | Površina, tekst, granica kontrole, akcija, greška i fokus. Ista uloga prati sistemsku temu. |
| Ugovor kontrola | `--noro-control-*`, lokalni `--noro-button-*` | Deljena visina, unutrašnji razmak i radijus. Varijanta dugmeta menja mapiranje interaktivnih boja. |

Za novu komponentu prvo izaberi postojeću ulogu. Ako značenje može nezavisno da se promeni u drugoj temi, uvedi semantički token i proveri obe teme. Sirove boje pripadaju referentnoj paleti. Nazivi uloga čine javni ugovor. Pri preimenovanju zadrži stari naziv kao alias dok se potrošači ne prebace.

## Kontrole i ponašanje

| Element | Ugovor |
| --- | --- |
| `button.noro-button` | Navedi tip dugmeta. Primarna akcija dobija `data-variant="primary"`. Za nepovratnu radnju koristi `data-variant="danger"` sa jasnim glagolom i opisom posledica. Pauziranje je povratno i koristi `ghost`. Enter i razmak aktiviraju dugme. Atribut `disabled` isključuje aktiviranje i fokus. |
| `button.noro-button[data-icon-only]` | Kvadratno dugme prati visinu kontrole. Ikona koristi `--noro-icon-size` i `aria-hidden="true"`. Obavezno imenuj radnju preko `aria-label`. Za sporedne radnje uz sadržaj koristi `data-variant="ghost"`. |
| `input.noro-input` | Poveži polje sa vidljivom oznakom kroz `label.noro-field`. Koristi nativne uslove validacije. Kod aplikativne greške postavi `aria-invalid="true"` i poveži uputstvo za ispravku kroz `aria-describedby`. |
| `noro-select` | Birač jedne vrednosti koristi Angular Aria combobox i listbox. Vidljiva oznaka imenuje kontrolu; `labelHidden` je ostavlja samo čitaču ekrana, za birač u redu spiska. Podloga ističe aktivnu stavku, pri radu tastaturom i kontura, a kvačica označava potvrđenu vrednost. Escape zatvara listu. |
| `label.noro-check` | U oznaku smesti nativni checkbox i naziv izbora. Klik na tekst i razmak na fokusiranom okviru menjaju izbor. |
| `details.noro-disclosure` | Prvo dete je `summary` sa nazivom sadržaja. Enter ili razmak otvaraju i zatvaraju detalje. |

Sistemska tema bira kontrast površina. Fokus ima odvojenu konturu. Prelazi boje prate postavku smanjenog kretanja, a primarni grubi pokazivač povećava visinu kontrola na 2,75 rem. Pri izmeni proveri Tab i Shift+Tab, aktiviranje tastaturom, validaciju, čitljivost pri uvećanju i oba režima boja. Na početnom ekranu aplikacije primer koristi samo lokalno stanje.

## Pregled tema

Stranica „Tokeni” prikazuje uzorke po semantičkoj ulozi. Širina zelene trake odgovara razmaku u stvarnoj veličini. Uzorci teksta koriste ceo tipografski token, uključujući debljinu i visinu reda. Radijusi su prikazani na jednako velikim površinama radi poređenja.

Pretraga prihvata naziv, CSS izraz, opis ili grupu. Velika slova i dijakritici ne utiču na rezultate. Prazna pretraga vraća sve grupe. Nazivi promenljivih koriste `--noro-code`, font jednake širine znakova.

Dugme uz uzorak kopira izraz poput `var(--noro-surface)` koji prati temu. Fokus ostaje na dugmetu. Kvačica traje dve sekunde, a čitač ekrana dobija potvrdu kroz `role="status"`. Kada pregledač ne dozvoli kopiranje, ceo izraz je dostupan za ručno kopiranje do naredne pretrage ili pokušaja.

Izbor „Sistemska” prati promene izgleda operativnog sistema dok je stranica otvorena. „Svetla” i „Tamna” se pamte između poseta i uključuju nativne kontrole. Povratak na „Sistemska” odmah vraća sistemsku postavku. Pregled semantičkih boja koristi iste promenljive kao kontrole. Razdelnik odvaja grupe sadržaja, dok izraženija ivica označava interaktivno polje.

Pritisak pokazivačem blago smanjuje dugme do 97% veličine bez pomeranja okolnih kontrola. Fokus tastature ostaje stabilan. Postavka smanjenog kretanja uklanja skaliranje.

## Izbor i potvrda

Radio grupa koristi `fieldset.noro-radio-group` sa vidljivim nazivom u elementu `legend`. Opcije imaju zajednički atribut `name`. Tab ulazi na izabranu opciju, strelice menjaju izbor unutar grupe, a cela oznaka služi kao meta pokazivača.

Modalni dijalog koristi `dialog.noro-dialog`, naslov povezan preko `aria-labelledby` i `showModal()`. U primeru sloja karte fokus pri otvaranju dobija primenjena opcija. Izbor u dijalogu je privremen do potvrde. Escape i „Otkaži” odbacuju izmenu. Zatvaranje vraća fokus na „Promeni sloj”. Na uskom ekranu dijalog zadržava spoljašnju marginu, a višak sadržaja može da se skroluje.

## Greška u polju

Primer naziva parcele proverava nativne uslove `required` i `pattern` po izlasku iz polja i pri pokušaju primene. Poruka u elementu `.noro-field-error` kaže kako ispraviti unos. Polje dobija `aria-invalid="true"` i vezu sa porukom kroz `aria-describedby`. Pri neuspešnoj primeni fokus se vraća na polje. Ispravan unos odmah uklanja prikazanu grešku. „Poništi” vraća početno stanje.

## Polja obrazaca (Signal Forms)

Polje vezano kroz `[formField]` dobija direktivu `FieldFeedback` (`#x="noroField"`). Greška se prikazuje kad korisnik napusti polje ili pokuša slanje. Direktiva tada postavlja `aria-invalid`, a poruku iz `x.message()` vezuje kroz `aria-describedby` na element sa `x.errorId`. Stalno uputstvo uz polje se povezuje atributom `noroFieldHint`. Poruka stoji van elementa `label`, da ne postane deo imena polja. Pri neuspešnom slanju fokus prelazi na prvo polje sa greškom, i kad grešku vrati API.

Polje za lozinku se umotava u `noro-password-field`, koji dodaje dugme `[noroPasswordReveal]` unutar okvira polja. Polje sa `[formField]`, `id` i `autocomplete` ostaje u šablonu obrasca. Dugme privremeno prikazuje lozinku. Naziv „Prikaži lozinku” se ne menja, a stanje objavljuje `aria-pressed`.

Podešavanja imaju naslov iznad kartica, kao ekrani sa spiskom, i tri direktne adrese. Veze u `.noro-tab-list` označavaju tekuću stranicu kroz `aria-current="page"`. Strelica u zaglavlju vraća korisnika na izabranu parcelu i dan ili filtrirana upozorenja. Direktan ulazak podrazumeva povratak na mapu.

Izgled (`/account/appearance`) prikazuje tri teme kao nativnu radio grupu. Izbor odmah važi i za meni radnog prostora. Paket (`/account/plan`) prikazuje praćene parcele i površinu. Nativni `meter` se koristi samo za pozitivno ograničenje. Neograničena vrednost ima tekst „bez ograničenja”. Datum isteka prikazuje se po lokalnom vremenu. Izvori snimaka i učestalost provere čitaju se iz API-ja (`monitoring`), ne iz naziva paketa. Tokom probe piše da radar prestaje kad ona istekne, ako korisnik ne kupi paket. Bez plaćene pretplate (besplatan paket, proba, dodeljen paket) ispod potrošnje je „Pretplata”: segmentirani izbor godišnje ili mesečno i po jedan red sa neutralnim dugmetom „Izaberi”. Naziv, površina, broj parcela, snimci i učestalost su iz `GET /plans`, a cena iz Paddle-a; veže ih stalni kod paketa. Plaćanje je u Paddle prozoru. Posle plaćanja `role="status"` najavljuje da se paket aktivira, a paket se menja tek kad ga vrati API. Pretplata sa veba, iz App Store-a ili Google Play-a ne nudi kupovinu, nego kaže gde se njome upravlja. Isti tekst stoji u upozorenju (`data-tone="warning"`) u formi za brisanje naloga kad se pretplata obnavlja; dok paket nije učitan, upozorenje je uslovno („Ako imaš pretplatu…”).

Sva tri ekrana podešavanja su kolona širine `--noro-settings-width`, podeljena na odeljke sa naslovom. Ispod naslova je grupa `.noro-settings`: tanak okvir i red `.noro-setting` po podešavanju, sa nazivom i kratkim opisom levo, a vrednošću ili radnjom desno. Radnja za ceo odeljak stoji desno od naslova.

Nalog (`/account`) ima odeljke „Profil i prijava”, „Uređaji” i „Podaci i nalog”. Promena emaila, promena lozinke i brisanje naloga su zatvoreni redovi (`details`). Obrazac se otvara u redu, a „Otkaži” ga zatvara i briše uneto. U otvorenom obrascu potvrda je primarno dugme, a kod brisanja crveno. Posle uspešne promene red se zatvara i dobija fokus. Red Email prikazuje trenutnu adresu sve do potvrde nove, a poruka ispod njega ističe adresu na koju je poslat link. Tokom pripreme JSON datoteke indikator rada zauzima mesto ikone, a dugme zadržava širinu i fokus.

## Filtriranje liste

„Vrsta promene” primenjuje izbor odmah. Fokus ostaje na biraču, pa korisnik može strelicama da prođe kroz više opcija. Angular Signal Forms povezuje vrednost komponente `noro-select` sa prikazanom listom. Ista statusna poruka (`role="status"`) čitaču ekrana najavljuje broj rezultata ili da je lista prazna. Izbor „Sve vrste” uklanja ograničenje vrste i zadržava izbor lokacija. Primer koristi lokalne podatke.

## Kartice

Grupa koristi Angular Aria direktive `ngTabs`, `ngTabList`, `ngTab` i `ngTabPanel`. Isto polje `value` povezuje dugme sa panelom. U pregledu dizajn sistema sadržaj je lokalni, pa strelice odmah prikazuju odgovarajući panel. Izabrana kartica ima podvučenu ivicu, a fokus tastature zasebnu konturu. Sadržaj panela koristi `ng-template ngTabContent`. Opcija `preserveContent` čuva unete vrednosti pri promeni kartice.

## Meni akcija

`noro-action-menu` prima pristupačan naziv kroz `label` i niz komandi kroz `actions`. Svaka komanda ima jedinstven, neprazan `value` i vidljiv `label`. Događaj `selected` vraća identifikator komande. Roditelj upravlja stanjem i tekstom sledeće radnje.

Angular Aria povezuje `ngMenuTrigger`, `ngMenu` i `ngMenuItem`. Enter otvara meni, strelice pomeraju fokus, a Enter potvrđuje komandu. Escape zatvara meni i vraća fokus na okidač. Klik van menija ga zatvara. U pregledačima sa podrškom za CSS pozicioniranje uz sidro meni može promeniti stranu uz ivicu ekrana.

## Nazivi dugmadi sa ikonicom

`button[noroTooltip]` koristi isti kratak tekst za pristupačno ime i vizuelni opis. Opcioni `noroTooltipShortcut` prikazuje prečicu prigušeno uz opis; čitači ekrana je dobijaju preko `aria-keyshortcuts` na dugmetu. Fokus tastature prikazuje opis odmah. Pokazivač ga prikazuje posle 400 ms, a prelazak na susednu ikonicu u roku od 300 ms preskače čekanje. Pokazivač može preći na sam opis. Escape ga zatvara bez pomeranja fokusa. Na dodir dugme odmah izvršava radnju.

Za kontrast opisa služe `--noro-tooltip-surface` i `--noro-tooltip-text`. Meni i opis koriste zajedničku senku `--noro-popup-shadow`. Širinu menija određuje `--noro-menu-width`. Izgled menija daju globalne klase `.noro-menu`, `.noro-menu-item`, `.noro-menu-label` i `.noro-menu-separator`, a položaj određuje komponenta koja ga otvara. Stavka izbora (`role="menuitemradio"`) nosi `aria-checked`, a kvačica stoji desno da nazivi ostanu poravnati.

## Prekidač i prikaz učitavanja

Za postavku koja važi odmah koristi se nativni `input type="checkbox" role="switch"` unutar `label.noro-check`. Oznaka ostaje ista u oba stanja. Razmak ili klik na oznaku menja vrednost. Za izbor koji čeka potvrdu obrasca ostaje običan potvrdni okvir. U režimu nametnutih boja pregledač iscrtava nativnu kontrolu.

„Prikaži učitavanje” je lokalni primer povezan sa Angular Signal Forms. Statičke trake `.noro-skeleton` zauzimaju visinu reda teksta. Omotač ima `aria-hidden="true"`, a zasebna poruka sa `role="status"` najavljuje učitavanje i zatim broj rezultata. Filter ostaje dostupan.

## Oznake i potvrde

Kratko stanje se prikazuje kroz `.noro-badge`. Podrazumevana oznaka je neutralna, a `data-tone="success"` koristi `--noro-success` i `--noro-success-surface`. Tekst prenosi značenje i bez boje. Nezavisna stanja imaju zasebne oznake.

Jedan `noro-toast` ostaje montiran unutar glavnog sadržaja. Poziv `show(poruka)` objavljuje potvrdu kroz `role="status"` bez preuzimanja fokusa. Nova potvrda zamenjuje prethodnu i pokreće novi rok od četiri sekunde. Rezultat radnje ostaje vidljiv na parceli. Greške i poruke koje traže odgovor ostaju uz odgovarajuću kontrolu. Poziv `show(poruka, 'error')` objavljuje grešku kroz `role="alert"`. Greška nema rok i zatvara se dugmetom „Zatvori poruku” ili novom porukom.

U aplikaciji postoji jedan `noro-toast` u korenu (`App`), koji prikazuje servis `Notices`. Greške API-ja ne prikazuju komponente nego `problemInterceptor`: svaka greška postaje `ApiError` sa poljem `problem` (RFC 9457) i prikazuje se kao `title. detail`. Izuzeci su `validation-failed`, čije poruke stoje uz polja, `invalid-credentials`, čija poruka stoji uz lozinku na prijavi, i `unauthenticated`, koji rešava osvežavanje sesije. Potvrda uspeha se zadaje uz zahtev: `{ context: notify('…') }`. Zahtev u pozadini nosi `quietly()`.

## Putanja

`nav.noro-breadcrumbs` sadrži uređenu listu. Prethodni nivoi su linkovi, a poslednja stavka ima `aria-current="page"`. Razdelnici su dekorativni. U galeriji link „Noro” vodi na pregled, a poslednja stavka prati aktivnu rutu.

## Grupa sklopivih odeljaka

Za povezane odeljke koristi se `.noro-accordion` sa Angular Aria direktivama `ngAccordionGroup`, `ngAccordionTrigger`, `ngAccordionPanel` i `ngAccordionContent`. Naslov sadrži dugme koje upravlja jednim panelom. Strelice pomeraju fokus, a Enter ili razmak otvaraju i zatvaraju sadržaj. U primeru može biti otvoren najviše jedan odeljak. Za pojedinačan odeljak ostaje dostupan `details.noro-disclosure`.

## Segmentirani izbor

Za kratak izbor jedne vrednosti u okviru radio grupe koristi se `.noro-segments`. Uz `data-fit="content"` opcije dele prostor po dužini teksta (npr. pet vrsta zemljišta na uskom panelu). Svaki segment je oznaka sa nativnim radio poljem. Izabranu vrednost označava površina `--noro-segment-selected` na podlozi `--noro-segment-track`. Fokus tastature ima zasebnu konturu. U dijalogu sloja strelice menjaju privremeni izbor. „Primeni sloj” ga potvrđuje, a „Otkaži” i Escape zadržavaju prethodni sloj.

## Paleta komandi

Jedna instanca `noro-command-palette` u zaglavlju prima `commands` sa jedinstvenim vrednostima `value` i vidljivim nazivima `label`. Događaj `selected` vraća vrednost izabrane komande. Roditelj izvršava akciju.

Dugme „Komande”, Ctrl + K ili ⌘ + K otvaraju nativni dijalog. Prečica ne otvara dodatni dijalog preko postojećeg. Angular Aria povezuje polje za pretragu sa listom opcija. Pretraga koristi ista pravila kao galerija tokena, pa „pracenje” pronalazi „praćenje”. Strelice menjaju aktivnu stavku, Enter je izvršava, a Escape zatvara dijalog. Svako otvaranje počinje praznom pretragom i bez prethodnog izbora. Pri prelasku na drugu stranicu fokus prelazi na njen naslov.

## Pomoć uz kontrolu

Za kratko objašnjenje koristi se nativni element sa atributom `popover="auto"` i klasom `.noro-popover`. Dugme ga povezuje preko `popovertarget` ili svojstva `popoverTargetElement`. Escape i klik van sadržaja zatvaraju pomoć. U pregledačima koji podržavaju CSS pozicioniranje uz sidro sadržaj se otvara uz dugme i menja stranu kada nema prostora. Ostali koriste podrazumevani položaj pregledača.

## Kontekstni meni

Desni klik na karticu parcele poziva `openContext(event)` na istoj instanci `noro-action-menu` koju koristi dugme sa tri tačke. Meni se pomera ka unutrašnjosti ekrana kada je pokazivač blizu ivice. Na fokusiranom dugmetu Shift + F10 otvara isti meni, a Escape vraća fokus na dugme. Na dodir su sve akcije dostupne preko dugmeta.

## Višestruki izbor

`noro-multi-select` za Angular Signal Forms prima `label`, `options`, `placeholder` i niz vrednosti `value`. U nativnom iskačućem panelu Angular Aria lista koristi `multi` i `selectionMode="explicit"`. Strelice pomeraju fokus, a razmak ili klik menjaju izbor bez zatvaranja. Kvačica označava izabranu opciju. „Očisti izbor” prazni niz i vraća fokus u listu.

U primeru lokacija prazan niz uključuje sve lokacije. Izabrane lokacije se međusobno kombinuju uslovom „ili”, a sa vrstom promene uslovom „i”.

## Tabela promena

`noro-data-table` prima pristupačan naziv `label`, redove `rows`, kolone `columns` i stanje `loading`. Svaka kolona ima naslov `label` i funkciju `text` za tekst ćelije. Koristi se nativna tabela sa dugmadima u naslovima kolona. Prvi izbor sortira rastuće po srpskoj latinici, a ponovni izbor menja smer. Samo aktivna kolona nosi `aria-sort`. Sortiranje čuva izvorni niz i ostaje aktivno pri promeni filtera.

Tokom učitavanja ostaju zaglavlja i privremeni redovi skriveni od čitača ekrana. Tabela dobija `aria-busy`. Roditeljski prikaz objavljuje broj promena ili poruku za prazan rezultat.

## Datum i period

Za pojedinačan datum koristi se `input.noro-input[type="date"]` sa vidljivom oznakom. Pregledač određuje izgled kalendara i format unosa. Angular Signal Forms čuva kalendarski datum kao tekst u formatu `YYYY-MM-DD`, bez konverzije vremenske zone.

`noro-date-range` koristi nativni dijalog. Model `value` sadrži `start` i `end`. Oba datuma ulaze u rezultate. Za jedan dan imaju istu vrednost, a `null` uklanja ograničenje. „Primeni” je dostupno kada su obavezna polja popunjena i kraj nije pre početka. „Otkaži” i Escape odbacuju privremeni unos. „Svi datumi” uklanja samo filter datuma.

## Stranice tabele

`noro-data-table` podrazumevano prikazuje sve redove. Pozitivan ceo broj u `pageSize` uključuje podelu na stranice. Tabela prvo sortira sve filtrirane redove, zatim prikazuje izabranu stranicu. Kolona može imati `sortKey` kada se ključ razlikuje od prikazanog teksta. Datumi koriste ISO vrednost za sortiranje i format dan.mesec.godina za prikaz.

`noro-pagination` prima pristupačan naziv `label`, broj stranica `pages` i dvosmerno povezanu stranicu `page`, počevši od 1. Na granici dugme zadržava fokus, objavljuje nedostupnost preko `aria-disabled` i zanemaruje aktiviranje. Promena redova, redosleda ili veličine stranice vraća prikaz na početak. Kada rezultati stanu na jednu stranicu, navigacija se ne prikazuje.

## Napredak

Nativni `progress.noro-progress` ima pristupačan naziv. Za položaj u rezultatima `value` je trenutna stranica, a `max` ukupan broj stranica. Za učitavanje nepoznatog trajanja izostavlja se `value`. U režimu smanjenog kretanja traka miruje, a tekst „Učitavanje promena…” ostaje vidljiv. Boje određuju `--noro-progress-track` i `--noro-progress-fill`.

## Raspored i gustina

Zajedničke klase su u `src/styles/_primitives.scss`. Za niz po vertikali koristi se `.noro-stack`, a za grupu koja se prelama u sledeći red `.noro-inline`. Površina `.noro-surface` definiše podlogu i ivicu. Panel `.noro-panel` dodaje unutrašnji razmak. Za zbijenu listu unutar panela postavi `data-density="compact"`. Naslov panela koristi `--noro-panel-title`, a pomoćni tekst `--noro-caption`.

Vodoravni razdelnik je `hr.noro-separator`. Uspravni ima ulogu `separator` i `aria-orientation="vertical"`. Oblast `.noro-scroll` ima pristupačan naziv i fokus za pomeranje tastaturom. Dugme `.noro-list-item` koristi `aria-pressed` za izbor koji se može poništiti. Aktivna veza koristi `aria-current="page"`. Izabrani red ima neutralnu podlogu `--noro-row-selected` bez promene težine teksta. Redovi imaju ravne uglove, bez bočne trake i senke. Fokus tastature zadržava zaseban obris. Pritisak traje dok se drži dugme, a fokus je nezavisan od izbora.

Grupa `.noro-button-group` sa nazivom i ulogom `group` zadržava svako dugme u redosledu tastera Tab. Za jednu stanicu u redosledu koristi se `.noro-toolbar` sa Angular Aria direktivama `ngToolbar` i `ngToolbarWidget`. Strelice menjaju fokus.

## Podeljeni prikaz i detalji

`noro-split-panel` prima `label` i projektovani sadržaj sa atributima `startPane` i `endPane`. Model `position` predstavlja procenat širine prvog dela od 20 do 80. Podrazumevana vrednost je 50. Strelice menjaju širinu za pet procentnih poena. Home i End biraju granice. Uz prevlačenje ponuditi i dugmad za promenu odnosa jednim klikom.

Bočni panel koristi `dialog.noro-dialog.noro-drawer`, naslov povezan pomoću `aria-labelledby`, poziv `showModal()` i vidljivo dugme za zatvaranje. Escape vraća fokus pokretaču. Senka `--noro-popup-shadow` razdvaja izdignutu površinu od sadržaja. Ulazak panela i rotacija indikatora rada uključuju se samo kada korisnik dozvoljava kretanje.

## Unos i povratne informacije

- `textarea.noro-input` dozvoljava promenu visine. Za brojčanu skalu koristi se `input.noro-slider[type="range"]` sa oznakom, granicama i korakom. Kada je bitna jedinica, prikazuje se uz vrednost i u `aria-valuetext`. Popunjeni deo staze prati `--noro-slider-value` (udeo od 0 do 1) koji postavlja potrošač, npr. `[style.--noro-slider-value]="value() / 100"`. Oznake ispod klizača poravnavaju se sa središtem ručice, ne sa krajevima staze.
- `noro-file-picker` prima `label`, `disabled`, `hint` (formati i ograničenja rečima) i `accept` kao niz ekstenzija sa tačkom razdvojenih zarezima. Model `file` vraća jedan lokalni fajl ili `null`. Nevažeći izbor briše prethodni. Provera ekstenzije služi za povratnu informaciju. Čitanje, provera sadržaja i slanje pripadaju funkcionalnosti uvoza.
- `.noro-chip` sadrži naziv filtera i dugme sa nazivom koji uključuje filter. Nakon uklanjanja fokus prelazi na sledeće ili prethodno dugme, a na kraju na akciju za vraćanje filtera.
- `noro-avatar` prima `name` i opcionu adresu slike `src`. Ako slika nedostaje ili ne može da se učita, prikazuje inicijale.
- `.noro-alert` ostaje uz sadržaj. Vrednosti `data-tone` su `info`, `success`, `warning` i `error`. Naslov prenosi stanje bez oslanjanja na boju. Za prazan rezultat `.noro-empty` navodi razlog i dostupnu akciju.
- `.noro-spinner` je dekorativan uz tekst radnje. Svaki taster prečice koristi poseban `kbd.noro-kbd`. Veličina ikone je `--noro-icon-size` (1 rem), a debljina poteza `--noro-icon-weight` (2 u mreži 24 × 24). Skice parcela koriste `--noro-icon-stroke` za potez koji se ne skalira.

## Učitavanje podataka u radnom prostoru

Pri prvom učitavanju `noro-collection-status` prikazuje tekst sa `role="status"` i statične redove `.noro-skeleton`. U detaljima parcele staje u jedan red sa indikatorom rada. Prazno stanje se prikazuje tek nakon uspešnog odgovora. Ako filter ne daje rezultate, korisniku ponudi da ga ukloni.

Panel sa detaljima parcele nije živa oblast, jer bi čitač ekrana pri svakoj promeni pročitao ceo panel. Posle izbora parcele ili datuma i posle završenog pregleda skrivena poruka sa `role="status"` kaže samo ime parcele i ishod („Gornja šuma: Gubitak vegetacije, 10. decembar“).

Tokom osvežavanja ostaju vidljivi poslednji podaci. Greška se najavljuje uz pogođeni sadržaj i nudi „Pokušaj ponovo“. Radnja ponavlja samo taj zahtev. Komanda „Osveži parcele i upozorenja“ u paleti osvežava oba spiska i čuva kadar mape dok je izabrana ista parcela.

## Provera stanja

Na `/design/components/states` proveriti sve tri varijante dugmeta, polja za unos, grešku, nedostupnost, režim čitanja i izbor stavke. U svetloj i tamnoj temi proveriti prelazak pokazivačem, pritisak i fokus tastaturom. Složene kontrole proveriti na sopstvenim stranicama, uključujući otvaranje, zatvaranje, granice vrednosti i povratak fokusa.
