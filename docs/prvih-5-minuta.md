# Prvih 5 minuta novog korisnika

Status: **napravljeno osim satelitske podloge**, 22. 12. 2026. Tok je proveren sa lokalnim API-jem i veštačkim rezultatom pregleda; proba sa pravim snimcima i sa pet ljudi tek sledi. Vlasnik proizvoda je izbor toka prepustio timu, pa se radi po njemu. Gotove ekrane gleda vlasnik pre objave. Ranije promene i vrste zemljišta su odlučene (`odluke/0018-ranije-promene-i-pregled-parcele.md`).

Dokument određuje tok, sadržaj i stanja ekrana. Izgled (boje, tipografija, ilustracije) određuje redizajn. Tekstovi su predlog i smeju da se doteraju, ali tvrdnje u njima ne smeju da postanu jače.

## Cilj

Čovek koji ima šumu, a nema datoteku od geometra, za pet minuta sam:

1. nađe svoju šumu na satelitskoj slici i nacrta je,
2. vidi da je Noro počeo da pregleda snimke baš njegove parcele,
3. zna kada i kako će mu se Noro javiti, i šta ne može da vidi.

## Od čega se krenulo

Nalazi iz prolaska sa novim nalogom 22. 12. 2026, pre izmena. Rešeni su svi osim 2 (ulična mapa je sada podrazumevana, satelitska podloga još ne postoji) i 7 (pravila su ista, a aplikacija upozorava za sve osim šume).

| # | Nalaz | Posledica |
| --- | --- | --- |
| 1 | Prva parcela može da se doda samo iz datoteke (KML, KMZ, GeoJSON, shapefile). „Nemam datoteku” upućuje na geometra | Ko nema datoteku, tu staje. Crtanje je u planu za MVP, a server ga već prima (`POST /parcels`) |
| 2 | Mapa nema satelitsku podlogu. Podrazumevano je poligon na praznoj mreži; ulična mapa je skrivena u „Slojevi” | Korisnik ne prepoznaje svoju šumu i ne može da proveri granicu |
| 3 | Pre potvrde emaila važi Besplatno (10 ha). Parcela od 15,5 ha dobija samo „Ne staje u paket” | Nigde ne piše da potvrda emaila otvara 50 ha i 30 dana probe |
| 4 | Odmah posle čuvanja piše „Aktivno” i „Nema zabeleženih upozorenja” | Zvuči kao da je parcela pregledana i mirna, a nijedan snimak još nije pogledan |
| 5 | Nova parcela čeka raspored koji radi jednom na sat | Prvi rezultat ne može da stigne dok je korisnik tu |
| 6 | Server preuzima snimke od 1. januara pre dve godine, a promene pre dodavanja parcele odbacuje | Ono što bi prvo zanimalo vlasnika izračunamo i ne pokažemo |
| 7 | Detektor ne gleda vrstu zemljišta, a pravila su proverena na šumi | Žetva ili košenje na njivi i livadi može da izgleda kao seča |

## Tok

```
Registracija → Nađi mesto → Nacrtaj → Ime i vrsta → Prvi pregled → Rezultat
                    └── ili: uvezi datoteku ──┘
```

Registracija ostaje prva. Crtanje pre registracije je moguće kasnije sa istim ekranom, kad bude poseta na kojima može da se izmeri da li pomaže.

### 1. Registracija

- Naslov: **Prati svoju šumu iz satelita**
- Tekst: „Nacrtaj parcelu, a mi ti javimo kad se na njoj nešto promeni. Prvih 30 dana je besplatno, bez kartice.”
- Polja ostaju: ime, email, lozinka. Dugme: **Napravi nalog**.
- Dalje vodi pravo na mapu, ne na prazan spisak.

### 2. Nađi mesto

Satelitska mapa Srbije preko celog ekrana. Jedno polje i jedna radnja.

- Naslov: **Gde je tvoja parcela?**
- Polje: „Selo, potes ili koordinate”. Pored: **Moja lokacija** (samo na klik).
- Sporedno: „Imam datoteku od geometra” → postojeći uvoz.
- Kad je mapa dovoljno blizu da se vide međe: dugme **Počni crtanje**. Pre toga: „Približi mapu dok ne prepoznaš svoju parcelu.”
- Mesto nije nađeno: „Nismo našli to mesto. Probaj susedno selo ili pomeri mapu.”

### 3. Nacrtaj

Koristi postojeću logiku granice (`BoundaryDraft`); novo je da počinje bez tačaka.

- Uputstvo se menja sa stanjem:
  - 0 tačaka: „Klikni na jedan ugao parcele.”
  - 1–2: „Nastavi redom po ivici.”
  - 3 i više: „Klikni na prvu tačku da zatvoriš granicu.”
- Površina uživo: „oko 6,8 ha”.
- Radnje: **Poništi**, **Kreni ispočetka**, **Gotovo**. Tačke mogu da se prevlače.
- Linije se seku: „Granica prelazi preko sebe. Pomeri označenu tačku.”
- Mala ili uska parcela (`monitoring_limited`): „Parcela je mala za satelit. Videćemo samo promenu na celoj parceli, ne na njenom delu.”
- Uz mapu: „Granica služi samo za praćenje i ne mora da bude precizna kao u katastru.”

### 4. Ime i vrsta

- Naslov: **Kako je zoveš?** Predlog imena: „Šuma, Užice” (mesto dolazi iz API-ja tek posle čuvanja, pa je predlog bez mesta dok ga nema).
- Vrsta: šuma, voćnjak, njiva, livada, plac.
- Za sve osim šume: „Upozorenja su proverena na šumi. Na njivi i livadi žetva ili košenje mogu da izgledaju kao promena.”
- Dugme: **Prati ovu parcelu**.

Kad parcela ne staje u paket:

- email nije potvrđen: „Parcela ima 15,5 ha, a bez potvrđenog emaila možeš da pratiš do 10 ha. Potvrdi email i dobijaš 30 dana paketa Čuvar, do 50 ha.” Radnje: **Pošalji link ponovo**, **Potvrdio sam**. Nacrt ostaje sačuvan u pregledaču.
- email je potvrđen: šta paket pokriva i **Pogledaj pakete**.

### 5. Prvi pregled

Isti ekran koji korisnik gleda i kasnije: mapa sa parcelom i kartica stanja.

| Stanje | Naslov | Tekst |
| --- | --- | --- |
| Čeka ili radi | **Pregledamo tvoju parcelu** | „Preuzimamo satelitske snimke od januara 2024. Ne moraš da čekaš, javićemo ti emailom.” |
| Kasni | **Prvi pregled još traje** | „Snimci kasne. Parcela je sačuvana i pregled se nastavlja sam.” |
| Gotovo, bez promene | **Nismo našli veću promenu** | „Pregledali smo 143 snimka, poslednji od 18. decembra. Ne vidimo pojedinačna stabla ni male proredne seče.” |
| Gotovo, ranija promena | **Našli smo raniju promenu** | „Između 3. i 13. avgusta 2025. na parceli je nestao deo rastinja. Da li znaš za to?” Radnje: **Moja seča**, **Nisam znao**, **Nije tačno** |
| Nedovoljno snimaka | **Još nema dovoljno snimaka** | „Oblaci su zaklonili parcelu. Javićemo kad budemo imali dovoljno za poređenje.” |

Pravila:

- „Nema upozorenja” ne sme da piše dok prvi pregled nije završen.
- Broj snimaka i datumi dolaze iz merenja, nikad iz teksta. Ne prikazuje se procenat napretka koji ne znamo.
- Prva godina istorije služi za poređenje, pa se tvrdi samo za godine posle nje.
- Raniju promenu ne šaljemo kao upozorenje i ne brojimo je u nepročitana.

Ispod rezultata, tri reda:

- **Kad se javljamo:** „Nove snimke gledamo na 3 dana. Upozorenje obično stiže nekoliko dana posle promene, ne istog trenutka.” (iz `PlanStatus.monitoring`)
- **Kako:** „Emailom na petar@example.com.” Ako nije potvrđen: „Potvrdi email, inače ne možemo da ti javimo.” i dugme.
- **Izvor:** „Sadrži izmenjene Copernicus Sentinel podatke 2026.”

### 6. Povratak

- Email „Prvi pregled je gotov” vodi na parcelu. Šalje se samo potvrđenoj adresi, jednom po nalogu.
- Posle potvrde emaila korisnik se vraća na svoju parcelu ili nacrt, uz: „Email je potvrđen. Čuvar je uključen do 21. januara.”

## Telefon

Tok mora da radi u pregledaču telefona od 360 px. Mapa je preko celog ekrana, uputstvo i radnje su u donjoj traci, a tačka se postavlja nišanom u sredini ekrana i dugmetom **Dodaj tačku**, jer prst zaklanja mesto.

## Šta treba napraviti

| Deo | Gde |
| --- | --- |
| Satelitska podloga | izvor je odlučen (Copernicus), izrada nije počela: `satelitska-podloga.md` |
| Pretraga mesta | urađeno: `GET /places`, naselja iz OpenStreetMap-a |
| Početak pregleda odmah posle čuvanja, bez čekanja rasporeda | urađeno; najviše tri parcele na sat po nalogu, ostale uzima raspored |
| Stanje prvog pregleda, broj snimaka i ranije promene u ugovoru | urađeno: `GET /parcels/{parcelId}/check` |
| Email „Prvi pregled je gotov” | urađeno; link je `/parcels?id={id}` |
| Ekrani 2–5, čuvanje nacrta, povratak posle potvrde emaila | urađeno |

Razvoj i testovi koriste lažan izvor snimaka. Pravo preuzimanje sa Copernicusa ne počinje bez posebnog odobrenja.

## Kako znamo da radi

- Osoba koja ne zna za projekat, bez pomoći, stigne od registracije do sačuvane parcele za manje od 5 minuta. Probati sa pet ljudi, bar dvoje na telefonu.
- Posle toga ume da odgovori: šta Noro prati, kada će se javiti i šta ne vidi.

## Odluke

1. **Ranije promene:** odlučeno 22. 12. 2026, pokazuju se u prvom pregledu kao pitanje, bez slanja upozorenja.
2. **Vrsta zemljišta:** odlučeno 22. 12. 2026, primaju se sve, uz upozorenje za sve osim šume.
3. **Satelitska podloga:** odlučeno 22. 12. 2026, od besplatnih Copernicus snimaka. Način izrade je otvoren (`satelitska-podloga.md`).

## Nije provereno

- Koliko traje prvi pregled jedne parcele. Meri se u probi sa oko 10 parcela u januaru.
- Koliko je ranijih promena lažno. Učestalost iz faze 0 važi za praćenje, a ne za ovaj prikaz.
- Kvalitet i starost satelitske podloge nad šumama u Srbiji.
