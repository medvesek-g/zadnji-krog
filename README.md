# Zadnji krog

Battle royale za 1 do 4 (največ 8) prijatelje proti 50 botom. Slovenski otok s Bežigradom, Dobrovo, pristaniščem, letališčem, gradom in drugimi kraji. Skočiš iz letala, poiščeš opremo in ostaneš v krogu, ki se krči.

**Prenos:** program za Windows (`Zadnji-krog.exe`) in različica za brskalnik sta pod [Releases](../../releases). Navodila so v datoteki `PREBERI.txt`.

## Igranje

| Način | Kako |
|---|---|
| Sam | »Igraj sam proti botom« |
| Isto domače omrežje | Eden klikne »Ustvari strežnik«, ostali »Pridruži se igri« in ga izberejo s seznama |
| Prek interneta | Gostitelj pove petmestno kodo sobe, ostali jo vpišejo |

V sobi gostitelj izbere, ali prijatelji igrajo **vsi v isti ekipi**, **v parih** ali **vsak zase**, pogled za vse (**prva oseba**, privzeto, ali **tretja oseba**) število in težavnost botov ter **vrnitev v igro po smrti**: do zadnjih treh zožanj kroga umrli igralec po kratkem odštevanju spet skoči s padalom.

## Zagon iz izvorne kode

Potreben je Node.js 22.

```sh
npm install
node build.mjs            # dist/index.html (vsa igra v eni datoteki) in dist/server.mjs
node dist/server.mjs      # strežnik za domače omrežje na vratih 8080
node build.mjs --app      # dist/app, vsebina programa za Windows
```

`dist/index.html` se lahko odpre tudi z dvoklikom v brskalniku.

## Zgradba

| Mapa | Vsebina |
|---|---|
| `src/shared` | svet, fizika gibanja in vozil, balistika, predmeti; enako pri gostitelju in igralcih |
| `src/sim` | potek tekme, boti, gostitelj sobe |
| `src/client` | izris (three.js), liki, orožja, vmesnik, zvok |
| `src/net`, `server`, `app` | povezave, strežnik, program za Windows |
| `test` | samodejni preizkusi |
| `PROGRESS.md` | dnevnik dela in odprte naloge |

Viri modelov in zvokov so v `assets/VIRI.md`.
