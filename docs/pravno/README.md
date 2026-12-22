# Pravni dokumenti

Nacrti pravnih tekstova za Noro, napisani prema kodu na main grani 18. 12. 2026. (commit 29f54b8).

| Dokument | Šta pokriva |
|---|---|
| [Politika privatnosti](politika-privatnosti.md) | Koje podatke Noro obrađuje, zašto, ko ih još dobija, koliko se čuvaju, prava korisnika (ZZPL i GDPR), kolačići i lokalno skladište |
| [Uslovi korišćenja](uslovi-koriscenja.md) | Šta Noro jeste i šta nije, nalog, dozvoljena upotreba, paketi, plaćanje preko Paddle-a, atribucije, odgovornost, suspenzija, merodavno pravo |

**Oba su nacrti.** Pre prvih korisnika koji plaćaju pregleda ih advokat, popune se polja `[...]` i obrišu napomene `[ADVOKAT: ...]`.

## Pravila održavanja

- Kad kod počne da obrađuje nove lične podatke, šalje ih novoj firmi, menja rok čuvanja ili dodaje kolačić ili analitiku, u istom PR-u se menja politika privatnosti.
- Kad se promene paketi, probni period, način plaćanja ili ono što Noro otkriva, menjaju se uslovi korišćenja.
- Putanje u aplikaciji navedene u dokumentima (npr. Podešavanja > Nalog > Tvoji podaci) moraju da odgovaraju natpisima u web/src/app/features/account.
- Stranice `/privacy` i `/terms` nastaju iz ovih dokumenata. Posle svake izmene teksta pokreni `npm run legal` u `web/` i commituj i rezultat; to se ne proverava automatski.
- Svaka objavljena verzija dobija broj i datum; stare verzije se čuvaju u istoriji gita.

## Otvorena pitanja

1. **Pravna forma i podaci rukovaoca:** preduzetnik ili doo, naziv, adresa, MB, PIB, email za podršku i za privatnost.
2. **Region Oracle servera:** EU ili drugi; od toga zavisi tačka o prenosu podataka.
3. **Servis za slanje emaila:** još nije izabran (MAIL_MAILER=log); upisuje se kao obrađivač.
4. **Rezervne kopije:** gde se čuvaju i koliko dugo (predlog 30 dana).
5. **Predstavnik u EU (član 27 GDPR):** verovatno potreban jer Noro cilja i dijasporu u EU; advokat da potvrdi.
6. **Prenos podataka iz EU u Srbiju:** Srbija nema odluku EU o adekvatnosti; advokat da odredi osnov.
7. **Rok čuvanja billing_events** (knjigovođa) i **admin_access_logs** (predlog 2 godine).
8. **billing_events i admin_access_logs se nikad ne brišu**, ni kad se nalog obriše: treba posao koji ih briše po isteku roka.
9. **Brisanje naloga ne otkazuje Paddle pretplatu:** forma za brisanje sada na to upozorava. Ostaje automatski otkaz preko Paddle API-ja, jer `GET /me/plan` pokazuje samo najbolji paket, pa forma ne vidi plaćenu pretplatu ispod ručno dodeljenog paketa ni pauziranu.
10. **OpenStreetMap podloga:** pravila korišćenja tile.openstreetmap.org verovatno ne dozvoljavaju komercijalnu aplikaciju sa mnogo korisnika; razmotriti drugog dobavljača ili sopstvene pločice. IP korisnika sad ide OSMF-u.
11. **Sud:** grad za tačku 16 uslova.
12. **Granica odgovornosti za besplatne korisnike:** iznos u dinarima (tačka 12 uslova).
13. **Vansudsko rešavanje potrošačkih sporova:** da li pristajemo i koje telo.
14. **Prihvatanje uslova:** stranice i linkovi pri registraciji i pre kupovine postoje. Uslovi (tačka 1) kažu da korisnik pravljenjem naloga potvrđuje da ih prihvata, a registracija ne traži niti beleži pristanak; advokat da kaže da li je to dovoljno.
15. **Lice za zaštitu podataka (DPO):** nije potrebno po proceni u nacrtu; advokat da potvrdi.
16. **NOTICE.md** navodi izvore (FIRMS, GFW, Open-Meteo) koje kod još ne koristi; kad uđu u kod, ulaze i u oba dokumenta.
17. **Esri satelitska slika:** advokat da potvrdi kako korisnik prihvata Esri uslove (tačka 9 uslova) i osnov za to što njegova IP adresa ide u SAD (tačke 6 i 7 politike). Crtanje granice preko slike Esri nije pisano potvrdio; rizik je prihvatio vlasnik (`docs/satelitska-podloga.md`).
