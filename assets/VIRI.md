# Viri modelov in zvokov

Vse gradivo razen glasu napovedovalca je izdano pod CC0 (javna last); navedba ni obvezna, a so avtorji navedeni v zahvalo.

- `glas.bin`: napovedovalec. Posnetki so sintetizirani z glasom **Artur** (sl_SI, medium) za Piper, avtor modela ppisljar, naučen na naboru **ARTUR** (huggingface.co/datasets/ppisljar/artur_studio_tts). Licenca **CC BY 4.0** (creativecommons.org/licenses/by/4.0). Spremembe: višina, hitrost, odmev in glasnost. Izdelava: `tools/glas.py`.

- `char.bin`: liki, obleke, lasje in animacije. Avtor **Quaternius** (quaternius.com): Universal Base Characters, Universal Animation Library 1 in 2. Predelano z `tools/chars.mjs`.
- `snd.bin`: streli iz zbirke **The Free Firearm Sound Library**, drugi zvoki iz zbirk na **OpenGameArt**: 100 CC0 SFX, 100 CC0 SFX #2, Different Steps, Door Close, Car Sound Effects Pack in drugih CC0 posnetkov.

- `tex.bin`: fotografske teksture tal in stavb z **ambientCG** (ambientcg.com, CC0): Plaster002, Bricks059, Bricks084, Concrete023, Concrete034, Planks002, RoofingTiles012B, MetalPlates014, CorrugatedSteel005, WoodFloor051, Wood049, Tiles002, Fabric066, Bark001, Rock026, Rock048, Grass005, Ground023, Ground054, Ground067, Ground072, Gravel002, PavingStones038, Asphalt022, Asphalt031. Predelano z `tools/teksture.py`.

Teren, stavbe, vozila, orožja in rastje nastanejo v kodi igre; če brskalnik fotografskih tekstur ne zna odpreti, igra nariše svoje. Pisava je Barlow Condensed (SIL Open Font License).
