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
