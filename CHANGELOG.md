# Promene

Ovde se beleže promene koje vide korisnici. Format: [Keep a Changelog](https://keepachangelog.com/), a verzije po [Semantic Versioning](https://semver.org/).

## [Neobjavljeno]

### Dodato

- Mapa sada ima oštru satelitsku sliku na kojoj se vide krošnje, putevi i kuće, pa parcelu lakše nađeš i nacrtaš. Slika služi za orijentaciju: može da bude stara više godina i ne pokazuje stanje na dan upozorenja; to piše ispod mape, uz izvor. Kad slika nije dostupna, mapa prelazi na besplatnu satelitsku ili uličnu podlogu.

- Noro za sada pokriva Srbiju, Bosnu i Hercegovinu, Hrvatsku, Crnu Goru, Severnu Makedoniju i Bugarsku, a nove zemlje dodajemo vremenom. Mapa se pomera samo u toj oblasti i nova parcela van nje ne može da se sačuva. Ranije sačuvane parcele ostaju dostupne.

- Pet dana pre kraja probnog perioda stiže mejl koji kaže kada proba ističe, šta besplatan paket nastavlja da prati i gde se bira paket. Ko je već kupio paket ne dobija ga.

- Parcela može da se nacrta na mapi, bez datoteke od geometra. Mesto nalaziš po imenu naselja, potesa ili vrha, koordinatama ili lokaciji uređaja, a površina se računa dok crtaš. Nacrt ostaje sačuvan u pregledaču, pa možeš prvo da potvrdiš email i da nastaviš gde si stao. Kad parcela ne staje u paket, piše zašto i šta možeš da uradiš.

- Detalji parcele pokazuju prvi pregled: da li još traje, koliko je snimaka pregledano i za koji period važi poređenje. Ako je na parceli bilo promene pre nego što si je dodao, pitamo te da li znaš za nju. Dok pregled nije gotov, aplikacija više ne piše da nema upozorenja.

- Politika privatnosti (`/privacy`) i uslovi korišćenja (`/terms`) otvaraju se i bez prijave, sa linkovima pri registraciji. Oba teksta su vidljivo označena kao nacrt.

### Ispravljeno

- Mapa ima više mesta: vremenska traka je u jednom redu, a izvori slike i satelitskih podataka su u jednoj traci ispod mape.

- Detalji parcele su zbijeniji i počinju onim što traži tvoj odgovor. Upozorenje sa pitanjem je na vrhu, ispod su podaci o parceli po jedan u redu, a „Pauziraj” i „Uredi” stoje uz praćenje i granicu na koje se odnose.

- Upozorenja su u preglednoj tabeli u sredini ekrana, umesto u redovima razvučenim od ivice do ivice. Uz svaku promenu ispod naslova pišu parcela i mesto, a površina i datum imaju svoje kolone. Oznaka „Čeka odgovor” pokazuje koja upozorenja još nemaju tvoj odgovor.

- Administracija je prava kontrolna tabla. Pregled pokazuje rast korisnika, parcela i upozorenja po nedeljama, raspodelu paketa, stanje nadzora, tačnost upozorenja prema odgovorima vlasnika i greške koje traže reakciju. Korisnici i pretplate su u preglednoj tabeli sa tri kolone, sa karticama za brz izbor i oznakom samo tamo gde nešto traži pažnju. Detalji naloga i pretplate su podeljeni na glavni sadržaj i svojstva, a ID se kopira klikom. Dnevnik je podeljen po danima i ističe izmene pristupa. Filteri važe čim ih izabereš.

- Prijava, registracija i ekrani za lozinku i potvrdu emaila imaju isti izgled, sa izborom teme na svakom. „Pogrešan email ili lozinka” sada piše uz polje, a ne samo u obaveštenju na dnu. Zaboravljena lozinka preuzima adresu sa prijave i posle slanja prikazuje na koju je adresu link poslat.

- Parcela na kojoj je već nađena promena ne dobija drugo, lažno upozorenje kad šuma sledećeg proleća kasnije olista. Optički snimci se posle promene porede ponovo tek posle oko 13 meseci, a mejl o promeni to i kaže. Radar nastavlja bez čekanja.

- Čitač ekrana posle izbora parcele ili datuma kaže samo ime parcele i šta je na njoj nađeno. Ranije je mogao da pročita ceo panel sa detaljima pri svakoj promeni.

- Kad server odbije email ili ime, i obrasci „Zaboravljena lozinka” i „Profil” vraćaju fokus na polje sa greškom. Link za potvrdu emaila ne šalje se dvaput kad se dugme brzo pritisne dva puta.

- Na telefonu polja za unos imaju veći tekst, pa iPhone ne zumira stranicu kad počneš da kucaš. Kad je telefon položen, mapa pri crtanju i uvozu staje cela u ekran.

- „Odjavi se” sada odjavljuje i kad je aplikacija dugo stajala otvorena. Ranije je korisnik posle ponovnog učitavanja stranice mogao opet da bude prijavljen. Ako odjava ne uspe, aplikacija to kaže.

- Kad ispraviš granicu dok prvi pregled još traje, pregled kreće ispočetka za novu granicu i ne meša snimke stare i nove površine.

- Kad promeniš granicu parcele, promena za koju već imaš upozorenje ne pravi drugo upozorenje ni drugi mejl.

- Na detaljima naloga u administraciji svaka radnja ima svoj red. Ikone su poravnate sa tekstom, a fokus tastature ostaje vidljiv pri pregledu izmena.

- Ako server ne odgovori pri otvaranju aplikacije, prijavljen korisnik više ne ostaje na ekranu prijave. Aplikacija ponovo proverava sesiju pri sledećem prelasku na drugi ekran.

### Izmenjeno

- Uz pakete u ponudi piše koliko površine i parcela pokrivaju, koje snimke koriste i koliko često ih proveravamo.

- Posle potvrđene promene, u detaljima parcele i u pregledu upozorenja piše do kada optički snimci ne mogu da otkriju novu promenu i da li tvoj paket ima radar, koji tada nastavlja da proverava.

- Podešavanja su pregled umesto dugačkog obrasca: ime, email, lozinka, uređaji i paket stoje u redovima, a polja za promenu emaila i lozinke ili brisanje naloga otvaraju se tek kad ih zatražiš.

- Navigacija na vrhu pokazuje tvoj paket i dugme za dodavanje parcele, a na dnu profil sa podešavanjima, temom i odjavom. Kad neko upozorenje čeka tvoj odgovor, vidi se i u navigaciji i vodi pravo na promenu na mapi. Na upozorenje sada možeš da odgovoriš i u detaljima parcele, bez povratka na spisak.

- Parcele koje najčešće gledaš možeš da zakačiš na vrh spiska, iz menija pored parcele. Važi na svim tvojim uređajima.

- Mapa parcele počinje od ulične podloge umesto od prazne mreže, pa parcelu posle crtanja vidiš na istom mestu. Podloga može da se isključi u slojevima. Duže potvrde ostaju na ekranu dovoljno da se pročitaju.

- Uvoz iz datoteke prikazuje sve granice na mapi pored spiska, sa istim brojevima. Datoteka sa jednom granicom vodi pravo na ime i vrstu zemljišta. Vrsta može da se postavi za sve izabrane parcele odjednom, unapred je izabrano samo ono što staje u paket i što još ne pratiš, a ako čuvanje zapne, vidi se šta je sačuvano i šta nije.

- Meniji, birači i dijalozi otvoreni mišem imaju kratak prelaz, a paleta komandi i radnje sa tastature su trenutne. Potvrde ne nestaju dok je kartica pregledača u pozadini.

- Izgled aplikacije je zbijeniji i mirniji: niži redovi i dugmad, tiše ivice i spisak upozorenja preko cele širine. Boja aplikacije je zelena umesto indigo, uključujući znak i ikonicu, a glavna dugmad su crna (bela u tamnoj temi).

- Besplatan paket prati parcelu samo na optičkim snimcima, jednom nedeljno, pa od oktobra do aprila nema upozorenja. Čuvar (i probni period) i Imanje koriste i radar tokom cele godine, sa proverom na 3 dana. Kad pređeš na plaćeni paket, preuzima se i radarska istorija parcele. Ekran Paket pokazuje koje snimke tvoj paket koristi i koliko često ih proveravamo. Ako paket nema radar, uz upozorenja i detalje parcele piše da od oktobra do aprila nema upozorenja o novim promenama.

- Mejl o promeni na parceli, spisak upozorenja, mapa parcele i navigacija navode izvor satelitskih podataka, a uslovi korišćenja objašnjavaju koje Copernicus podatke koristimo i kako.

- Ako imaš pretplatu koja se obnavlja, forma za brisanje naloga kaže da brisanje ne otkazuje pretplatu i gde da je prvo otkažeš. Na ekranu Paket za pretplatu sa veba piše da se njome upravlja preko linka iz Paddle-ovog mejla.

- Satelit sada pokazuje moguću promenu na parceli već posle prvog sumnjivog snimka. Ona je samo u aplikaciji, označena satom i tekstom „čeka potvrdu”, bez obaveštenja i bez broja u navigaciji. Ako je sledeći snimak ne potvrdi, ostaje samo u istoriji parcele kao „nije potvrđeno”. Upozorenje slabe pouzdanosti umesto „Moguć …” sada glasi „…, proveri na terenu”.

- Prvi sumnjiv satelitski snimak se odmah vidi u aplikaciji kao „moguća promena”, bez obaveštenja. Kad je sledeći snimci potvrde, postaje upozorenje i tek tada stiže mejl; ako sledeći snimak ne pokaže promenu, moguća promena se odbacuje.

- Paket pokazuje da li se pretplata obnavlja („Obnavlja se …”) ili važi do datuma, i gde se pretplatom upravlja kad je kupljena na vebu, u App Store-u ili Google Play-u.

- Početna adresa otvara parcele. Adrese radnog prostora više nemaju prefiks `/app`, a galerija dizajn sistema je na `/design`. Stari linkovi do radnog prostora i dalje rade.

- Navigacija, komande mape, obrasci i obaveštenja sada koriste isti skup Lucide ikona.

- Na mapi možeš da uvećaš šrafiranu zonu promene, vidiš njen udeo u parceli i sakriješ je bez pomeranja mape. U širem pregledu parcelu biraš i po nazivu. Vremenska traka označava dane upozorenja za izabranu parcelu.
- Promene sa stare granice ostaju u istoriji i ne crtaju se preko nove. Uređivanje je isključeno za granice sa unutrašnjim prstenovima da bi se sačuvali svi delovi.

- Dugme „Preuzmi moje podatke” pokazuje kada je priprema datoteke u toku i zadržava fokus.

- Posle zahteva za promenu emaila u podešavanjima je istaknuta adresa na koju je poslat link za potvrdu.

- Prvu parcelu možeš da uvezeš direktno sa praznog spiska. Pre čuvanja proveri granice i ime. Tu su i uputstvo kako da dobiješ datoteku i link za ponovnu potvrdu emaila.
- Dugme „Trajno obriši nalog” ima crveni tekst i okvir. Čitač ekrana uz dugme čita posledice brisanja.

- Podešavanja sada imaju odeljke Nalog, Izgled i Paket. Iz navigacije možeš da otvoriš pregled praćenih parcela i hektara u okviru paketa. Strelica za povratak vodi na prethodnu parcelu i datum ili filtrirana upozorenja.

- U dnu navigacije vidi se naziv paketa, koliko se parcela prati i do kada paket važi ako ima rok.

- Noro ima novu ikonu za karticu pregledača i početni ekran telefona. U detaljima parcele objašnjenje pauze stoji ispod statusa, a dugmad za pauzu i nastavak imaju svoje ikone.

- Atar se sada zove Noro. Novi naziv i znak su u aplikaciji i na kartici pregledača, a mejlovi za potvrdu adrese i promenu lozinke nose ime Noro. Nova lozinka ne sme da sadrži reč „noro”.

- U spisku upozorenja kvačica označava sačuvan odgovor, a uzvičnik upozorenje bez odgovora. Godine na vremenskoj traci imaju šire dugme. Kada oznake ne staju, uz klizač se pojavljuju strelice.

- Parcela iz više delova i zona promene iz više delova crtaju se cele na mapi, u spisku i u brzom pregledu, a ne samo prvi deo. Granica iz više delova se za sada ne menja na mapi, da se ostali delovi ne izgube. Mesto parcele ima navod izvora (© OpenStreetMap) u bočnoj navigaciji.

- Oznake na vremenskoj traci pokazuju godinu ili mesec kad se promene, pa se upozorenja iz različitih godina ne mešaju.

- Pri uvozu parcela klik na skicu otvara mapu pre čuvanja. Na telefonu polja za ime i vrstu zemljišta zauzimaju punu širinu.

- Strelicama možeš da pregledaš upozorenja jedno po jedno. Povratak sa mape prikazuje red na kome si stao. Za upozorenja pre izmene granice izostavljeni su skica i procenat promene.

- Parcele i upozorenja stižu sa servera umesto probnih podataka. Promenjena granica parcele se čuva, a površina se računa ponovo. Ako granica nije prihvaćena, poruka objašnjava zašto, a izmena ostaje otvorena. Vremenska traka prelazi preko dana upozorenja. Broj uz „Upozorenja” pokazuje samo ona na koja još nisi odgovorio. Detalji parcele pokazuju i pauzirano ili ograničeno praćenje.

- Zaglavlje i pretraga parcela ostaju vidljivi pri skrolovanju. Ista prečica otvara i zatvara paletu komandi.

- Paleta komandi osvežava parcele i upozorenja uz očuvan kadar mape, datum i otvoren pregled. Pri grešci ostaju vidljivi poslednji podaci i radnja za novi pokušaj.

- U spisku parcela strelice pomeraju fokus, a meni uz red otvara detalje ili upozorenja za tu parcelu. Širina oba panela uz mapu podešava se mišem, dodirom ili tastaturom i pamti u pregledaču.

- Bočna navigacija vraća na tri nedavno gledane parcele i njihove datume. Strelica uz upozorenje prikazuje skicu promene i udeo zahvaćene površine. Pri povratku sa mape ostaju otvoren pregled i fokus na redu.

- Navigacija i paleta komandi vraćaju poslednju parcelu, datum, pretragu, bočne panele i filter upozorenja tokom rada u aplikaciji. Sa mape otvorene iz upozorenja strelica vraća fokus na isti red.

- Upozorenja se filtriraju po parceli u zaglavlju i otvaraju mapu na dan promene. Ispravljen je prazan prikaz pri prelasku na mapu. Izabrani datum ostaje u adresi, a spisak parcela označava upozorenja do tog dana i pretražuje se kao paleta komandi.

- Paleta komandi pronalazi parcele po nazivu, mestu i tipu zemljišta u bilo kom redosledu. Paleta i mobilni paneli se zatvaraju i klikom izvan njih. Usklađene su ikone i prelazi u obe teme.

- Zbijenije zaglavlje i spisak parcela u obe teme. Upozorenja imaju poravnate datume i površine, a u detaljima parcele obeležava ih ikona uz naslov.

- Manje ponavljanja na ekranu: naziv parcele se ne ponavlja u detaljima, „Praćenje” je jedno od svojstava, „Uredi granicu” je tiho dugme, a vremenska traka nema dodatni opis i strelice. Navigacija prikazuje broj samo uz upozorenja. Upozorenja su pregledna lista u kojoj ceo red otvara parcelu, a filter po parceli je oznaka u zaglavlju koja se uklanja jednim klikom.

- Aplikacija ima jedno zaglavlje umesto dva reda alata: dugmad stranice (Parcele, naziv, Detalji) stoje u njemu, uz komande. Izbor teme i link ka dizajn sistemu premešteni su u meni „Noro” na vrhu navigacije i u paletu komandi, a oznaka probnih podataka u dno navigacije. Navigacija se otvara i zatvara prečicom ⌘\ ili Ctrl \. Izabrana tema se pamti i posle osvežavanja stranice.

- Interfejs koristi font Inter, učitan iz same aplikacije. Slova l, I i broj 1 se jasno razlikuju.

- Klizač vremenske trake ima tanku stazu i uokvirenu ručicu, a datumi ispod njega stoje tačno ispod položaja ručice. Dugme „Komande” prikazuje prečicu ⌘K ili Ctrl K. Paleta komandi grupiše stavke (Navigacija, Parcele) i prikazuje ikone. Pretraga parcela ima ikonu i prazni se tasterom Escape. Površine se svuda pišu na isti način („4,8 ha”) i ne prelamaju se pred jedinicom.

- Izabrani redovi u listama i navigaciji imaju neutralnu pozadinu, bez leve linije, zaobljenih uglova i podebljanja, pa se tekst ne pomera pri izboru.

### Dodato

- U administraciji superadministrator može da menja uloge, dodeli pojedinačne dozvole, suspenduje ili aktivira nalog i odjavi korisnika sa svih uređaja. Dnevnik prikazuje pristup pre i posle izmene. Korisnik sa ograničenim pristupom vidi samo dozvoljene odeljke.
- Superadministrator u odeljku „Administracija” vidi naloge, potrošnju, istoriju pretplata, predstojeće obnove i dnevnik pristupa. Promena uloge iz konzole odjavljuje sve uređaje tog naloga.

- Na prijavi možeš da pogledaš primere seče u šumi, požara na njivi i poplave na livadi. Na širokim ekranima forma i ilustracija zauzimaju po pola ekrana. Primere možeš da pauziraš ili promeniš ručno. Izgled aplikacije možeš da izabereš i pre prijave.

- Upozorenje za koje se zna samo da se parcela promenila, ali ne i gde, prikazuje se kao „Cela parcela”, bez površine i bez zone na mapi.

- U podešavanjima naloga možeš da preuzmeš sve svoje podatke (profil, paket, uređaje, parcele i upozorenja) kao JSON fajl.

- Email naloga može da se promeni u podešavanjima naloga, uz lozinku. Link za potvrdu stiže na novu adresu, a adresa se menja tek kad ga otvoriš. Ako je adresu u međuvremenu zauzeo drugi nalog, ekran potvrde to kaže.

- Nalog može da se obriše u podešavanjima naloga, uz lozinku. Brisanje se ne može opozvati: nestaju sve parcele i upozorenja, svi uređaji se odjavljuju, a potvrda stiže na email.

- Praćenje parcele može da se pauzira i nastavi iz detalja parcele. Parcela koju je paket pauzirao jer ne staje u njega to i piše. Kad nastavak ne staje u paket, poruka kaže zašto, pa korisnik može da pauzira drugu parcelu i nastavi ovu.

- Uvoz parcela pre čuvanja pokazuje koliko još parcela i hektara staje u paket. Granice koje ne staju su označene, a čuvanje čeka dok izbor ne stane u paket.

- Nalog ima paket. Besplatan paket pokriva jednu parcelu do 10 ha, a Čuvar i Imanje više hektara. Parcela koja ne staje u paket se ne čuva, a poruka kaže šta paket pokriva. Parcele se nikad ne brišu zbog paketa: mogu da se preimenuju, smanje i obrišu. Potvrda emaila daje 30 dana paketa Čuvar na probu. Kad proba ili pretplata istekne, prate se parcele koje staju u paket, prvo najstarije, a za ostale stiže mejl da su pauzirane. Koju parcelu pratimo možeš da promeniš pauziranjem i nastavkom nadzora. Pauzirane parcele se same nastavljaju kad izabereš veći paket.

- Uvoz parcela iz KML, KMZ, GeoJSON datoteke ili zipovanog shapefile-a (npr. od geometra): pregled pronađenih granica sa površinom, izbor koje se čuvaju, ime i vrsta zemljišta za svaku. Granica koju Noro ne može da prati prikazuje razlog i ne nudi se za čuvanje. Uvoz se otvara iz spiska parcela, praznog spiska ili palete komandi.

- Odgovor na upozorenje: u brzom pregledu možeš da ga označiš kao tačno, lažnu uzbunu ili svoju seču. Odgovor može da se promeni, a broj uz „Upozorenja” se odmah smanji.

- Ekran „Nalog” (meni „Noro” ili paleta komandi): izmena imena, stanje potvrde emaila, promena lozinke uz odjavu sa ostalih uređaja i lista uređaja na kojima je nalog prijavljen (pregledač i sistem, npr. „Chrome na macOS-u”), sa odjavom pojedinačnog ili svih ostalih.

- Prijava, novi nalog, zaboravljena lozinka, nova lozinka iz emaila i potvrda emaila. Aplikacija je dostupna samo prijavljenima. Posle prijave vraća korisnika na stranicu koju je otvorio. Sesija se produžava sama dok se aplikacija koristi, a kad istekne, korisnik se vraća na prijavu uz poruku. Meni „Noro” prikazuje email naloga i odjavu. Dok email nije potvrđen, navigacija podseća na potvrdu i nudi novi link.

- Greške servera i potvrde radnji prikazuju se na jednom mestu, pri dnu ekrana. Greška ostaje dok je korisnik ne zatvori. Greške unosa stoje uz polje na koje se odnose, a fokus prelazi na prvo takvo polje.

- U detaljima probne parcele moguće je nacrtati ili izmeniti granicu, proveriti približnu površinu i poništiti korake. Potvrđene izmene traju do osvežavanja stranice.

- Mapa sada zauzima ceo radni prostor. Lista parcela i detalji mogu se sklopiti, a na telefonu se otvaraju pri dnu ekrana. Vremenska traka menja prikaz probnih zona i upozorenja do izabranog datuma.

- Mapa parcela pokazuje probne granice i zone promena. Podržava izbor parcele na mapi, zumiranje, centriranje, pregled svih parcela i opcionu OpenStreetMap podlogu. Bez WebGL-a dostupna je statična skica.

- Na `/app` dostupan je radni prostor sa probnim parcelama i upozorenjima. Parcele se mogu pretražiti po nazivu, mestu i tipu. Paleta komandi otvara parcelu, a detalji i upozorenja povezuju se direktnim linkovima. Izbor teme ostaje sačuvan pri prelasku između aplikacije i kataloga tokom posete.

- Katalog dizajn sistema ima bočnu navigaciju, mobilni meni, 45 primera i stranicu za poređenje stanja kontrola. Dodati su podeljeni i bočni panel, traka alata, lokalni izbor fajla, klizač i poruke uz sadržaj. Paleta komandi otvara stranice po nazivu. Pregled, primeri i tokeni učitavaju se na zahtev.

- U pregledu promena moguće je izabrati jedan dan ili period i listati rezultate po tri reda. Traka prikazuje položaj u rezultatima ili učitavanje. Galerija ima 57 uzoraka tokena, uključujući veličine, senke i kretanje.

- Promene na parceli mogu se filtrirati po više lokacija i sortirati po vrsti ili lokaciji. Dugme za pomoć objašnjava filtere. Desni klik na „Gornju livadu” otvara meni akcija. Galerija sada ima 41 uzorak tokena.

- Paleta komandi (Ctrl + K ili ⌘ + K) otvara kartice i pokreće akcije za parcelu. Putanja prati aktivnu karticu. Uputstva su u sklopivim odeljcima, a izbor sloja karte prikazuje se u segmentima. Galerija ima 39 uzoraka tokena.

- U pregledu komponenti „Gornja livada” prikazuje oznake stanja i kratku potvrdu posle izbora akcije. Prekidač „Prikaži učitavanje” prikazuje privremene redove bez gubitka izabranog filtera. Galerija sada ima 37 uzoraka tokena.

- Primer „Gornja livada” dobio je meni za dodavanje u omiljene i pauziranje praćenja. Dugmad menija i kopiranja tokena prikazuju naziv radnje pri fokusu tastature i prelasku pokazivačem.

- U kartici „Tokeni” moguće je pretražiti uzorke i kopirati CSS izraz uz svaki od njih.

- Kartica „Tokeni” prikazuje tipografiju, razmake, radijuse i boje interaktivnih stanja u obe teme.

- Kartice „Komponente” i „Tokeni” omogućavaju direktan prelazak između interaktivnih primera i palete dizajn sistema.

- Birači teme i vrste promene koriste zajedničku Angular Aria listu sa označenom trenutnom vrednošću u svetloj i tamnoj temi.

- Filter vrste promene u dizajn sistemu odmah sužava primer liste i prikazuje poruku kada nema rezultata.

- Poruka uz naziv parcele objašnjava kako ispraviti prazan unos u primeru praćenja.

- Primer izbora sloja karte sa radio grupom i dijalogom za potvrdu u dizajn sistemu.

- Interaktivni primer osnovnih kontrola dizajn sistema u veb aplikaciji.

- Plan proizvoda, licenca i osnovna dokumentacija repozitorijuma (11. 12. 2026).
