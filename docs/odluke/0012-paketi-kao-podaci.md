# 0012: Paketi kao podaci, ograničenja iz API-ja

Datum: 12. 12. 2026.

**Kontekst:**

- Paketi (koliko parcela i hektara, koji izvori, kako često) još nisu konačni. Biraće se zajedno sa cenama, posle razgovora sa prvim kupcima.
- Isti nalog radi na vebu i u mobilnim aplikacijama.
- Pretplata može da stigne iz više izvora: procesor plaćanja na vebu, App Store, Google Play, faktura za firme i opštine.
- Ako bi ograničenja bila u kodu klijenata, svaka izmena paketa tražila bi novu verziju aplikacija u prodavnicama.

**Odluka:**

- **Paket je red u tabeli `plans`.** Ima stalni kod (`free`, `cuvar`, `imanje`), naziv, `rank` i ograničenja. `null` u ograničenju znači bez ograničenja. Tačno jedan paket je podrazumevani; njega ima korisnik bez važeće pretplate.
- **Ograničenja se menjaju novom migracijom** (`update plans set ...`), bez izmene koda. Za staru cenu ili staro ograničenje postojećim kupcima pravi se novi paket sa novim kodom, a stari ostaje njihov.
- **Pretplata je red u `subscriptions`.** Ima izvor (`manual`, `trial`, `paddle`, `app_store`, `google_play`), broj kod tog izvora (`external_id`) i period važenja.
  - Pretplate smeju da se preklapaju (kupljena na vebu i u aplikaciji, probni period uz plaćenu). Važi najbolji paket po `rank`.
  - Ko naplaćuje, taj upisuje pretplatu. Svaka integracija naplate je samo novi izvor koji upisuje u istu tabelu.
- **Cene nisu u našoj bazi.** Drži ih onaj ko naplaćuje (valuta, porez, cene po prodavnici). Kad dođe integracija, uz paket se upiše šifra proizvoda kod tog izvora.
- **Klijenti ograničenja čitaju iz API-ja** (`GET /me/plan`: paket, ograničenja, potrošnja, kraj važenja) i ne pišu ih u kod. Za izbor paketa čitaju `GET /plans`: sve pakete sa nazivom i ograničenjima, a svoju cenu vezuju za kod paketa.
- **API proverava ograničenje pri upisu**, u istoj transakciji, uz zaključan red korisnika:
  - nova parcela ili veća granica koja ne staje dobija 403 `/problems/plan-limit-exceeded`, sa porukom šta paket pokriva;
  - u potrošnju ulaze samo parcele pod nadzorom (pauzirane ne).
- **Kad pretplata istekne, ništa se ne briše.** Korisnik i dalje može da preimenuje, smanji i obriše parcele, ali ne i da doda novu ili poveća postojeću dok ne stane u paket.
- **Ručno davanje paketa:** `billing:grant --email=... --plan=cuvar [--until=YYYY-MM-DD]`. Služi za fakture, poklone i probne korisnike.

**Početne vrednosti** (predlog iz `docs/plan-proizvoda.md`, menjaju se migracijom):

| Kod | Naziv | Parcela | Hektara ukupno |
| --- | --- | --- | --- |
| `free` | Besplatno | 1 | 10 |
| `cuvar` | Čuvar | bez ograničenja | 50 |
| `imanje` | Imanje | bez ograničenja | 300 |

**Probni period (odlučeno 12. 12. 2026):**

- Potvrda emaila automatski daje probni period, jednom po nalogu.
- Probni period nudi paket čija kolona `trial_days` nije prazna: sada Čuvar, 30 dana. Paket i trajanje menjaju se migracijom.
- Počinje uz potvrdu emaila, a ne uz registraciju: tako nov email ne daje odmah nov probni period, a upozorenja ionako stižu na tu adresu.
- Pet dana pre kraja stiže jedan mejl: kad proba ističe, šta besplatan paket nastavlja da prati i gde se bira paket (odlučeno 22. 12. 2026). Ne dobija ga ko već ima pretplatu koja se obnavlja ili traje duže od probe.

**Mobilne aplikacije (odlučeno 12. 12. 2026; razrađeno odlukom 0015 od 17. 12. 2026):**

- Pretplata se kupuje i u aplikacijama (App Store, Google Play), a ne samo na vebu.
- Uvek se vezuje za nalog, pa važi svuda: na vebu, na telefonu i na drugom uređaju.
- Kad dođu aplikacije, kupovinu proverava server, ne aplikacija:
  - Apple: App Store Server API i App Store Server Notifications;
  - Google: Play Developer API i Real-time developer notifications.
- Svaka pretplata se upisuje u `subscriptions` sa izvorom `app_store` ili `google_play` i brojem transakcije u `external_id`.
- Prema Apple pravilu 3.1.3(b), aplikacija sme da pusti pretplatu kupljenu na vebu samo ako istu pretplatu nudi i kao kupovinu u aplikaciji. To se slaže sa ovom odlukom.
- Provizija prodavnica je veća nego na vebu: Paddle (veb, odluka 0016) uzima 5% + 0,50 $, Apple za male programere 15%, Google za pretplate 10% (za Srbiju proveriti datum prelaska na novu tarifu). Da li će cena u aplikaciji biti viša odlučuje se uz cenovnik.

**Šta nas košta koje pravo** (procena za odluku o paketima, 12. 12. 2026):

| Pravo | Trošak za nas | Zaključak |
| --- | --- | --- |
| Radar (Sentinel-1) | Podaci su besplatni, ali svaka scena troši zahtev iz besplatne CDSE kvote (10.000 zahteva mesečno). Radar oko dva puta poveća broj zahteva po parceli, pa kvota pokriva oko 250 parcela umesto oko 500. Kad obrada pređe na naš server, radar traži i najviše računanja (kalibracija, korekcija terena). | Stvaran trošak: samo plaćeni paketi |
| Istorija od 2017. | Jednom po parceli: oko 600 scena, procena oko 6 jedinica obrade (PU) od 10.000 mesečno. | Umeren trošak: plaćeni paketi; besplatno 12 meseci |
| Brzina obaveštenja | Svaka scena se obrađuje bez obzira na paket, pa je trošak isti. E-pošta: Resend besplatno do 3.000 mesečno, pa 20 $ za 50.000. Push je besplatan. | Nema troška; razlika je samo u vrednosti |
| PDF izveštaj | Dve sličice (Process API) i malo računanja po izveštaju | Zanemarljivo; ograničenje broja je zaštita od zloupotrebe |
| Deljenje parcele, više primalaca | Nema | Samo razlika u vrednosti |
| Snimak visoke rezolucije | 10–29 $ po snimku | Uvek doplata (već odlučeno) |

**Nadzor preko paketa (odlučeno 12. 12. 2026):**

Korisnik može da ostane preko paketa kad mu istekne pretplata ili probni period. Tada:

- Pratimo samo parcele koje staju u paket: prvo one koje se već prate, pa najstarije. Ostale se pauziraju (`monitoring_paused_by = plan`), a korisnik dobija mejl sa spiskom pauziranih parcela.
- Ništa se ne briše; parcele i upozorenja ostaju.
- Korisnik sam bira koja parcela se prati: pauzira jednu (`PATCH monitoring_status`), pa nastavi drugu, ako stane u paket.
- Čim paket opet dozvoli (nova pretplata, `billing:grant`), parcele koje je pauzirao paket same se nastavljaju. Parcele koje je pauzirao korisnik ostaju pauzirane.
- Usklađivanje radi funkcija baze `billing_fit_monitoring`:
  - posle nove pretplate odmah;
  - posle isteka iz rasporeda, jednom na sat (`commands/schedule.go`, servis `scheduler`).

**Radar i učestalost po paketu (odlučeno 22. 12. 2026):**

| Paket | Izvori (`plans.radar`) | Novi snimci (`plans.monitoring_interval_days`) |
| --- | --- | --- |
| Besplatno | samo optika (Sentinel-2) | jednom nedeljno |
| Čuvar (i probni period), Imanje | optika i radar (Sentinel-1, oba prolaza) | na 3 dana |

- Razlog je kvota izvora: računica je u `analysis/RESULTS.md`, deo "Kapacitet besplatne kvote".
- Optika daje upozorenja samo od maja do septembra, pa besplatan paket od oktobra do aprila nema upozorenja. Klijent to jasno kaže (`PlanStatus.monitoring`), da izostanak upozorenja ne izgleda kao da je parcela mirna.
- Prelaz na paket sa radarom odmah stavlja parcele na red, a radarska istorija se preuzima cela. Promena koja se tada otkrije u propuštenom periodu, posle dodavanja parcele, šalje se kao upozorenje sa svojim datumom.
- Kad paket istekne, radar se meri još samo dok ne razreši moguću promenu koju je sam otvorio.

**Otvoreno:**

- Svako novo pravo iz tabele iznad dodaje se kao kolona u `plans`, zajedno sa kodom koji ga proverava, kad dođe njegova funkcija.
