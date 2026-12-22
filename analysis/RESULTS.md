# Faza 0: rezultat

Stanje 17. 12. 2026. Ponavljanje: `uv run python -m noro_analysis.parcels` (parcele veće od promene), `uv run python -m noro_analysis.s2`, `uv run python -m noro_analysis.s1`, pa `uv run python -m noro_analysis.evaluate`.

## Na čemu je provereno

96 slučajeva sa granicom koja nije nacrtana sa Sentinel-2 (`cases/`):

| Grupa | Slučajeva | Izvor granice i datuma |
| --- | --- | --- |
| Požari avgusta 2026. (Maglič, Deliblato, Gabrovnica, Lukovo) | 36 (4 konačne granice, 32 dnevna prirasta) | Copernicus EMS EMSR914, snimci visoke rezolucije sa datumom |
| Gubitak šume 2018–2025, po 10 u razredu 0,1–0,3 ha, 0,3–1 ha, 1–5 ha, 5+ ha | 40 | Hansen Global Forest Change (Landsat), poznata samo godina |
| Mirne šume bez gubitka 2001–2025 | 20 | Hansen |
| Parcele veće od promene: isti gubici sa okolnom šumom, seča je 30% ili 10% parcele, i mirne šume proširene na 36 ha | 77 (33 + 28 + 16) | Hansen, vidi "Seča na delu parcele" |

Za svaki slučaj su preuzete serije od dve godine pre događaja do godinu posle:
- **Sentinel-2:** percentili NDVI i NBR na parceli (p2–p90), sa udelom piksela bez oblaka. Prvih 96 slučajeva je preuzeto dva puta (~1.700 PU, pa ~1.630 PU za p2 i p5 koji su dodati kasnije), parcele ~1.450 PU.
- **Sentinel-1:** VV i VH u dB, sa korekcijom terena, posebno za uzlazni i silazni prolaz. 87.045 snimaka (174.090 merenja, VV i VH) sa parcelama; ~2.500 PU za prvih 96 slučajeva i ~1.850 PU za parcele.

## Detektor

`noro_analysis.detector.detect_parcel`, čista funkcija nad serijom merenja jedne parcele. Optika i radar rade odvojeno, svako sa svojim pravilima:

| | Optika (Sentinel-2) | Radar (Sentinel-1) |
| --- | --- | --- |
| Snimak se koristi | Bar 80% piksela bez oblaka i snega | Uvek |
| Osnovica | Medijana istog indeksa iz prethodnih godina, ±30 dana od istog datuma | Isto, posebno za uzlazni i silazni prolaz |
| Sumnjiv snimak | NDVI ili NBR padne za 0,2 ili više | VH padne za 2,5 dB ili više |
| Kada | Samo maj–septembar | Cele godine |
| Upozorenje | Dva sumnjiva snimka zaredom | Tri sumnjiva snimka zaredom, iz oba prolaza |

Optika ima i drugo pravilo, za seču na delu parcele (`PARTIAL`): gleda se razlika p5 − p50 istog snimka, koliko je donjih 5% parcele ispod njene sredine. Snimak je sumnjiv kad ta razlika padne za 0,2 ili više u odnosu na osnovicu, a upozorenje ide posle četiri takva snimka zaredom, u maju–septembru.

- Ako drugi senzor javi promenu u roku od pola godine, to je ista promena: ostaje jedno upozorenje sa prvim datumom i spiskom senzora koji su je videli.
- Posle upozorenja osnovica počinje iznova. Stanje posle seče postaje nova normala, pa ista seča ne stiže ponovo sledeće zime.
- Posle optičkog upozorenja se optički snimci ne ocenjuju dok ne prođe 365 + 30 dana od prvog sumnjivog (od 22. 12. 2026). Ranije bi prozor osnovice bio odsečen na početku, pa bi se početak maja poredio samo sa kasnijim, zelenijim danima.
  - Povod je proba nadzora: `loss-2025-0_3-1ha-10` je posle pogotka u maju 2025. dobio i upozorenje u maju 2026, a šuma se do kraja juna vratila na prošlogodišnju vrednost. Verovatno je kasno olistala.
  - Pogoci (110 od 137) i lažna upozorenja su isti kao pre. Promena sa još jednim upozorenjem posle prvog u prozoru ima 12 umesto 13; tabela ispod takva upozorenja ne broji.
  - Cena: nova promena u optici posle upozorenja može da se vidi do 30 dana kasnije.
  - Radar ne čeka. Kasno listanje ga ne vara, a čekanje bi uklonilo samo jedno ponovljeno upozorenje (`loss-2019-5-500ha-02`, januar 2020) i odložilo bi novu zimsku seču.

## Rezultat

| Grupa | Samo optika | Optika i radar | Napomena |
| --- | --- | --- | --- |
| Požar | 36 / 36 | 36 / 36 | Medijana kašnjenja 4 dana od EMS snimka, 75% za ≤ 7 dana, najviše 12; javlja ga optika |
| Gubitak 5+ ha | 9 / 10 | 9 / 10 | |
| Gubitak 1–5 ha | 10 / 10 | 10 / 10 | |
| Gubitak 0,3–1 ha | 9 / 10 | 9 / 10 | 8 / 10 bez pravila za deo parcele |
| Gubitak 0,1–0,3 ha | 6 / 10 | 7 / 10 | |
| Mirna šuma, lažna upozorenja | 0 u 40 godina nadzora | 0 u 40 godina nadzora | |

**Radar donosi raniju zimsku seču.** Sa samo optikom 29 od 33 pogođena gubitka šume javljeno je u maju ili junu. Seča u Srbiji se uglavnom radi van vegetacije, pa bi ostale čekale proleće.
- Sa radarom je 12 gubitaka javljeno između oktobra i aprila.
- Za 11 slučajeva radar je stigao 52 do 166 dana pre optike (medijana 81 dan), a optika je istu promenu potvrdila u maju ili junu.
- Sam radar slabo vidi požar: polovinu ili manje požarnih slučajeva, sa oko 19 dana kašnjenja. Zato požar ostaje na optici.

**Upozorenja pre prozora događaja** (9 u ~98 godina nadzora pre događaja). Uglavnom nisu greške:
- **Pet je verovatno prava seča koju Hansen upiše u sledeću godinu**, jer radi sa godišnjim Landsat kompozitom:
  - četiri iz kasnog leta prethodne godine, sa padom koji se ne vraća; za dve od njih radar i optika su videli istu promenu nezavisno;
  - jedno samo radarsko iz decembra pred Hansen godinu.
- **Tri su samo radarska upozorenja u decembru ili januaru**, koja optika kasnije nije potvrdila. Jedno je na zgarištu Deliblato iz decembra 2025, osam meseci pre požara. To su verovatno smrznuto tlo ili sneg, dakle lažna.
- **Jedno je samo optičko**, iz juna godinu pre Hansen godine. Ista parcela ima i pravi pogodak godinu kasnije, pa je to možda proredna seča pre čiste.

Lažni su dakle uglavnom zimski radarski snimci: 3 u ~100 godina nadzora, dok na mirnim šumama nema nijednog.

**Strogo brojano**, sa upozorenjem u prozoru Hansen godine, gubitak šume je 35 / 40 (optika sama 34 / 40). Svih pet promašenih ima upozorenje pre prozora, opisano gore i u delu "Seča na delu parcele"; sa njima je 40 / 40.

## Seča na delu parcele

Hansen poligon je tačno granica gubitka. Vlasnik prati celu parcelu, a seča često zauzme samo deo nje. Zato je oko svakog gubitka napravljena parcela u kojoj on zauzima 30% ili 10% površine (`noro_analysis.parcels`, `cases/hansen-parcels.geojson`):
- Parcela je krug oko gubitka, bez gubitka iz drugih godina koje se mere. Tako je jedina promena na parceli ona iz slučaja.
- Ne pravi se ako bi bila veća od 60 ha, ako okolina nije šuma, ili ako je gubitak okružen gubitkom iz susednih godina. Ostale su zato češće usamljene seče usred šume.
- Mirne šume su proširene sa 4 ha na kvadrat od 36 ha. Četiri su otpale, jer veći kvadrat zahvata gubitak.

Rezultat:

| Grupa | Optika, samo medijana | Optika + deo parcele (`PARTIAL`) | + radar (ceo detektor) |
| --- | --- | --- | --- |
| Seča na 30% parcele | 9 / 33 | 21 / 33 | 21 / 33 |
| Seča na 10% parcele | 3 / 28 | 16 / 28 | 18 / 28 |
| Upozorenja pre prozora na parcelama sa sečom | 2 | 8 | 10 |
| Mirna šuma 36 ha, lažna upozorenja | 0 u 32 godine | 2 u 32 godine | 2 u 32 godine |
| Prvih 96 slučajeva | vidi gore | Jedan gubitak od 0,3–1 ha više; 8 upozorenja pre prozora više; na mirnoj šumi nijedno | |

- **Medijana ne vidi seču na delu parcele.** Sa 30% parcele pogođeno je 9 od 33, sa 10% samo 3 od 28.
- **Zašto razlika, a ne sam niži percentil.** Sam p10 (tri potvrde) hvata više: 27 od 33 i 17 od 28. Ali diže i lažna upozorenja: 5 na mirnim šumama (3 na velikim, 2 na malim, gde razlika nema nijedno) i 3 više pred požarima. Lažna su u sušnom avgustu i septembru 2024. i u proleće, kad cela parcela posmeđi ili još nije olistala. Seča spusti samo donji deo parcele, a suša i doba godine pomere celu parcelu, pa se razlika p10 − p50 ne menja. Razlika p25 − p50 vidi manje seča na 10% parcele (8 od 28).
- **Dva lažna na mirnoj šumi od 36 ha.**
  - Jedno (`stable-forest-05-600m`, jun 2025) je verovatno prava promena koju Hansen nema: donji deo parcele ostaje nizak od juna do septembra.
  - Drugo (`stable-forest-19-600m`, maj 2025) se do jula oporavi, pa je verovatno kasno listanje ili mraz.
- **p5 − p50 sa četiri potvrde umesto p10 − p50 sa tri** (od 17. 12. 2026, kad je preuzet p5 i za prvih 96 slučajeva):
  - Seča na 10% parcele: 18 od 28 umesto 11 (sa radarom). Na 30% parcele 21 od 33 umesto 22.
  - Mirne šume ostaju iste: 0 lažnih na 20 malih i 2 na 16 velikih, u 72 godine nadzora.
  - Upozorenja pre prozora rastu sa 19 na 27 u ~230 godina nadzora (prvih 96 i parcele). Sva dodatna su u letu godine pre Hansen godine, na samom gubitku. Kod tri pad donjeg dela parcele ostaje i sledećeg leta (prava seča koju Hansen upiše godinu kasnije), a kod ostalih se vrati, pa su verovatno suša ili seča u nastajanju.
  - Ispitano je i p5 sa pragom 0,25 i 0,3 i p2 − p50: viši prag gubi seče na 10% parcele (10–13 od 28), a p2 diže lažna na mirnim šumama (do 6).
  - Na parceli manjoj od 2 ha seča na 10% parcele se i dalje uglavnom ne vidi.
- **Radar na parcelama malo dodaje.** Zimsku seču na 10% parcele vidi u dva slučaja koje optika promaši (`loss-2018-0_1-0_3ha-01-p10` u martu 2019, `loss-2020-0_3-1ha-06-p10` u februaru 2020). Kod `loss-2018-0_3-1ha-01` (30% i 10%) javi seču u februaru 2018, šest meseci pre optike, ali na obe parcele doda i po jedno upozorenje pre prozora, isto kao na samom gubitku. Na mirnim šumama od 36 ha radar ne dodaje lažna upozorenja.
- **Radarsko pravilo za deo parcele ne pomaže.** VH p10 − p50 i p25 − p50 (prag 2–4 dB, tri ili četiri potvrde) ne vide nijednu seču više od medijane VH, osim p10 − p50 sa 2 dB i tri potvrde: jedna seča na 30% parcele više i dve seče od 0,1–0,3 ha više (9 od 10), ali i po jedno upozorenje pre prozora više na 10% parcele i na sečama od 0,1–0,3 ha. Sa četiri potvrde ta dobit nestaje, pa je to šum na granici praga, a ne signal; `RADAR` ostaje isti.

## Zašto ova podešavanja

Za optiku je isprobano 64 kombinacije: prag 0,10–0,25; cela godina ili maj–septembar; isključivanje snimaka sa senkom; 2 ili 3 potvrde; srednja vrednost ili medijana.

| Izbor | Lažnih po godini na mirnoj šumi | Šta se dobija |
| --- | --- | --- |
| Cela godina, prag 0,2 | 0,7 | Par malih seča više, ali skoro jedna lažna uzbuna godišnje po parceli, pa ni pogocima nema verovanja. Listopadna šuma bez lišća, žutilo i sneg na ivicama izgledaju kao seča |
| Maj–septembar, prag 0,15 | 0,05 | Jedna mala seča više, dva požarna prirasta manje, uz lažne uzbune |
| **Maj–septembar, prag 0,2** | **0** | Izabrano |
| Maj–septembar, prag 0,25 | 0 | Gubi male seče |
| Van vegetacije poseban prag 0,4 | 0,05 | Samo 2 seče javljene u aprilu umesto u maju; ne isplati se |
| Tri potvrde umesto dve | 0 | Požar kasni 9 dana umesto 4 |
| Isključiti snimke sa senkom oblaka | isto | Ne pomaže: sveže zgarište Sentinel često označi kao senku |
| Niži percentil (p25, p10) umesto medijane | 0,05–0,1 | Više lažnih; pogoci slični |

Jedan optički snimak nije dovoljan, kao što plan pretpostavlja. Na Gabrovnici je senka oblaka 6. 7. 2026. spustila NDVI sa 0,87 na 0,63, i bez druge potvrde to bi bila lažna uzbuna (test u `tests/test_detector.py`).

Za radar je isprobano 30 kombinacija: VH prag 2–3,5 dB, uz VV ili bez njega, 2–4 potvrde, sam ili u istom nizu sa optikom.
- **Šum mirne šume.** Na pojedinačnom snimku VH mirne šume odstupa leti do oko 1,3 dB, a zimi do 3 dB: 2% najnižih odstupanja, po mesecima. Seča spusti VH za 3–5 dB i drži ga dole.
- **Dve potvrde nisu dovoljne.** Daju lažna upozorenja: 0,25 godišnje na mirnoj šumi, pri pragu 2 dB.
- **Četiri potvrde kasne.** Gube polovinu zimskih pogodaka.
- **VV ne pomaže.** Dodaje lažna upozorenja.
- **Optika i radar idu odvojeno.** U istom nizu radarski pad pred požar prekida optičku potvrdu, pa se gube pogoci na požarima (31–33 od 36).

## Ograničenja

1. **Parcele veće od promene su napravljene, a ne prave.** Okolina je šuma bez drugih seča, a parcela je krug. Prava parcela je često uska traka i ima i druge promene, pa će biti lošije.
2. **Pragovi su birani na istim slučajevima na kojima su ocenjeni.** Pri 96 slučajeva brojevi su procena, a ne garancija.
3. **Mirnih šuma je malo:** 20 parcela, po dve godine nadzora, i to u godinama kad je radio samo jedan Sentinel-1 satelit (2024–2025). Njive i livade (košenje, žetva, oranje) nisu ni proverene.
4. **Hansen daje samo godinu**, pa se kašnjenje za seču ne može izmeriti. Vidi se samo kada stiže upozorenje i da li ga drugi senzor potvrđuje.
5. **API računa i piksele koje granica samo dodiruje.** Statistika uključuje 0–8% piksela van Hansen poligona i do 25% van razuđenih granica požara, pa se signal malo razblaži.
6. Slučajevi iz vesti još nemaju granicu i nisu u oceni.

## Preporuka

Uslov faze 0 je ispunjen za požare i seče od 0,3 ha naviše. Većina poznatih promena je viđena, a na mirnoj šumi nije bilo lažnih upozorenja. Optika i radar zajedno pokrivaju i zimu: kad radar vidi zimsku seču, javi je medijanom 81 dan pre optike.

Za fazu 1 to znači:
1. **Upozorenje samo iz radara zimi** šalje se kao "moguća promena", a optika ga u proleće potvrdi ili obori. Lažni su uglavnom baš takvi zimski radarski signali.
2. **Seča ispod 0,3 ha** je u prozoru viđena u 7 od 10 slučajeva, ostale ranije, ali sa najslabijim signalom. Korisniku zato ostaje "moguća promena, proverite na terenu", kao u planu.
3. **Seča na trećini parcele** se vidi u dve trećine slučajeva (21 od 33), uz pravilo za deo parcele. **Seča na desetini parcele** se vidi u dve trećine (18 od 28 sa radarom), ali uz više upozorenja pre seče, pa korisniku ne treba obećavati da vidimo svaku malu seču na velikoj parceli. Poštena poruka je ona iz plana: koliko je seča velika, a ne koliko je parcela velika.
4. **Radar ne rešava seču na delu parcele.** Radar dodaje dve seče na desetini parcele (16 → 18 od 28), a radarsko pravilo za deo parcele nije bolje od šuma.
5. **Upozorenje u dva nivoa.** Posle prvog sumnjivog snimka parcela dobija tihu oznaku u aplikaciji ("moguća promena, čekamo potvrdu"), a obaveštenje ide tek posle potvrde. Upozorenje već posle jednog snimka bi na mirnim šumama dalo 67 lažnih u 72 godine (sa potvrdom 2), uz 118 umesto 110 od 137 pogođenih promena i požar za 1 dan umesto 4. Jedan snimak prevare senka oblaka, dim i sneg, a radar smrznuto tlo; prava promena ostaje i na sledećem snimku.
6. **Istorija pri prijavi parcele.** Osnovica su isto doba godine u prethodnim godinama, pa API pri prijavi parcele preuzima merenja od 1. januara pre dve godine (20–35 PU jednom po maloj parceli, optika i oba radarska prolaza). Bez toga prve godine nema upozorenja.
7. **Cena nadzora.** Ova ocena je u decembru 2026. potrošila 11.918 od 30.000 PU i 3.000 od 30.000 zahteva (tabla naloga). Koliko parcela staje u kvotu kad nadzor radi, piše u delu "Kapacitet besplatne kvote".

## Kapacitet besplatne kvote

Računato 22. 12. 2026. iz sačuvanih merenja, bez novih preuzimanja. Nalog ima 30.000 zahteva i 30.000 PU mesečno (tabla CDSE naloga, 22. 12. 2026), a računa se sa 27.000, da ostane 10% rezerve. Dokumentacija CDSE-a navodi 10.000, pa nije potvrđeno da je 30.000 trajno: sa 10.000 svi brojevi kapaciteta su tri puta manji.

API podrazumevano staje na 9.000 (`CDSE_MONTHLY_REQUESTS`, `CDSE_MONTHLY_PU`). Dok se ta granica ne podigne na 27.000, staje trećina parcela iz tabela.

**Cena snimka.** Površina okvira / (512×512 piksela), najmanje 0,01, puta broj kanala / 3, puta 2 za 32-bitni izlaz, a za radar još puta 2,5 za korekciju terena ([pravila CDSE-a](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/ProcessingUnit.html)). Za malu parcelu to je oko 0,033 PU i za optiku i za radar. Formula daje 7.633 PU za sve što je preuzeto (prvo preuzimanje optike), a izmereno je oko 7.500.

**Provera na nalogu.** Tabla pokazuje 11.918 PU za decembar pre probe nadzora, a zbir zapisanih preuzimanja je oko 9.130 (sa ponovljenom optikom). Razlika od oko 2.790 PU nije objašnjena; mogući su nezapisani probni pozivi i ponovljeni zahtevi. Proba nadzora (22. 12. 2026) je za istoriju 10 malih parcela potrošila 339 PU i 90 zahteva, oko 34 PU po parceli, u okviru procene od 20–35.

| Po maloj parceli | PU | Zahteva | Kvota pokriva |
| --- | --- | --- | --- |
| Istorija, jednom | oko 28 (20–35) | 9 | oko 960 novih parcela mesečno |
| Nadzor na 3 dana, optika i radar, mesečno | oko 3,7 | oko 31 | oko 870 parcela |
| Nadzor jednom nedeljno, samo optika, mesečno | oko 0,7 | oko 4,3 | oko 6.270 parcela |

| Nalozi | Svi na 3 dana sa radarom (API sada) | Besplatni jednom nedeljno, samo optika |
| --- | --- | --- |
| Samo besplatni, 1 parcela | oko 870 | oko 6.270 |
| Samo plaćeni, po 3 parcele | oko 290 | oko 290 |
| 80% besplatnih, 20% plaćenih | oko 620 (500 + 120) | oko 1.225 (980 + 245) |

- Nadzor ograničava broj zahteva, a istoriju PU. Ako se sve parcele prijave na početku istog meseca, staje ih oko 675.
- API svaki put ponovo traži poslednjih 6 dana, pa se isti snimak plaća oko 4 puta. To je uračunato i ne smeta dok su zahtevi uže grlo.
- Promena granice parcele ponovo plaća celu istoriju.

Pretpostavke:
- Okvir parcele je do oko 26 ha. Veća parcela troši do oko 6 puta više PU, ali isto zahteva.
- Tri parcele po plaćenom nalogu su procena.
- Broj snimaka za nadzor je iz 2026, sa samo 6 lokacija.
- Sličice, ponovljeni zahtevi i probni period (nov nalog 30 dana ima Čuvar, dakle i radar) nisu uračunati u broj naloga.
