# Generating the Bibles

Each Bible in `/public/bibles` is one JSON file, in the format described in [CONTRIBUTING](../CONTRIBUTING.md#data-structure). Nearly all of them are converted from [SWORD](https://www.crosswire.org/sword/) modules, published by CrossWire and eBible. This is how to convert one again, or add a new one.

## Converting a Bible

You need Python 3, and a copy of our converter, [javascripture/sword-to-json](https://github.com/javascripture/sword-to-json). It has many fixes that the original, danday74/sword-to-json, doesn't.

1. Set up the converter:

    ```
    git clone https://github.com/javascripture/sword-to-json.git
    cd sword-to-json
    pip install -r requirements.txt
    ```

2. Download the module's zip file into `sword-modules`, from [CrossWire](https://www.crosswire.org/ftpmirror/pub/sword/packages/rawzip/) or [eBible](https://ebible.org/sword/zip/). The converter converts every zip file in that folder, so take out any you don't want.

3. Convert it:

    ```
    python3 sword_to_json.py --overwrite --npm
    ```

    `--npm` gives the format this site uses. Without it you get a different one, which won't work here. `--overwrite` replaces a Bible you've converted before, which is skipped otherwise.

4. Copy the result from `bibles/<language>/<version>/<version>.json` to `/public/bibles` here. The file's name has to match the Bible's key in `src/data/bible.js`. See [Names that differ](#names-that-differ).

5. Do any extra steps the Bible needs: [eBible's Strong's numbers](#ebibles-strongs-numbers), [corrections](#corrections) or [other extra steps](#other-extra-steps).

6. [Check the result](#checking-the-result).

### Keep the module

Each file records its module's version and date, in `swordVersion` and `swordVersionDate` under `meta`. The modules themselves aren't in this repository, and publishers replace or withdraw them, so keep the zip file. For example, ESV2011 is no longer in CrossWire's public list.

Check what a newer version changes before using it. Our `KJV` is from version 2.9, and 3.1 gives many words a different Strong's number, such as G1473 for "my" instead of G3450.

### Names that differ

The converter names a Bible after its module, apart from the few in its `py/versions.py` (ESV2011 becomes `ESV`, and NETfree becomes `NET`). These are the others we know of. Rename the file to match:

| File | Module |
| --- | --- |
| `FreSegond` | CrossWire FreSegond1910 |
| `WEB` | eBible engweb2025eb |
| `MCSB` | eBible hltmcsb2019eb |
| `hinIRV` | eBible hin2017eb |
| `bssNT` | eBible bss2011eb |
| `swONEN` | eBible swhonen2018eb |
| `yoOBYO` | eBible yor2017eb |
| `twiONA` | eBible twiasante2020eb |
| `twkONA` | eBible twi2020eb |
| `ckbOKS` | eBible ckb2020eb |
| `luoONL` | eBible luo2020eb |
| `NMV` | CrossWire FarHezareNoh |
| `OPV` | CrossWire FarOPV |
| `TPV` | CrossWire FarTPV |

## eBible's Strong's numbers

Many of eBible's English, Spanish and French modules were tagged by machine, which lost every Strong's number below 1000 and put nearby words' numbers in their place. In Genesis 1:1, "God" was tagged "heavens". The comment at the top of `scripts/fix-ebible-strongs.js` explains this in full.

To find out if a Bible you've converted is affected, look for numbers below 1000:

```
grep -cE '"[GH][0-9]{1,3}[" ]' public/bibles/<version>.json
```

`1` means it has some, so it's fine. `0` means it's affected, or has no Strong's numbers at all.

**If there's a correctly tagged copy,** copy its numbers across. `WEB`, `engweb2025eb` and `engNET2016eb` were repaired like this, so the copies in git are good ones. Save that copy somewhere else before replacing the file:

```
git show HEAD:public/bibles/engNET2016eb.json > /tmp/old.json
node scripts/fix-ebible-strongs.js --from /tmp/old.json engNET2016eb
```

**If there isn't,** remove the numbers, as no numbers are better than wrong ones. Don't mark it `strongs: true` either:

```
node scripts/fix-ebible-strongs.js --strip <version>
```

These have had theirs removed:

- **English:** `WMB`, `engASV1901eb`, `engPEV2019eb`, `engRV1895eb`, `engT4T2014eb`, `engWMBB2015eb`, `engasvbt2021eb`, `engbsb2020eb`, `engf35eb`, `engfbv2018eb`, `englsv2020eb`, `engoebcweb`, `engoebuseb`, `engtcent2022eb`, `engwebbe2025eb`, `engwebbe2025peb`, `engwebc2025eb`, `engwebu2024eb`, `engwebu2025eb`, `engwmbb2025eb`
- **French:** `fraFOB1744eb`, `fraLSG1910eb`, `frasbl2022eb`
- **Spanish:** `spaBES2018eb`, `spablm2022eb`, `spapddpt2022eb`, `sparvg2010eb`, `spav1602peb`, `spavbl2018eb`

## Corrections

Converting a Bible again brings back any mistakes in its module. Ours are saved in `scripts/data/corrections`, in a file named after the Bible. So far only the ESV has any. Put them back with:

```
npm run correct-bibles
```

See [Correcting a Bible](../CONTRIBUTING.md#correcting-a-bible) for how to add one.

## Other extra steps

- **`ASV`:** its module gives the words added by the translators Strong's numbers, but most are wrong: in Genesis 1:11, "and" was tagged "God". Leave them as just `added`, without a number. There's no script for this, but `npm test` checks it.
- **`ChiUn`, `ChiUns` and `DutSVVA`:** their modules put verbs' grammar codes with their Strong's numbers, as in "H1254 H8804" or "G1080 G5656", so tapping the word listed the code as another word. Move them to the third field, where the KJV keeps them (`TH8804`, `TG5656`), with `node scripts/move-grammar-codes.js ChiUn ChiUns DutSVVA`, which `npm test` checks. Our copies of `ChiUn` and `ChiUns` are from version 3.0 of their modules. Version 3.1 replaced about three-quarters of the Greek codes with Robinson codes (`V-AAI`), and those were copied in from it, apart from the 91 verses of `ChiUns` where 3.1 has different words. Converting 3.1 puts its Robinson codes in the third field by itself, and the script moves the codes that are left.
- **`GerSch`:** its module leaves out the letter of a word's second Strong's number: "H2549 3117" should be "H2549 H3117". Four numbers are codes for the grammar instead, and go after the Strong's numbers: `TH8765` in Genesis 41:34, `TH8799` in Genesis 43:34, `TH8804` in Leviticus 22:14 and `TH8688` in Psalm 144:13. There's no script for this, but `npm test` checks it.
- **`engNET2016eb`:** the Strong's numbers in its module's Exodus 3:14 are broken. Each "I am" should have H1961, and "this" H3541. There's no script for this, but `npm test` checks it.
- **`myajvb1840eb`:** its module joins some Strong's numbers with "+": "H5612+1697" should be "H5612 H1697". There's no script for this, but `npm test` checks it.
- **`Vulgate`:** its module has two versions of the Psalms in each verse. Only the Gallican one is kept, as the Hebrew one is `Vulgate_HebPs`. There's no script for this.
- **`JapKougo`, `SpaRV1909`, `NorthernAzeri`:** their modules mark the psalms' own titles, such as "Salmo de David", as headings, which the converter leaves out. Ours still have them, so don't replace the whole file. Copy across only the verses you need, and keep the titles.

## Checking the result

1. See how much changed since the last version. This counts the verses, and lists the first 20:

    ```
    git show HEAD:public/bibles/ESV.json > /tmp/before.json
    node -e '
    const [ before, after ] = process.argv.slice( 1 ).map( ( file ) =>
    	JSON.parse( require( "fs" ).readFileSync( file ) ).books );
    const changed = [];
    for ( const book of new Set( [ ...Object.keys( before ), ...Object.keys( after ) ] ) ) {
    	const a = before[ book ] ?? [], b = after[ book ] ?? [];
    	for ( let c = 0; c < Math.max( a.length, b.length ); c++ ) {
    		const x = a[ c ] ?? [], y = b[ c ] ?? [];
    		for ( let v = 0; v < Math.max( x.length, y.length ); v++ ) {
    			if ( JSON.stringify( x[ v ] ) !== JSON.stringify( y[ v ] ) ) {
    				changed.push( `${ book } ${ c + 1 }:${ v + 1 }` );
    			}
    		}
    	}
    }
    console.log( changed.length, "verses changed", changed.slice( 0, 20 ) );
    ' /tmp/before.json public/bibles/ESV.json
    ```

    With the same module, expect none if the file was made by the current converter. Files made before December 2026 can differ in their spacing and punctuation, or get back words that were missing, as the converter has improved since. Look into anything else, especially missing words and verses with the wrong number.

2. Run `npm test`. Some tests read the Bibles, and GitHub skips those as it doesn't download them, so they only run on your computer.

3. Open it with `npm run dev`. Look at a psalm with a title, a chapter from each testament, and select a word if it has Strong's numbers.

There's no need to clear any caches. The build gives the data a new version when anything in `public/bibles` changes, so visitors get the new text.

## Adding a new Bible

1. Check its licence lets us publish it. See [LICENSE.md](../LICENSE.md).
2. Convert it, as above.
3. Add it to `bible.Data.supportedVersions` in `src/data/bible.js`. The key has to match the file's name exactly, including capitals:

    ```
    ESV: {
    	code: 'ESV',
    	name: 'English Standard Version with Strongs Numbers',
    	language: 'en',
    	strongs: true,
    	tongue: 'en',
    },
    ```

    - `code` is its usual abbreviation: two or three capitals, or digits after the first letter. No other Bible can use it, unless it's the same translation, which needs listing in `src/data/version-codes.test.js`.
    - `language` sets the names of the books. Names for a new language go in `bible.Data.bookNamesByLanguage`, in the same file.
    - `strongs: true` adds the * to its name, and makes it one of the default versions. Only use it for the whole Bible, with numbers that are right.

## Bibles that aren't from SWORD modules

These can't be made again with the steps above.

| File | Where it's from |
| --- | --- |
| `original` | The Hebrew is from [morphhb](https://github.com/openscriptures/morphhb) and the Greek is [Tischendorf's 8th edition](https://github.com/morphgnt/tischendorf), without points and accents. How they were combined isn't recorded. Seven Hebrew verses were put back by hand in #57. |
| `accented` | The same texts, with points and accents. |
| `BSB` | [bereanbible.com](https://bereanbible.com/). How it was converted isn't recorded. |
| `REV` | The Revised English Version, used by permission of [Spirit & Truth Fellowship International](https://revbible.com/about). Converted from their JSON export by `scripts/rev-to-json.py`, which says how to get the export and what the conversion leaves out. |
| `MHL` | Mark Morris's literal translation of the Hebrew, converted from text files by a script that isn't in this repository. |
| `LC` | The Literal Consistent translation. It isn't a Bible in the usual format, but a list of how to translate each Hebrew and Greek word. |
| `NMV_strongs`, `NMV_KJV_strongs` | The Persian New Millennium Version, with Strong's numbers matched to it from other Bibles. How these files were made isn't recorded. |
| `byzparsed` | The Byzantine Majority Text, with Strong's numbers and morphology. Its source isn't recorded. |
