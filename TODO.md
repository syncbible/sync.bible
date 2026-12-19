## Todo

-   i don't think ps 22:16 has the word lion in it even though the strongs numbers have it
-   harmony broken?
-   John 16:32 -> 1 Kings 22:17
-   redo dead sea scrolls text?
-   show the whole range for cross references
-   make it clear that we need original for several features, so when we dont have it show that we need it and add explain
-   add the apocrypha
-   add alternate readings: decide how to include textual variants overall
    -   SWORD marks two texts in a verse, `x-1` and `x-2`. The converter keeps the first as the text and puts the second in a fourth item on a word, `{"replaces": N, "words": [...]}`, which the app doesn't show yet
    -   Bibles with a second text: WHNU (Nestle-Aland), Byz, TR (Scrivener 1894), Vulgate (Psalms from the Hebrew), CzeCEP (2 verses) and the LXX
    -   In most it's a word or a few, often with a different Strong's number and grammar. In the LXX it's whole parallel texts: Judges A and B, the Old Greek and Theodotion's Daniel, Susanna and Bel, and Tobit
    -   Options: show them in the app (primary / secondary / both, like SWORD's "Textual variants"), or make separate Bibles of the second texts
    -   53 LXX verses, TR Luke 17:36 and WHNU Matthew 12:47 are only in the second text, so they'd be empty. That's why the LXX hasn't been converted again yet: it still runs both texts together
    -   106 of Byz's second readings are written as "OMIT και" and so on, and should be an empty reading

Text issues

-   There are some texts from crosswire that couldn't be converted

    -   GerHfa2002
    -   SpaRVG
    -   Wulfila
    -   Nestle1904
    -   There are also some texts that say they have strongs but didn't convert right

    -   more translations: https://ebible.org/download.php
    -   Tsakhur didn't work
    -   Новы Запавет і Кнігі Старога Запавету didn't work

-   book names for all languages
-   replace חׇpointing
-   hover verse and highlight all words
-   most similar verse
-   copy multiple verses / both versions
-   select a color
-   plus and minus broken
-   drop downs on windows go left
-   in combined, don't count verses where its just the same word multiple times?
-   in combined, show the split between the different words?
-   morph hover
-   scroll to position when resizing browser
-   follow these rules: https://anthonyhobday.com/sideprojects/saferules/
-   and these https://practicaltypography.com/typography-in-ten-minutes.html
-   Don't force a reload until everything has refreshed
-   search for repeated words
-   highlight verse number itself for current

lower priority

-   reading mode - inline verses/ drop cap chapters
-   look at ipad keyboard overlapping the reference panel
-   find most connected chapter
-   move web worker inside react
-   speed
-   word map
-   native app
-   literal consistent
-   show rare translations for a word
-   G5226 is from G1502

-   fix kjv def search
-   open help in a full screen

-   compare multiple pasages (not chapters)
-   if a lang doesn't load in OT show a good message
-   safari mobile - toolbar missing
-   copy/paste verses
-   add sorani

-   for tisch

    -   chapter breaks in the wrong places
    -   book names wrong

-   feature ideas

    -   family map
    -   literal consistent
    -   most common words in a passage
    -   most similar verse
    -   improve mobile ui

-   yahweh in 1 sam 24:10 - ESV
-   fix esth 1:13
-   dan 5:25

-   fix john 6:20 - WEB

-   fix undefined parsing errors
-   fixing caching
-   make errors work better

-   make it possible to reload service worker - browser cache
-   simplify word/word-single
-   gaps between words like there in

-   creating a new literal consistent translation
-   remove + from lemma
-   strip accents from greek?
-   fix greek roots
-   move word details to right
-   distinguish aramaic in the morphology

//javascripture bugs

---

//scrolling deferred object

number of refs found when searching

search for H232

H01657 is a root of H0566
acts 7:20 - word for take up is missing...
G2470 is a root of G2471
fix color changer
search for G18 G2041 - why isn't 2 Tim 3:1 in the list?
search for "change" broken
H5214
luke 8:25 - afrai
link definitions to usage
G96 is a root of G1381

luke 6:41 - KJV/
mark 9:43

beth-lehem
H05797 is related to H01162 (via micah 5:3)

//javascripture features

---

highlight family or word
autocomplete
list of all heberew forms so can give consistent translation?
soft hyphen
show history
use intersecting bubbles to show what words appear in all X passages and with words
graphs for chapters and words
word density
find strange translations
history - which passges you look up more and less
back button
make it more like a game - but what are achievements
show greek/hebrew word in word tree
judges 11:14 - H05314 - should be something else - breath not soul

How to get the length of a JSON object

---

Hebrw morphology

1.tree empty
2.call function with stem
3.if is stem in not already in tree then
4.add stem to tree as empty object
5.loop through all relationships to stem
6.for each one go to step 2

Occourances for simon:
word frequence analysis
