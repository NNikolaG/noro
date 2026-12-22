# Odluke (ADR)

Svaka važnija tehnička odluka je jedan kratak fajl: kontekst, odluka, posledice. Odluka koja je primenjena se ne briše; kad se promeni, piše se nova koja zamenjuje staru. Odluka koja se pokaže netačnom pre nego što je primenjena briše se, a važeća odluka sama nosi razlog.

| Br. | Odluka | Status |
| --- | --- | --- |
| 0001 | [Jedan repo za sve delove](0001-monorepo.md) | Prihvaćeno |
| 0002 | [API na Laravel Go](0002-api-laravel-go.md) | Prihvaćeno |
| 0003 | [PostgreSQL radi što više posla](0003-postgres-prvo.md) | Prihvaćeno |
| 0004 | [Šema kroz SQL migracije (dbmate)](0004-sql-migracije.md) | Zamenjeno (0008) |
| 0005 | [Nativne mobilne aplikacije](0005-nativne-aplikacije.md) | Prihvaćeno |
| 0006 | [Angular lokalno, Docker za produkciju](0006-angular-lokalno.md) | Prihvaćeno |
| 0007 | [RustFS kao lokalni S3](0007-rustfs.md) | Prihvaćeno |
| 0008 | [Šema kroz Laravel migracije pisane u SQL-u](0008-laravel-migracije.md) | Prihvaćeno |
| 0009 | [Prijava: tokeni sa rotacijom, na vebu u HttpOnly kolačićima](0009-prijava.md) | Prihvaćeno |
| 0010 | [Red poslova: database drajver Laravel Go-a](0010-red-poslova.md) | Prihvaćeno; menja deo 0003 o pgmq-u |
| 0011 | [Mesto parcele iz granica opština OpenStreetMap-a](0011-opstine-iz-osm.md) | Prihvaćeno |
| 0012 | [Paketi kao podaci, ograničenja iz API-ja](0012-paketi-kao-podaci.md) | Prihvaćeno; deo o mobilnim aplikacijama menja 0015 |
| 0013 | [Detektor promene u Go-u, merenja u godišnjim particijama](0013-detektor-u-go.md) | Prihvaćeno; menja deo 0003 o SQL detektoru |
| 0015 | [Naplata na svakoj platformi, jedna pretplata po nalogu](0015-naplata-po-platformi-ista-pretplata.md) | Prihvaćeno; koraci 1–4, 7 (Paddle) i 9 urađeni, Apple i Google čekaju mobilne aplikacije |
| 0016 | [Paddle kao veb procesor, IPS kasnije](0016-paddle-za-veb.md) | Prihvaćeno; dopunjuje 0015; webhook i kupovina na vebu urađeni, zasad samo sandbox |
| 0017 | [Upozorenje u dva nivoa: moguća promena, pa potvrda](0017-upozorenje-u-dva-nivoa.md) | Prihvaćeno; dopunjuje 0013; API i veb urađeni |
| 0018 | [Ranije promene i pregled parcele](0018-ranije-promene-i-pregled-parcele.md) | Prihvaćeno; dopunjuje 0013 i 0017; API i veb urađeni |
| 0019 | [Oblast koju pratimo je podatak u bazi](0019-oblast-kao-podatak.md) | Prihvaćeno; API urađen, veb prelazi na njega |

Broj 0014 (naplata samo na vebu) je obrisan pre primene; važi 0015. Sledeća odluka je 0020.
