# 0018: Ranije promene i pregled parcele

Datum: 22. 12. 2026.

Dopunjuje odluke 0013 (detektor u Go-u) i 0017 (upozorenje u dva nivoa): šta vlasnik vidi o vremenu pre nego što je dodao parcelu.

**Kontekst:**

- Za novu parcelu preuzimamo snimke od 1. januara pre dve godine. Detektor je promene iz tog perioda nalazio, a obrada ih je odbacivala.
- Posle čuvanja parcele aplikacija je pisala da nema upozorenja iako nijedan snimak još nije pregledan.
- Detektor ne razlikuje vrste zemljišta, a pravila su proverena na šumi.

**Odluka** (korisnik je odobrio 22. 12. 2026):

- **Ranija promena** je promena potvrđena pre dana kad je parcela dodata. Vlasnik je vidi uz pregled parcele, kao pitanje da li zna za nju.
  - Nije upozorenje: nema obaveštenja, ne broji se i nije u listi upozorenja. U bazi je red u `alerts` sa `status = earlier`.
  - Kad kasnije stignu nova merenja (radarska istorija posle prelaska na plaćeni paket), ista promena se dopunjuje, a odgovor vlasnika ostaje.
- **Pregled parcele** (`GET /parcels/{parcelId}/check`) kaže da li je parcela uopšte pregledana, koliko je snimaka bilo upotrebljivo i od kog datuma je bilo sa čim da se porede. Dok pregled nije završen, klijent ne tvrdi da promena nema.
- **Primamo sve vrste zemljišta.** Za sve osim šume klijent kaže da su upozorenja proverena na šumi i da žetva ili košenje mogu da izgledaju kao promena. Pravila za druge vrste dolaze kasnije, svako posle provere u `analysis/`.

**Posledice:**

- Koliko je ranijih promena lažno nije izmereno. Učestalost lažnih uzbuna iz faze 0 važi za praćenje. Meri se u probi sa oko 10 parcela.
- Prva godina istorije služi samo za poređenje, pa se o njoj ne tvrdi ništa (`compared_from`).
