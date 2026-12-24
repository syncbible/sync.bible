# The map

The page at `/map`, which shows how verses and words are linked. Everything only it uses is here:

- `map-page.jsx`: the page, with its search box, switches and sidebar.
- `nodes/`: the Nodes view.
- `connections/`: the Arcs and Venn views.
- `word-grid.jsx`: the Grid view.
- `lib/`: the logic behind them, with its tests.
- `links.js`: the addresses that the main app's links to the map use. It's the only file here that the app should import.
- `english-words.json`: made by `scripts/build-english-words.js`.

The map uses some of the app's code, such as `src/lib/reference.js`, but the app doesn't depend on the map except for its links.

## Removing it

1. Delete `src/map`, `map/index.html`, `scripts/build-english-words.js` and its test.
2. Take `map` out of `input` in `vite.config.js`.
3. Remove what imports `map/links` in `src/components`: the map icons and the "Map of its verses" link.
4. Delete `src/components/svg/hub.jsx`, the map's icon, and the "Map of its verses" and "Verse map" texts in `src/locales`.
