# Zadnji krog: stanje
- Igra deluje (sam proti botom, soba s kodo P2P, strežnik LAN). Prva različica je na zasebni strani (slug 4374dbbe-42c9-42d6-b048-838f9af8f4bd; za posodobitev get_artifact -> base_version -> publish_files dist/index.html).
- Gradnja: `node build.mjs` (objava) ali `node build.mjs --dev` (razvojna, z `window.__app`, `window.__ID` in ukazi v delavcu). Pred objavo VEDNO zgradi brez --dev in poženi test/prod.mjs.
- Testi: test/play.mjs (pomočnik), first, ground, ads, poses, veh, wx (vreme), look, match (samodejni igralec, `GND=1`), multi peer|ws, prod, simtest, hosttest, navtest, pathtest.
- Narejeno po prvi objavi: končna obdelava slike (post.js), vozila s stekli, vreme po semenu tekme, popravek daljnogleda, čepeča drža.
- Teče: trije preizkuševalci Sonnet 5.6 v /home/user/qa/{boj,svet,soba} (poročila -> popravki v /home/user/game).
- Sledi: popravki po poročilih, drugi krog preizkusov, končna gradnja, posodobitev strani, zip (index.html, server.mjs, navodila, izvorna koda), PROGRESS.
- 12:40: poročila vseh treh preizkuševalcev prejeta. Popravljeno: soba (13), boj (9), balistika (upor, merjenje PgUp/PgDn, vzorci rafalov; test/ballistics.mjs, test/range.mjs, test/fixes.mjs, test/soba/*). V teku: svet (boti w.wait, čoln na kopnem, trki z vozili, preskok pod nizek strop, izstop skozi zid, Shift+številka sopotnik, postavitve ob cestah).
- 12:35: načini ekipa/pari/vsak zase (test/modes.mjs), aplikacija Electron v `app/` (node build.mjs --app; test/app.mjs z dvema oknoma, 9/9 v redu), sončni snopi (post.js), trava samo v vidnem polju, izbira kakovosti po GPU. Uporabnik želi: NAJPREJ do konca optimizirati igro, exe ČISTO NA KONCU (electron-builder v /home/user/pack traja več kot 110 s, poženi v ozadju).
- Repozitorij: https://github.com/Schwarzi9/zadnji-krog (zaseben), veja main. Po vsakem večjem koraku `git push`.
- Odprto: drugi krog preizkusov (Sonnet), nato produkcijska gradnja, posodobitev strani, PREBERI.txt (načini, exe), exe + Release.

## 13:25 UTC
- Popravljene najdbe obeh testerjev (sobe: gledalec, vrnitev v par, nova tekma, naslovi; igra: dodatek na izbrano orožje, sopotnik, klepet, padalo).
- **Prva oseba je privzeta** (želja uporabnika). Nastavitev gostitelja `view`: `fpp` (zaklenjeno za vse) ali `tpp` (V menja). Za samostojno igro: Nastavitve → »Tretja oseba, ko igram sam«.
- Roke pred očmi (tek, polnjenje, pest, ponev, bomba, zdravila), notranjost vozil, vrtljiv volan, oči po vozilih (`VEYE`, `WHEEL` v `vehicle.js`).
- Novi preizkusi: `test/najdbe2.mjs`, `test/pogled.mjs`, `test/fpp.mjs [vozila|geste]`.
- Ostane: zadnji krog testiranja prve osebe, produkcija, posodobitev artefakta, exe in izdaja na GitHubu.

## 15:45 UTC
- **Orožje v prvi osebi**: podrobni modeli vseh 21 orožij (`fpguns.js`, `kit.js`), manj roke, fokus na orožju, tudi med merjenjem (želja uporabnika). Isti modeli v sličicah nahrbtnika, v meniju in pri igralcih do 9 m.
- **Grafika, dodatni korak**: fotografske teksture CC0 (`assets/tex.bin`, `tools/teksture.py`, izvorne slike niso v repozitoriju), nov senčilnik terena, skale s stranske projekcije, dvojne sončne sence (daleč in blizu), polkna, police, žlebovi, talne letvice, ometani stropi, razbitine iz pravih modelov, ostre robne črte cest, mehkejši robovi listja (alphaToCoverage), popravljene proge v senčenju kotov (SSAO).
- `node test/foto.mjs <predpona> <kakovost> <vreme 0..3> "x,z,smer,naklon[,višina][,kot]" ...` naredi slike sveta v 2 do 3 s.
- Plavanje s plaže popravljeno. Preizkus na Windowsu (`test/win.mjs`, delovni tok `windows.yml`): exe in igra sam v redu, del z dvema oknoma je treba potrditi.
- Dogovor z uporabnikom: po grafiki pregled, kaj vse se da v igri početi, in predlogi za dodatke; **exe čisto na koncu**.

## 17:00 UTC
- **Vrnitev v igro po smrti** (želja uporabnika, kot Warzone): `resp` = `human` (privzeto) | `all` | `off`, odprta do stopnje kroga `RESP_END` (pred zadnjimi tremi zožanji), čakanje 10 do 25 s. `sim.respawn`, dogodka `wait` (zasebni) in `resp` (javni). Testa: `test/vrnitev.mjs` (pravila), `test/vrnitev2.mjs` (brskalnik).
- **Polnejši svet** (želja uporabnika): `src/shared/fill.js` z lastnim naključnim nizom, približno 3400 predmetov in 30 novih njiv; prefabi (kozolec, toplar, čebelnjak, kapelica, tractor, otok ...) na koncu `prefabs.js`. Cvetlice v senčilniku trave. V sobah zavese, radiatorji, TV, table, barvne stene (`decorate`). Trikotnikov je le 1 do 10 % več.
- **Windows**: preizkus strežnika z dvema igralcema na pravem Windowsu je uspel (`del=dva`, tek 52792639830). `ZK_LOG` zapiše časovni dnevnik zagona strežnika.
- V teku: zadnji pregled treh preizkuševalcev (`/home/user/qa/{a,b,c}`), nato produkcijska gradnja, posodobitev strani, exe in izdaja.

## 17:40 UTC
- **Zadnji pregled pred izdajo** je končan: trije preizkuševalci (gibi in svet, boj in vmesnik, večigralstvo) in celotna regresija. Popravljeno: potopljeno vozilo ne eksplodira, izstop ne gre čez ograjo, ozke reže med živimi mejami, ponovna povezava istega igralca, strožje preverjanje sporočil, miška po smrti z odprtim nahrbtnikom, HUD pod rezultati, orožje na izbrano režo.
- Novi testi: `test/vozila.mjs` (potop, povoženje, trk, eksplozija), `test/dostop.mjs` (ali boti pridejo do vsake stavbe).
- Preizkus na Windowsu z exe in strežnikom je v celoti uspel (tek 52801486822). Izdaja: delovni tok `windows.yml` z `izdaja=v1.0`.

## 17:47 UTC
- **Izdaja v1.0** je na GitHubu (Releases): `Zadnji-krog.exe`, `zadnji-krog-brskalnik.zip`, `PREBERI.txt`. Preizkus na Windowsu uspešen (tek 52804270127), preneseni datoteki preverjeni. Zasebna stran z igro je posodobljena na isto kodo.
- Naslednje: odziv uporabnika po preizkusu na Windowsu, nato izbira dodatkov iz `PREGLED.md`. Nova izdaja: `windows.yml` z `izdaja=v1.1`.

## 18:45 UTC, različica 1.1 (želje uporabnika po prvem preizkusu)
- **Hitre reže** 5 do 0 (`quickId`, `quickSet`, `quickUse` v `game.js`; `quick`, `quickKey`, `quickPut` v `hud.js`): bombe, povoj, prva pomoč, pijača; prerazporejanje v nahrbtniku, shranjeno v `settings.quick`. G in H ostaneta.
- **Energija** (`BOOST` v `motion.js`): 0,5 do 1,1 točke zdravja na sekundo ves čas trajanja, tek +10 ali +15 %, napis s preostalim časom nad zdravjem. Prej je bilo +5 % šele nad 60 % in 1 do 2 točki na 8 s.
- **Smer strelov**: vsi zvoki v svetu gredo skozi HRTF, izza hrbta so bolj zamolkli; pok mimoidoče krogle prihaja iz strelčeve smeri (prej brez smeri). Oznake `shotDir`, `shotDirs` v `hud.js`, nastavitev `dirs`.
- `PROTO` je 4: igralci potrebujejo isto različico. Novi testi: `test/reze.mjs tipke|energija|nahrbtnik`, `test/smer.mjs`.

## 19:00 UTC
- **Izdaja v1.1** je na GitHubu (tek 52817842784, brez preizkusa na Windowsu po želji uporabnika). Prvi poskus (52815043678): igra enega igralca na Windowsu uspešna, pri dveh igralcih je strežnik na preobremenjenem računalniku GitHub potekel; isti preizkus v Electronu na Linuxu je v celoti uspel.
- `test/win.mjs` med zagonom strežnika riše redkeje; `windows.yml` ima vhod `preizkus=ne`.
- Naslednje: odziv uporabnika na 1.1, nato izbira dodatkov iz `PREGLED.md`.

## 20:10 UTC, različica 1.2 (preizkus uporabnika s prijatelji)
- **Dvojno orožje**: `spF` (koga gledam skozi oči) po vrnitvi ni bil ponastavljen, zato se je orožje soigralca risalo pred kamero. Popravek v `camera()`.
- **Skale** (`src/shared/rocks.js`): ena oblika za sliko, trke, hojo in strele (tip trka 3, `_rockRay`, `rockH`, `rockR`). Prej je bila slika do 30 % širša od valja. Oči v prvi osebi se odmaknejo od vsake trdne stvari (`pushOut` 0,12 m).
- **Merki**: rdečih pik okoli 250 na karti (prej 50), 2x okoli 90 (prej 25), 4x okoli 40; 24 % orožij ima merek ob sebi.
- Pri mehanskih merkih ni več bele pike; vse muhe kažejo v sredino (`test/muhe.mjs`).
- `PROTO` je 5. Novi testi: `test/skale.mjs`, `test/ponovno.mjs`, `test/muhe.mjs`.
- **Izdaja v1.2** je na GitHubu (tek 52829680860, brez preizkusa na Windowsu); celotna regresija na Linuxu uspešna.

## Različica 1.3 (drugi preizkus uporabnika s prijatelji)
- **Esc** (`back()` v `main.js`): zapre okno in spet ujame miško; cel zaslon med igro (`full()`, Alt + Enter, gumb v meniju).
- **Met**: `throwH` do 1,2 s, hitrost 13 do 30 m/s, lok okoli namerka kaže moč.
- **Let** (`flight()` v `motion.js`): naprej in navzdol glede na pogled in tipke; pod padalom A in D zavijata.
- **Boti** (`src/sim/foliage.js`, `perceive()` v `bot.js`): listje zakriva, pozornost narašča postopoma, sluh daje le približno smer. Meritev: `test/vid.mjs`.
- **Zvok** (`audio.js`): omejevalnik namesto stiskanja, upadanje z razdaljo, zakritost, odmev, daljni streli. Meritev: `test/zvok.mjs` (poganjaj samega, sicer izris moti meritev).
- **Usta** (`usta.js`) in **napovedovalec** (`napoved.js`, besedila `tools/glas.json`, naglasi `tools/glas_fon.json`, izdelava `tools/glas.py`, posnetki `assets/glas.bin`). Glas Artur, CC BY 4.0.
- **Kolesa**: vrsta `kolo` v `vehicle.js`, ob stojalih in hišah, obrnjena proti prostemu prostoru (`test/vozna.mjs`).
- **Dvojno orožje, drugi vzrok**: puška soigralca, ki tik ob tebi meri ali strelja, je segala v sliko. `test/dvojno.mjs` to v 1.2 pokaže v 8 od 10 položajev, v 1.3 v nobenem.
- `PROTO` je 6. Novi test: `test/nov13.mjs esc|met|let|hupa|kolo|glas`.


## Različica 1.4 (tretji preizkus uporabnika s prijatelji)
- **Vidnost soigralcev** (`views()` v `game.js`): soigralec je skrit samo, če je kamera v njem; ob zamudi podatkov ostane na zadnjem znanem mestu; neveljavna drža se sama ponastavi (`chars.js`); obris v barvi ekipe (`uRm`). Meritve: `test/vidnost.mjs`, `test/zakrit.mjs`, `test/poze.mjs`, `test/par.mjs` (dva prava igralca).
- **Obleke** (`src/shared/obleka.js`): `[obraz, pokrivalo, zgoraj, spodaj, obutev, nahrbtnik, čelada]`. Vzorci so v senčilniku (`PATS` v `chars.js`), oblike v `nosi.js`. Kontaktne slike: `test/nosi.mjs`. Garderoba: `gard()` v `main.js`.
- **Posebna oprema**: predmeti `lp1..12` in `lh1..12`, videz gre v posnetkih stanja v dodatnem bajtu. `test/posebni.mjs`.
- **Zatikanje**: `test/zatik.mjs kakovost [hold]` pokaže, kaj se med igro prvič naloži. Prej 11 senčilnikov in okoli 360 modelov po skoku ter 1,2 s računanja dlani ob prvem orožju; zdaj 0 senčilnikov in okoli 15 modelov.
- **Čakalnica** (`letalo.js`): `work()` pripravi like, dlani, orožja in opremo, `warm()` vse enkrat nariše v majhno okence. Gostitelj (`wait()` v `host.js`) čaka sporočilo `rdy` vseh, najdlje 50 s, nato `go` s 3 s odštevanja. Preizkusi čakalnico preskočijo (`window.__hitro`), razen z `hold: true`. Slike: `test/cakal.mjs`, dva igralca: `test/dva.mjs`.
- `PROTO` je 7.

## Slovenščina in angleščina (želja uporabnika)
- **Jezik** (`src/client/jezik.js`, prevodi `src/client/en.js`): besedila v kodi ostanejo slovenska, v `en.js` je levo slovensko, desno angleško. V angleščini opazovalec prevede vsako besedilo, ko pride na stran, še pred izrisom; v slovenščini ne teče. Izbira je v začetnem meniju in v Nastavitvah (`settings.lang`), velja takoj, tudi med tekmo. Privzeta je slovenščina.
- **Novo besedilo**: napiši ga slovensko kot doslej in v `en.js` dodaj vrstico. `t()` pokliči sam le pri risanju na platno (`hud.js`) in pri stavkih s `{tipkami}` (`tipke.js`). Brez prevoda besedilo ostane slovensko, igra pa deluje naprej.
- Imena igralcev, kode sob in klepet se ne prevajajo (seznam `IME`; za nova mesta `translate="no"`). Napovedovalec govori slovensko, podnapise ima v obeh jezikih.
- Gostitelj pošilja slovenska besedila, vsak igralec jih vidi v svojem jeziku. `PROTO` ostaja 7.
- Test: `node test/jezik.mjs` izpiše manjkajoča in odvečna besedila (brez brskalnika), `node test/jezik.mjs meni|tekma` preizkusi menjavo v brskalniku (gradnja `--dev`).

## Razvojna različica s klepetom za prijave (želja uporabnika)
- **Gradnja**: `node build.mjs --debug` naredi `dist/debug.html` (vstop `src/debug/main.js`). Klepet ne spreminja datotek igre, stanje bere prek `window.__app`, zato je `dist/index.html` do bajta enak kot brez njega.
- **Okno** (`klepet.js`): F8 ali `/claude` v klepetu igre. Dokler je odprto, igra ne dobi tipk in miške, igra sam proti botom pa se ustavi. Besedila so v `T`, v obeh jezikih.
- **Prijava** (`stanje.js`): stanje igre in slika zaslona iz trenutka, ko se klepet odpre. Novo polje v podatkih dodaj tam.
- **Povezava** (`claude.js`): deluje samo na zasebni strani claude.ai, drugje okno prijavo kopira. Ključa v kodi ni in ga ne sme biti. Oblika shranjenih prijav je opisana v datoteki.
- **Posodobitev strani** (`main.js`): stran na claude.ai se ob novi različici naloži na novo. `claude.hot.accept` to med tekmo in ob odprtem klepetu odloži, `claude.hot.restart()` pa pozneje sproži.
- Test: `node build.mjs && node build.mjs --debug --dev && node test/klepet.mjs - [navadna,krajevno,igra,povezava,nova,izpad]`. Povezavo s claude.ai nadomesti ponaredek. Pred objavo zgradi brez `--dev`.

## Nastavljive tipke in tiha hoja (želja uporabnika)
- **Tipke** (`src/client/tipke.js`): dejanja s privzetimi tipkami so v `ACTS`, besedila v `TXT`; `settings.keys` hrani samo igralčeve spremembe. Novo dejanje dodaj v `ACTS` in `TXT.acts` ter v `input()` v `main.js`. V namig napiši `{dejanje}`, na primer `{use}`: igra tam pokaže igralčevo tipko.
- **Hoja** (Ctrl ali Caps Lock) je tiha: korakov ne slišijo igralec sam, drugi igralci in boti. Velja tudi v počepu in med merjenjem, hitrost je takrat največ `SPEED.walk`. Odjemalec pošlje bit 2048 v `f`, posnetek stanja ga nosi v bajtu stopenj opreme (`quiet`). `PROTO` ostaja 7; kdor ima starejšo različico, hojo še sliši.
- **Ctrl + W** v oknu brskalnika zapre zavihek, tega ni mogoče preprečiti. V celem zaslonu (`full()`) dobi tipke igra; program s tem nima težav.
- Testa: `node test/tipke.mjs okno|igra` in `node test/tiho.mjs` (dva prava igralca in bot).
