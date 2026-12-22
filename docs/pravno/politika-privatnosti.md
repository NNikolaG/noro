# Politika privatnosti za Noro

> **Nacrt, nije konačan tekst.** Napisan je prema onome što kod Noro-a radi 18. 12. 2026. (main, commit 29f54b8). Pre prvih korisnika koji plaćaju treba da ga pregleda advokat i da se popune polja u uglastim zagradama `[...]`. Kad se kod promeni tako da obrađuje nove podatke ili koristi novu firmu, menja se i ova politika.

Važi od: [DATUM OBJAVE]
Verzija: 0.1 (nacrt)

## 1. Ko smo i kako da nas kontaktiraš

Rukovalac tvojim podacima o ličnosti je:

- [NAZIV: ime i prezime preduzetnika sa nazivom radnje, ili naziv društva]
- [PRAVNA FORMA: preduzetnik ili doo]
- [ADRESA SEDIŠTA]
- Matični broj: [MB], PIB: [PIB]
- Email za pitanja o privatnosti: [EMAIL ZA PRIVATNOST, npr. privatnost@...]

U ovoj politici "Noro", "mi" i "nas" označavaju tog rukovaoca. "Ti" si osoba koja koristi Noro na vebu ili u mobilnoj aplikaciji.

Nismo dužni da imenujemo lice za zaštitu podataka o ličnosti, jer naša osnovna delatnost nije praćenje ljudi niti obrada posebnih vrsta podataka u velikom obimu. Za sva pitanja piši na gornju adresu.

[EU PREDSTAVNIK: ako se odlučimo da imenujemo predstavnika u EU po članu 27 GDPR-a, ovde idu njegovo ime i kontakt. Vidi otvoreno pitanje u docs/pravno/README.md.]

## 2. Na koje propise se oslanjamo

- Zakon o zaštiti podataka o ličnosti Republike Srbije ("Službeni glasnik RS", br. 87/2018), u daljem tekstu ZZPL.
- Opšta uredba o zaštiti podataka EU 2016/679 (GDPR), za korisnike u Evropskoj uniji i Evropskom ekonomskom prostoru, jer Noro nudimo i njima (na primer dijaspori koja ima imanje u Srbiji).
- Zakon o elektronskim komunikacijama Republike Srbije, za ono što aplikacija čuva u tvom pregledaču.

## 3. Šta je Noro

Noro prati parcele koje sam uneseš (šume, voćnjake, njive, livade, placeve) pomoću besplatnih satelitskih snimaka programa Copernicus (Sentinel-1 i Sentinel-2) i javlja ti kad se na parceli nešto promeni, na primer seča, požar ili gubitak vegetacije. Satelitski snimci imaju rezoluciju od 10 metara ili grublju, pa na njima nije moguće prepoznati ljude, vozila ni tablice. Noro ne prati ljude.

## 4. Koje podatke obrađujemo, zašto i na kom osnovu

| Podaci | Odakle | Zašto | Pravni osnov |
| --- | --- | --- | --- |
| **Nalog:** ime, email adresa, lozinka (čuvamo samo heš, nikad samu lozinku), da li je email potvrđen, datum otvaranja naloga | Od tebe pri registraciji | Otvaranje i vođenje naloga, prijava, slanje poruka o nalogu | Izvršenje ugovora (ZZPL čl. 12 st. 1 tač. 2; GDPR čl. 6(1)(b)) |
| **Sesije:** vrsta klijenta (veb, iOS, Android), naziv uređaja izveden iz pregledača i sistema (npr. "Chrome na macOS-u"), vreme prijave i poslednjeg korišćenja, heš tokena za pristup | Iz tvog pregledača ili aplikacije pri prijavi | Da ostaneš prijavljen, da vidiš i odjaviš svoje uređaje, da otkrijemo krađu sesije | Izvršenje ugovora; legitimni interes za bezbednost naloga (čl. 12 st. 1 tač. 6; GDPR čl. 6(1)(f)) |
| **IP adresa** | Iz zahteva pri registraciji, prijavi, potvrdi emaila i promeni lozinke | Ograničenje broja pokušaja (zaštita od pogađanja lozinke i zloupotrebe). IP adresu ne upisujemo u bazu, nego samo kao privremeni brojač | Legitimni interes za bezbednost |
| **Linkovi iz emaila:** heš jednokratnog linka i adresa na koju je poslat (potvrda emaila, nova lozinka, promena emaila) | Nastaju kad zatražiš radnju | Da link radi samo jednom i samo za tebe | Izvršenje ugovora |
| **Parcele:** naziv, vrsta zemljišta, granice (koordinate), površina, mesto (opština iz OpenStreetMap granica), da li je praćenje uključeno | Od tebe: crtanjem na mapi ili otpremanjem KML, KMZ, GeoJSON ili zipovanog shapefile fajla. Fajl ne čuvamo, samo granice koje izabereš | Praćenje parcela, što je osnovna usluga | Izvršenje ugovora |
| **Satelitska merenja po parceli:** za svaki snimak statistika indeksa (NDVI, NBR, radar VV i VH), udeo upotrebljivih piksela i slično | Računa ih Copernicus Data Space Ecosystem po granicama tvoje parcele | Otkrivanje promena | Izvršenje ugovora |
| **Upozorenja:** vrsta i vreme promene, zona promene na parceli, da li je promena moguća, potvrđena ili odbačena, i tvoj odgovor ("Tačno", "Lažna uzbuna" ili "Moja seča"; za moguću promenu "Da", "Ne" ili "Moja seča") ako ga daš | Nastaju u Noro-u; odgovor daješ ti | Da te obavestimo o promeni; tvoj odgovor koristimo i da merimo i poboljšavamo tačnost otkrivanja | Izvršenje ugovora; za poboljšanje otkrivanja legitimni interes |
| **Paket i pretplata:** koji paket imaš, odakle je (probni period, ručno dodeljen, Paddle, kasnije App Store i Google Play), od kad do kad važi, stanje (aktivna, otkazana, istekla, vraćen novac), broj pretplate kod prodavca | Iz Noro-a i iz obaveštenja koja šalje prodavac (Paddle) | Da znamo šta ti pripada i koliko parcela možemo da pratimo | Izvršenje ugovora |
| **Obaveštenja prodavca o plaćanju:** neizmenjen zapis događaja koji Paddle šalje (pretplata, obnova, otkazivanje, povraćaj novca). Može da sadrži broj kupca kod Paddle-a, zemlju, iznose, valutu i tvoj Noro identifikator | Od Paddle-a | Da tačno vodimo pretplatu, da ispravimo greške i rešimo sporove, knjigovodstvo | Izvršenje ugovora; zakonska obaveza (čl. 12 st. 1 tač. 3; GDPR čl. 6(1)(c)); legitimni interes za rešavanje sporova |
| **Poruke koje nam pošalješ** (email, odgovor na naše poruke) | Od tebe | Da ti odgovorimo | Legitimni interes; izvršenje ugovora |
| **Zapis pristupa administratora:** ko je od nas otvorio podatke korisnika ili pretplate i kada | Nastaje u Noro-u | Kontrola da se podacima pristupa samo kad treba | Legitimni interes za bezbednost i odgovornost |

Ne obrađujemo posebne vrste podataka (zdravlje, verska ili politička uverenja i slično) i ne donosimo odluke koje proizvode pravno dejstvo na tebe samo automatskom obradom. Automatsko otkrivanje promene na parceli služi tome da ti javi šta se desilo; ono ne odlučuje ništa o tebi.

**Podaci o plaćanju.** Broj kartice, adresu za račun i slične podatke unosiš direktno kod Paddle-a. Mi ih ne vidimo i ne čuvamo. Vidi tačku 6.

**Šta ne radimo.** Ne prodajemo tvoje podatke. Ne koristimo ih za oglase. Ne pratimo te po drugim sajtovima. U Noro-u trenutno nema alata za analitiku posećenosti ni oglasnih kolačića.

## 5. Mejlovi koje ti šaljemo

Šaljemo samo poruke koje su deo usluge: potvrda emaila, link za novu lozinku, potvrda promene emaila i obaveštenje na staru adresu, obaveštenje da je nalog obrisan, podsetnik da probni period uskoro ističe, obaveštenje da je praćenje nekih parcela pauzirano jer je paket istekao, i upozorenje o potvrđenoj promeni na parceli. Ne šaljemo reklamne poruke. Ako ih budemo slali, tražićemo tvoju saglasnost unapred i svaka poruka će imati link za odjavu.

## 6. Ko još dobija tvoje podatke

Podatke ne dajemo nikome osim firmama ispod, i samo onoliko koliko im treba.

**Obrađivači** (rade za nas, po našim uputstvima i po ugovoru o obradi):

| Ko | Šta dobija | Zašto | Gde |
| --- | --- | --- | --- |
| [Oracle Corporation / Oracle Cloud Infrastructure] | Sve podatke iz baze, jer na njegovim serverima radi Noro | Hosting servera i baze | [REGION, npr. EU (Frankfurt)] |
| [SERVIS ZA SLANJE EMAILA, još nije izabran] | Ime, email adresa i sadržaj poruke | Isporuka mejlova iz tačke 5 | [ZEMLJA] |
| [SERVIS ZA REZERVNE KOPIJE, ako je drugi od hostinga] | Šifrovana kopija baze | Rezervna kopija | [ZEMLJA] |
| Copernicus Data Space Ecosystem (operateri za Evropsku komisiju i ESA) | Samo granice parcele (koordinate) i period snimaka, bez tvog imena, emaila ili broja naloga | Računanje satelitskih merenja za parcelu | EU |

**Samostalni rukovaoci** (sami odlučuju o podacima i za njih važe njihove politike):

- **Paddle** (Paddle.com Market Limited, London, Ujedinjeno Kraljevstvo, i povezana društva). Na vebu pretplatu prodaje Paddle u svoje ime, kao zvanični prodavac (merchant of record). Kad otvoriš ekran Paket sa ponudom, tvoj pregledač učitava cene sa Paddle-ovih servera, pa Paddle tada dobija tvoju IP adresu i podatke o pregledaču, i kad ništa ne kupiš. Kad izabereš paket, Noro šalje Paddle-u tvoju email adresu i tvoj Noro identifikator, da bi pretplata bila vezana za pravi nalog. Paddle zatim od tebe prikuplja podatke za plaćanje i račun, obračunava porez, izdaje račun i obrađuje povraćaje. Za to važi Paddle-ova politika privatnosti: https://www.paddle.com/legal/privacy. Paddle-ov prozor za plaćanje učitava se sa Paddle-ovih servera i može da koristi svoje kolačiće.
- **Esri** (Environmental Systems Research Institute, Inc., Sjedinjene Američke Države). Satelitska slika na mapi u veb aplikaciji učitava se direktno sa Esri servera, pa oni vide tvoju IP adresu, pregledač i koji deo mape gledaš. Tvoje ime, email i granice parcele im ne šaljemo. Za to važi njihova politika: https://www.esri.com/en-us/privacy/overview.
- **OpenStreetMap Foundation** (Ujedinjeno Kraljevstvo). Ulična podloga mape u veb aplikaciji učitava se direktno sa servera OpenStreetMap-a, pa oni vide tvoju IP adresu, pregledač i koji deo mape gledaš, kao pri svakom učitavanju slike sa interneta. Za to važi njihova politika: https://osmfoundation.org/wiki/Privacy_Policy.
- **Apple i Google**, kad počnemo da prodajemo pretplate u mobilnim aplikacijama: kupovinu obrađuje App Store ili Google Play po svojim pravilima, a mi dobijamo samo podatke o pretplati iz tačke 4.

**Državni organi.** Podatke dajemo sudu, policiji ili drugom organu samo kad nas na to obavezuje zakon i samo u obimu u kom to zakon traži.

**Promena vlasnika.** Ako se Noro proda ili prenese na drugo lice, podaci prelaze na novog vlasnika pod istim uslovima, a o tome te obaveštavamo unapred.

## 7. Prenos podataka iz Srbije i EU

Noro vodimo iz Srbije. Podaci se čuvaju na serverima u [REGION HOSTINGA]. Kad podaci idu u drugu zemlju:

- **Države članice EU i EEP i Ujedinjeno Kraljevstvo:** po ZZPL-u (čl. 64) smatra se da obezbeđuju primereni nivo zaštite, kao članice Konvencije Saveta Evrope 108. Evropska komisija je takođe donela odluku o primerenosti za Ujedinjeno Kraljevstvo.
- **Srbija, za korisnike iz EU:** Evropska komisija nije donela odluku o primerenosti za Srbiju. Prenos tvojih podataka nama u Srbiju je neophodan da bismo ti pružili uslugu koju si zatražio, a štitimo ih na nivou koji traži GDPR. [ADVOKAT: potvrditi osnov za prenos iz EU, npr. čl. 49(1)(b) GDPR ili standardne ugovorne klauzule.]
- **SAD ili druge zemlje:** ako neki obrađivač iz tačke 6 obrađuje podatke tamo, koristimo standardne ugovorne klauzule ili drugi osnov koji zakon dozvoljava. [POPUNITI kad se izaberu servis za email i rezervne kopije.]

## 8. Koliko dugo čuvamo podatke

| Podaci | Koliko |
| --- | --- |
| Nalog, parcele, merenja, upozorenja, pretplate | Dok imaš nalog. Kad obrišeš nalog, brišu se odmah (vidi tačku 9) |
| Prijavljena sesija | Ističe posle 60 dana nekorišćenja, a najkasnije godinu dana od prijave. Završena sesija se briše 30 dana posle završetka |
| Linkovi iz emaila | Ističu brzo; zapis se briše 30 dana posle isteka |
| IP adresa u brojaču pokušaja | Najduže sat vremena |
| Obaveštenja prodavca o plaćanju (Paddle) | Dok traju zakonski rokovi za knjigovodstvene isprave i rok za eventualne sporove, najduže [BROJ] godina. [KNJIGOVOĐA: potvrditi rok po Zakonu o računovodstvu.] Ostaju i posle brisanja naloga, jer se odnose na promet koji smo dužni da evidentiramo |
| Zapis pristupa administratora | [ROK, predlog: 2 godine] |
| Rezervne kopije baze | Najduže [BROJ, predlog: 30] dana; posle toga se preko njih prepisuje nova kopija |
| Prepiska sa tobom | Dok traje razlog za nju, najduže [BROJ, predlog: 2] godine posle poslednje poruke |

## 9. Tvoja prava i kako ih ostvaruješ

Imaš pravo:

1. **Da znaš i dobiješ kopiju** podataka koje obrađujemo (pravo na pristup).
2. **Da ispraviš** netačne podatke.
3. **Da obrišeš** podatke ("pravo na zaborav").
4. **Na prenosivost:** da dobiješ podatke u uobičajenom mašinski čitljivom formatu.
5. **Da ograničiš** obradu, na primer dok proveravamo da li su podaci tačni.
6. **Na prigovor** obradi koja se zasniva na legitimnom interesu. Tada prestajemo, osim ako postoje jači opravdani razlozi ili ako nam podaci trebaju za pravni zahtev.
7. **Da povučeš saglasnost**, ako smo te za nešto tražili saglasnost. Povlačenje ne utiče na ono što je urađeno pre toga.
8. **Na pritužbu nadzornom organu.** U Srbiji je to Poverenik za informacije od javnog značaja i zaštitu podataka o ličnosti, Bulevar kralja Aleksandra 15, 11120 Beograd, www.poverenik.rs. Ako živiš u EU, možeš se obratiti i nadzornom organu u svojoj zemlji.

Većinu ovoga možeš sam, u aplikaciji:

- **Pristup i prenosivost:** Podešavanja > Nalog > Tvoji podaci > **Preuzmi moje podatke**. Dobijaš JSON fajl sa podacima naloga, paketom, aktivnim sesijama, parcelama sa granicama i upozorenjima.
- **Ispravka:** ime, email i lozinku menjaš u Podešavanja > Nalog; parcele menjaš na mapi.
- **Brisanje:** Podešavanja > Nalog > Brisanje naloga > **Trajno obriši nalog**, uz lozinku. Nalog, parcele, merenja, upozorenja, sesije i pretplate brišu se odmah i ne mogu da se vrate. Na email dobijaš potvrdu. Iz rezervnih kopija nestaju kad kopije isteknu (tačka 8). Obaveštenja prodavca o plaćanju ostaju koliko zakon traži. **Brisanje naloga ne otkazuje plaćenu pretplatu kod Paddle-a**; otkaži je pre brisanja preko linka iz Paddle-ovog mejla o kupovini ili nam piši.
- **Odjava uređaja:** Podešavanja > Nalog > Uređaji; možeš da odjaviš pojedinačan uređaj ili **Odjavi sve ostale uređaje**.

Za sve ostalo piši na [EMAIL ZA PRIVATNOST]. Odgovaramo bez odlaganja, a najkasnije u roku od 30 dana. Taj rok možemo produžiti za još 60 dana kad je zahtev složen, i tada ti javljamo zašto. Ako ne možemo da utvrdimo da zahtev šalješ ti, tražićemo da nam pišeš sa email adrese naloga. Ostvarivanje prava je besplatno, osim ako su zahtevi očigledno neosnovani ili preterani.

## 10. Kako štitimo podatke

- Sav saobraćaj ide šifrovano (HTTPS).
- Lozinke čuvamo kao heš (bcrypt), a tokene za prijavu i linkove iz emaila samo kao heš, pa ni neko ko dođe do baze ne može da ih upotrebi.
- Na vebu je prijava u kolačićima koji su nedostupni skriptama (HttpOnly), vezani za naš domen i šalju se samo preko HTTPS-a. Token za pristup važi 15 minuta i obnavlja se; ponovna upotreba starog tokena gasi sesiju.
- Ograničavamo broj pokušaja prijave i drugih osetljivih radnji.
- Promena lozinke odjavljuje druge uređaje, a promena emaila traži potvrdu na novoj adresi i obaveštava staru.
- Brisanje naloga traži lozinku.
- Podacima korisnika pristupa samo administrator sa izričitom dozvolom za tu vrstu podataka, i svaki takav pristup se beleži.
- Obaveštenja Paddle-a primamo samo ako nose ispravan potpis.
- Ključevi i lozinke servisa nisu u kodu nego u podešavanjima servera.

Nijedan sistem nije potpuno bezbedan. Ako dođe do povrede podataka koja može da ugrozi tvoja prava, obavestićemo Poverenika u roku od 72 sata od saznanja, a tebe bez nepotrebnog odlaganja kad to zakon traži.

## 11. Šta Noro čuva u tvom pregledaču

Veb aplikacija koristi samo ono što je neophodno za rad ili što si sam izabrao:

| Naziv | Vrsta | Čemu služi | Koliko traje |
| --- | --- | --- | --- |
| `__Host-noro_access` | Kolačić, HttpOnly | Prijava: kratkotrajni token za pristup | Do isteka tokena (15 minuta) ili odjave |
| `__Host-noro_refresh` | Kolačić, HttpOnly | Prijava: obnova pristupa bez ponovnog unosa lozinke | Do isteka sesije ili odjave |
| `noro-theme` | Lokalno skladište | Svetla ili tamna tema koju si izabrao | Dok ga ne obrišeš u pregledaču |
| `noro-parcel-draft` | Lokalno skladište | Nacrt nove parcele (granica, ime i vrsta zemljišta), da ga ne izgubiš dok potvrđuješ email ili ako zatvoriš stranicu | Dok ne sačuvaš parcelu, obrišeš nacrt, odjaviš se ili obrišeš nalog |
| širine panela | Lokalno skladište | Širine spiska parcela i panela sa detaljima koje si podesio | Dok je ne obrišeš u pregledaču |

Ovo je neophodno za uslugu koju si zatražio ili čuva tvoj izbor, pa za to ne tražimo posebnu saglasnost. Nemamo kolačiće za analitiku ni oglase. Paddle-ov kod se učitava kad otvoriš ekran Paket sa ponudom, a njegov prozor za plaćanje može da postavi svoje kolačiće. Podloga mape se učitava sa Esri i OpenStreetMap servera (tačka 6). Ako jednom uvedemo analitiku ili druge kolačiće koji nisu neophodni, prvo ćemo tražiti tvoju saglasnost.

## 12. Deca

Noro je namenjen punoletnim osobama. Ne otvaramo svesno naloge licima mlađim od 18 godina. Ako saznamo da nalog pripada maloletniku, obrisaćemo ga. Roditelj ili staratelj koji misli da je dete otvorilo nalog može da nam piše na [EMAIL ZA PRIVATNOST].

## 13. Izmene ove politike

Politiku menjamo kad Noro počne da obrađuje nove podatke, kad uvede novu firmu iz tačke 6 ili kad se promene propisi. Datum i verziju menjamo na vrhu. O važnim izmenama obaveštavamo te mejlom ili u aplikaciji pre nego što počnu da važe. Prethodne verzije čuvamo i šaljemo na zahtev.
