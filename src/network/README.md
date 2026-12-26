# The word network

The page at `/network`, which joins Hebrew or Greek words that are often in the same verses. Choosing a word shows its strongest companions and the verses they share.

- `network-page.jsx`: the page, with its search box and panel.
- `network-view.jsx`: the picture.
- `companion.jsx`: a companion in the panel, with its verses.
- `verse-text.jsx`: a verse's text, with words underlined.
- `lib/words.js`: which words can be in it, and their verses.
- `lib/verse-text.js`: a KJV verse in parts, with the words each translates.
- `lib/company.js`: which words keep company, and how strongly.
- `lib/groups.js`: the groups that give words their colours.
- `lib/layout.js`: where the words go.
- `lib/address.js`: what's in the page's address.

## How it's worked out

- **Words:** nouns, verbs and adjectives in 2 to 600 verses. Names, and words whose usual English has a capital, such as God's names, are left out.
- **Links:** two words have to share at least 4 verses, and more than chance would give. Their strength is the log-likelihood ratio, which favours neither the commonest words nor the rarest.
- **The whole network:** the 160 words in the strongest pairs in the language, each with its 3 strongest links. A word outside those is shown with its own companions.
- **Groups:** found from the links with the Louvain method. They're not from a dictionary, so they show what's written about together, not what means the same.

## Removing it

It uses code from `src/map`, but nothing depends on it.

1. Delete `src/network` and `network/index.html`.
2. Take `network` out of `input` in `vite.config.js`.
