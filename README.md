# Jenny-lap

Statikus kezdőképernyő-PWA: nagy óra másodperccel, magyar dátum, kínai holdnaptár
(农历 nónglì), 24 napforduló-szakasz (节气 jiéqì), BaZi napi három pillér, mai
teendők, jegyzet és „Jenny-nek írok” doboz.

## Fájlok

- `index.html`, `style.css`, `app.js` – a felület (minden helyben, hálózat nélkül)
- `lunar.js` – a holdnaptár-/BaZi-motor (táblákból számol, offline)
- `lunar-data.js` – a build generálja (`lib/lunar.py`): lunarInfo tábla 1900–2100,
  a 24 jieqi pillanata 1900–2101 közt (UTC epoch perc), és a nevek/táblázatok
- `img/jennilla-*.webp` – a Jennilla dinó figura (a lapon a jenny-idle.webp látszik)
- `manifest.webmanifest`, `sw.js`, `icon-*.png` – PWA (telepíthető, offline indul)

## Közzététel

GitHub Pages (külön lépés): ennek a mappának a **tartalmát** kell a Pages-ág
gyökerére tenni. A `start_url` és a scope „./”, ezért a lap a mappa gyökere alatt
fut (pl. https://<user>.github.io/<repo>/).

A beállítások (teendők, jegyzet, üzenet) a telefon böngészőjének localStorage-ában
maradnak, nem mennek sehová.
