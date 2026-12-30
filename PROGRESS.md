# Zadnji krog: stanje
- Igra deluje (sam proti botom, soba s kodo P2P, strežnik LAN). Prva različica je na zasebni strani (slug 4374dbbe-42c9-42d6-b048-838f9af8f4bd; za posodobitev get_artifact -> base_version -> publish_files dist/index.html).
- Gradnja: `node build.mjs` (objava) ali `node build.mjs --dev` (razvojna, z `window.__app`, `window.__ID` in ukazi v delavcu). Pred objavo VEDNO zgradi brez --dev in poženi test/prod.mjs.
- Testi: test/play.mjs (pomočnik), first, ground, ads, poses, veh, wx (vreme), look, match (samodejni igralec, `GND=1`), multi peer|ws, prod, simtest, hosttest, navtest, pathtest.
- Narejeno po prvi objavi: končna obdelava slike (post.js), vozila s stekli, vreme po semenu tekme, popravek daljnogleda, čepeča drža.
- Teče: trije preizkuševalci Sonnet 5.6 v /home/user/qa/{boj,svet,soba} (poročila -> popravki v /home/user/game).
- Sledi: popravki po poročilih, drugi krog preizkusov, končna gradnja, posodobitev strani, zip (index.html, server.mjs, navodila, izvorna koda), PROGRESS.
- 12:40: poročila vseh treh preizkuševalcev prejeta. Popravljeno: soba (13), boj (9), balistika (upor, merjenje PgUp/PgDn, vzorci rafalov; test/ballistics.mjs, test/range.mjs, test/fixes.mjs, test/soba/*). V teku: svet (boti w.wait, čoln na kopnem, trki z vozili, preskok pod nizek strop, izstop skozi zid, Shift+številka sopotnik, postavitve ob cestah).
