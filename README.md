# Jenny-lap

Statikus kezdőképernyő-widget (PWA): nagy óra másodperccel, magyar dátum, kínai
holdnaptár (农历 nónglì), 24 napforduló-szakasz (节气 jiéqì), a mai nap BaZi-három
pillére (八字) rejtett szárakkal (藏干), 五行 elemszám, 十二长生, 纳音, a
születési chart (1991. február 16.) és ünnepek.

A lap csak megjelenít: nincs rajta jegyzet, üzenet, és új teendőt sem lehet
beírni – a mai teendők listája (a régi localStorage-ból) olvasható.

## Fájlok

- `index.html`, `style.css`, `app.js` – a felület (minden helyben, hálózat nélkül)
- `lunar.js` – a holdnaptár-/BaZi-motor (táblákból számol, offline)
- `lunar-data.js` – a build generálja (`lib/lunar.py`): lunarInfo tábla 1900–2100,
  a 24 jieqi pillanata 1900–2101 közt (UTC epoch perc), a nevek/táblázatok
  (ünnepek, 十二长生, 纳音) és a születési chart
- `img/jennilla-*.webp` – a Jennilla dinó figura (a lapon a jenny-idle.webp látszik)
- `manifest.webmanifest`, `sw.js`, `icon-*.png` – PWA (telepíthető, offline indul)

## Közzététel

GitHub Pages (külön lépés): ennek a mappának a **tartalmát** kell a Pages-ág
gyökerére tenni. A `start_url` és a scope „./”, ezért a lap a mappa gyökere alatt
fut (pl. https://<user>.github.io/<repo>/).

A beállítások (teendők) a telefon böngészőjének localStorage-ában maradnak,
nem mennek sehová.
