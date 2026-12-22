# 0013: Detektor promene u Go-u, merenja u godišnjim particijama

Datum: 13. 12. 2026.

**Kontekst:**

- Detektor iz faze 0 (`analysis/`, `detector.py`) je čista funkcija nad vremenskom serijom merenja jedne parcele. Pravila su mu medijana osnovice iz istog doba prethodnih godina, prag po indeksu u vegetaciji i van nje, niz potvrda zaredom, nova osnovica posle promene, i spajanje optike i radara u jednu promenu. Pragovi su izabrani i ocenjeni na 96 slučajeva (`analysis/RESULTS.md`).
- Plan je bio da se detektor prenese u SQL funkciju (`docs/arhitektura.md`). Pravila sa nizovima i ponovnom osnovicom su u SQL-u teška za čitanje i za poređenje sa Python verzijom.
- Analysis i dalje menja detektor (delimična promena na parceli većoj od seče), pa prenos mora lako da prati te izmene.

**Odluka:**

- **Detektor je čista Go funkcija** u domenu `alerts` (`api/alerts/detector.go`), 1:1 po `detector.py`. Ulaz su merenja iz baze, izlaz su otkrivene promene. Ne zna za bazu, mrežu ni vreme.
- **Analysis je izvor pravila.** Pravila i pragovi se menjaju prvo u `analysis/`, ocenjuju se tamo, pa se prenose ovde. Test `TestDetectorMatchesAnalysis` proverava da Go i Python daju ista upozorenja: datume, senzore i padove. U git ide osam tipičnih slučajeva, a svi slučajevi faze 0 se proveravaju lokalno, sa `DETECTOR_PARITY_DIR` (uputstvo je u testu). Prenos po commitu analysis-a c051aef (posle optičkog upozorenja se optika ne ocenjuje dok ne prođe 365 + 30 dana od prvog sumnjivog snimka; radar ne čeka) daje ista upozorenja na svih 173 slučaja.
- **Merenja čuvaju sve što Statistical API vrati:** svi percentili (p2–p90), srednja vrednost, udeo validnih piksela i udeli SCL klasa. Promena statistike ili praga zato ne traži novo preuzimanje, koje troši kvotu.
- **Tabela `observations` je particionisana po godini, ne po mesecu.** Detektor uvek čita više godina jedne parcele (osnovica iz prethodnih godina), pa mesečne particije ne skraćuju nijedan upit, a prave 12 puta više tabela. Particije se prave unapred, za sledeću godinu, rasporedom.
- **Kraj čekanja računa samo detektor** (`Detection.PausedUntil`) i API ga šalje uz upozorenje (`optical_paused_until`). Klijent ga ne izvodi iz drugih datuma: kad promenu prvo potvrdi radar, `observed_to` je raniji od prvog sumnjivog optičkog snimka.

**Posledice:**

- Izmena detektora u `analysis/` traži istu izmenu u Go-u i nove očekivane rezultate. Analysis javlja be sesiji hash commita za svaku promenu podešavanja ili logike.
- Detektor se ne poziva iz SQL-a. Ako ga jednom bude koristila i Python obrada (`processing/`), koristiće svoju verziju, sa istim testom poređenja.
- Sirovi odgovori Statistical API-ja se za sada ne čuvaju u S3 (`docs/api-arhitektura.md`): baza čuva sve što odgovor daje po snimku, pa nova pravila mogu da rade nad istim podacima.
- Statistika je za celu parcelu, pa upozorenje još ne zna gde je na parceli promena. Dok se zona ne izračuna sa snimka (Process API, jedan zahtev po upozorenju), zona upozorenja je cela parcela, a položaj `center`.
