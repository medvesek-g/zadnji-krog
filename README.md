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
node build.mjs --debug    # dist/debug.html, razvojna različica s klepetom za prijave
```

`dist/index.html` se lahko odpre tudi z dvoklikom v brskalniku.

### Razvojna različica

`dist/debug.html` je ista igra s skritim klepetom, v katerem Claudu sporočiš napako ali željo. Odpre ga tipka **F8** ali ukaz `/claude` v klepetu igre. V različici za igralce (`dist/index.html`) klepeta ni.

- Zraven prijave gredo slika zaslona in podatki o igri: mesto na zemljevidu, orožje, seme tekme, zadnji dogodki in tipke, napake, nastavitve in grafična kartica. Ime, koda sobe in naslovi IP niso v podatkih, na sliki zaslona pa so vidni, če so takrat na zaslonu.
- Igra, objavljena kot zasebna stran na claude.ai, prijavo shrani, jo pošlje Claudu in pokaže njegov odgovor. Odprta kot datoteka ali s strežnika prijavo samo kopira, da jo prilepiš v pogovor s Claudom.
- Ko Claude objavljeno stran posodobi, se odprta stran naloži na novo. Če takrat igraš ali imaš odprt klepet, se to zgodi šele po tekmi oziroma ko klepet zapreš.
- V kodi in v zgrajeni datoteki ni nobenega ključa.

## Zgradba

| Mapa | Vsebina |
|---|---|
| `src/shared` | svet, fizika gibanja in vozil, balistika, predmeti; enako pri gostitelju in igralcih |
| `src/sim` | potek tekme, boti, gostitelj sobe |
| `src/client` | izris (three.js), liki, orožja, vmesnik, zvok |
| `src/debug` | klepet s Claudom, samo v razvojni različici |
| `src/net`, `server`, `app` | povezave, strežnik, program za Windows |
| `test` | samodejni preizkusi |
| `PROGRESS.md` | dnevnik dela in odprte naloge |

Viri modelov in zvokov so v `assets/VIRI.md`.
