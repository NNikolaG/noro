# 0019: Oblast koju pratimo je podatak u bazi

Datum: 23. 12. 2026.

**Kontekst:** API je primao parcele u jednom pravougaoniku („Srbija i susedne zemlje”), a veb je imao svoje brojeve, pa su se razišli: mapa je odbijala mesta koja API prima. Vlasnik želi da pravila budu na jednom mestu i da se zemlje i regioni dodaju vremenom.

**Odluka:**

- Zemlje i regioni su redovi u tabeli `coverage_areas`: kod, naziv, okvir u stepenima i da li je uključen. Početak je Srbija, Bosna i Hercegovina, Hrvatska, Crna Gora, Severna Makedonija i Bugarska.
- Oblast je jedan pravougaonik oko svih uključenih redova. Po njemu API prima nove i izmenjene granice, a klijent ga dobija iz `GET /v1/map/area` za pomeranje mape i proveru koordinata i lokacije. Klijent nema svoje brojeve ni spisak zemalja.
- Dodavanje je komanda, bez izmene koda i objave: `coverage:set --code=hu --name=Mađarska --bounds=16.1,45.7,22.9,48.6`. Isključivanje je `coverage:set --code=hu --off`.
- Isključivanje ne dira sačuvane parcele: one se i dalje prate i prikazuju. Nova granica van oblasti se odbija.

**Posledice:**

- Pravougaonik nije granica države, pa obuhvata i delove zemalja koje nisu na spisku. Za štednju pločica i grubu proveru je dovoljno; tačne granice bi tražile geometriju država. Dve udaljene zemlje bi uključile i sve između njih, i tada ovo treba promeniti.
- Mapu zaustavlja klijent, jer pločice uzima direktno od izvora. To štedi potrošnju, ali ne štiti ključ podloge.
- Nova zemlja nema automatski mesto parcele ni pretragu naselja; oni postoje samo za Srbiju (odluka 0011).
