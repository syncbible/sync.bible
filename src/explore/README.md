# Explore

The page at `/explore`, for following Hebrew and Greek words from verse to verse. Each verse you pick joins a map, linked to every other verse on it that shares a word. There's no goal and no set route. The map is saved in the browser, in `localStorage`.

Words are coloured balls, and verses are clusters of them, with no text. The eye button shows the verses and words instead, on the same map. A ball always has the same two colours for the same word, but there are only 240 pairs of colours, so some words look alike. Balls that aren't shared are faint, so lookalikes aren't mistaken for links.

- `explore-page.jsx`: the page, with what's on the map and what's shown.
- `map-view.jsx`: the map.
- `balls.jsx`: words as balls.
- `ball-panel.jsx`: the shown verse as balls, and the verses a ball leads to.
- `verse-panel.jsx`: with words, the shown verse and what it's linked to.
- `choices.jsx`: with words, the verses a word leads to.
- `verse-text.jsx`: a verse's text, with its words marked.
- `lib/`: the logic, with its tests.

## Which words can be followed

Nouns, verbs and adjectives that are in 2 to 600 verses (`MOST_VERSES` in `lib/explore.js`). Commoner words, such as "said", would link nearly everything. Hebrew and Greek words have different numbers, so words never link the Old Testament to the New.

## Removing it

It uses some of the map's code, in `src/map`, but nothing depends on it.

1. Delete `src/explore` and `explore/index.html`.
2. Take `explore` out of `input` in `vite.config.js`.
