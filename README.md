# Jenny-lap

Statikus kezdőképernyő-widget (PWA) és a Jenny App kezdőképernyő-fülje: nagy óra
másodperccel, magyar dátum, Jennilla, kínai holdnaptár (农历 nónglì), 24
napforduló-szakasz (节气 jiéqì), a mai nap BaZi-három pillére (八字) rejtett
szárakkal (藏干), 五行 elemszám, 十二长生, 纳音, a születési chart
(1991. február 16.) és ünnepek.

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

## Két helyen él ugyanez

- **Jenny App** (`apps/jenny-lap/`): a saját képernyője (`app/index.html`) a widget –
  a Jenny kezdőképernyőjének egyik oldalára kitűzve az iframe-ben ez látszik.
  A build a generált `lunar-data.js`-t és a képet az `app/` mappába is kiírja.
  A service workert az iframe-ben az app.js kihagyja (`window.self === window.top`).
- **GitHub Pages PWA** (`output/jenny-lap/`): a mappa tartalma a Pages-ág gyökerére
  kerül (a `start_url` és a scope „./”).

A beállítások (teendők) a telefon böngészőjének localStorage-ában maradnak,
nem mennek sehová.
