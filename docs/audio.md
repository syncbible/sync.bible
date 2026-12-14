# Audio

sync.bible can read a chapter aloud, starting from the beginning or from any verse, depending on the bible version and audio files available.
Some have verse timings, others don't.

- Hover over a chapter title and click the speaker icon to listen to the chapter.
- Hover over a verse and click the speaker icon under the verse number to listen from that verse.
- The speaker icons only appear when there's something to play: a recording for the version, or a text-to-speech voice for its language on the device.
- The player at the bottom of the screen lets you pause, skip chapters, pick a recording, change the speed and carry on to the next chapter automatically.
- The download button in the player opens **Offline listening**, where you can download a whole book of the Hebrew and Greek recordings, and see and remove downloads. See [Offline listening](#offline-listening).

The code lives in `src/lib/audio` (sources, the player and offline listening), `src/components/audio-player` / `src/components/audio-button` (UI) and `public/sw.js` (serving saved audio).

The player's text follows the interface language, like the rest of the app. Its strings, including recording names, notes and error messages, are keyed by their English text in `src/locales`. Narrators' names are passed in as `{narrator}` so they aren't translated. When adding a recording or a message, add its English text to every locale file.

## Sources

Sources are tried in this order for the version being read. The first one available is used, and the user's choice is remembered per version.

| Source | Versions | Verse level | Needs | Licence |
| --- | --- | --- | --- | --- |
| [openbible.com](https://openbible.com/audio/) | BSB (7 narrators), KJV (2 narrators) | Yes, with generated timings (see [Generating verse timings](#generating-verse-timings)) | Nothing | Public domain |
| [Global Bible Tools](https://github.com/globalbibletools/study-app), hosted on our CloudFront | Hebrew OT and Greek NT versions (e.g. Original, WLC, TR, SBLGNT) | Yes | Nothing | Hosted with Global Bible Tools' permission, see below |
| Browser text to speech | Every version, where the device has a voice for its language | Yes | A voice for the language on the device | n/a |

### Global Bible Tools (Hebrew and Greek)

These are the recordings used by the Global Bible Tools study app. We have permission to host a copy in our own private S3 bucket, served through CloudFront. The bucket is private and only the CloudFront distribution can read it. We will keep an eye on usage and adjust approach if usage is too costly.

| Recording | Text | Coverage |
| --- | --- | --- |
| Abraham Shmueloff | Hebrew | Whole Old Testament |
| Rabbi Dan Beeri | Hebrew | 29 Old Testament books |
| Theo Karvounakis | Textus Receptus, modern pronunciation | Whole New Testament |
| Jonathan Hohstadt | Statistical Restoration GNT | Matthew |

They're offered for versions whose language is Hebrew (`hbo`) in the Old Testament or Greek (`grc`) in the New Testament. The player notes when the Greek recording reads a different text from the one on screen (for example, the Original NT is Tischendorf's 8th edition).

To pick up new or updated recordings from Global Bible Tools:

```sh
# Copy any new books into the bucket (needs AWS credentials for the bucket)
scripts/mirror-gbt-audio.sh <bucket> <aws-profile>

# Update the verse timings the app uses, then commit public/audio-timings
node scripts/fetch-gbt-audio-timings.js
```

The verse timings live in `public/audio-timings/gbt`, so the player has them without fetching anything from the bucket. `index.json` there also records the size of each book's MP3s, which the app shows before an offline download.

To keep costs down, a CloudFront Function (`cloudfront/block-audio-hotlinking.js`, deployed as `sync-bible-block-audio-hotlinking` on the viewer request of the distribution) returns 403 when another website embeds the audio. Requests from sync.bible, localhost and requests with no Referer are allowed. To change it, update the code in CloudFront, test it, then publish it.

The study app's code is public domain (CC0), and Global Bible Tools (contact@ethnos.dev) are happy for sync.bible to host and serve copies of the audio files, most of which are public domain.

#### Christophe Rico (awaiting permission)

Global Bible Tools also publish Christophe Rico's Greek readings of 12 New Testament books (recording id `PCR`). These are owned by the Polis Institute (polisjerusalem.org), and hosting copies needs approval from its Executive Committee, which we are requesting. Until it's approved they are not in the bucket or the app, and `PCR` is excluded in both `scripts/mirror-gbt-audio.sh` and `scripts/fetch-gbt-audio-timings.js`. If permission is granted, remove it from those exclusion lists, re-run both scripts, and add the recording back to `GBT_RECORDINGS` in `src/lib/audio/sources.js`. Check whether the permission also covers listeners keeping copies on their devices: anything served from our CloudFront can be saved for [offline listening](#offline-listening), so if it doesn't, see the review note there before adding it.

## Offline listening

Audio from our own CloudFront distribution (the Global Bible Tools recordings) can be downloaded a book at a time onto the listener's device, so it plays offline and repeat listening doesn't download it again. openbible.com doesn't allow other sites to read its files (it sends no CORS headers), so BSB and KJV audio can't be saved; browsers still reuse what they've recently played from their own cache. Text to speech works offline where the device's voice doesn't need a connection.

Downloads go in one cache, `sync.bible.audio.downloads`, which is kept when the app updates. It holds the whole books the listener chose to download, with their verse timings and `audio-timings/gbt/index.json` (so the app still knows the recording exists offline after an update). There's no limit: the listener removes books in the Offline listening panel.

Chapters aren't saved automatically as they're played. The audio element streams them in byte ranges, so saving a whole chapter would mean downloading it a second time, doubling what each played chapter costs to serve.

- The Offline listening panel shows each book's size before downloading (e.g. Ruth 4 MB, Genesis 66 MB, Psalms 96 MB in Hebrew), download progress, the downloaded books, how much space offline audio uses and how much the browser has available. Downloading a book again after an interrupted download only fetches the chapters still missing.
- The first download asks the browser to keep its storage (`navigator.storage.persist()`), so it's less likely to be cleared when space runs low. Browsers can still clear it: Safari may remove a site's data after about 7 days without a visit unless the app is added to the home screen. The panel tells listeners this.
- `public/sw.js` answers requests for saved audio from the cache, including the byte ranges the audio element asks for when it starts or seeks, and fetches anything else from the network as normal. Audio is never pre-cached when the app installs. Verse timings (`/audio-timings/`) are fetched from the network first, refreshing any copy saved with a download, and come from the saved copy only when offline.
- The app requests our CloudFront files with CORS (`crossOrigin="anonymous"`). openbible.com files are requested without it, because that host doesn't allow it.

### CloudFront CORS

Saving files needs the browser to be allowed to read them, so the distribution has a response headers policy, `sync-bible-audio-cors` (`cloudfront/audio-cors-response-headers-policy.json`), attached to its default behaviour, which also allows `OPTIONS` requests. It allows any origin: the files are public, and the hotlinking function above still refuses other websites. S3 doesn't answer CORS preflight (`OPTIONS`) requests, so the hotlinking function answers them itself with a 204, and the policy adds the CORS headers. The app doesn't normally send preflight requests, but this keeps them from failing. To recreate it:

```sh
aws cloudfront create-response-headers-policy --response-headers-policy-config file://cloudfront/audio-cors-response-headers-policy.json
```

Then set `ResponseHeadersPolicyId` on the distribution's default cache behaviour and add `OPTIONS` to its allowed methods.

### Review this if the licensing changes

Offline listening assumes every file served from our CloudFront distribution may be kept by listeners: today these are public domain, or hosted with Global Bible Tools' permission. **If any audio that isn't licensed for listeners to keep copies (for example, licensed for streaming only) is served in future, review this approach before serving it.** Options include serving it from a different host or path that `canSaveOffline()` in `src/lib/audio/offline.js` and `AUDIO_ORIGIN` in `public/sw.js` don't match, or adding a per-recording flag that turns off saving, and checking whether the browser's own cache is acceptable under that licence.

## Generating verse timings

openbible.com's BSB and KJV recordings come without verse timings, so without help the player can't start them from a verse or highlight verses. All nine of them now have generated timings. `scripts/verse-timings/align.py` generates timings for chapter recordings like these:

1. Whisper (via [faster-whisper](https://github.com/SYSTRAN/faster-whisper), MIT licence, `small.en` model on the CPU) transcribes the chapter with a timestamp for every word.
2. The words are matched against the verse text from `public/bibles` (numbers spelled out, punctuation removed), so small differences between the text and the reading, chapter announcements and mis-heard names don't matter.
3. Each verse starts at the first of its opening words that is matched together with the word after it. A lone matched word is often a common word ("the", "may") matched in the wrong verse, so it isn't trusted. Verses with too few matched words are flagged as estimated.
4. Whisper occasionally skips a stretch of a recording (about 10 seconds of the KJV Psalm 119 recording; most of some short psalms read by the synthetic voices). Audio is decoded with the `ffmpeg` command (faster-whisper's own decoder stops after a few seconds of some files, such as David's), and a chapter with a long gap in its transcript is transcribed again with Whisper's voice activity filter. For verses still unmatched, just the stretch between their timed neighbours is transcribed again, with a little decoding randomness, then with the filter, and finally in pieces of about 10 seconds cut at pauses. Only verses still unmatched after that are placed between their neighbours in proportion to their length.
5. Verses missing from the text in `public/bibles` (gaps in the data, such as BSB Psalm 119:1, or verses a translation leaves out, such as BSB John 5:4) are placed between their neighbours as if of typical length, so the player can still start near them. A missing first verse starts at 0:00.
6. Whisper's word times can be a few tenths of a second out, so each start is moved to just before the speech that follows a nearby pause (found with ffmpeg's `silencedetect`), when there is one.
7. Quality figures per chapter: how many words matched, how many starts sit just before speech that follows a pause, verses flagged for low coverage, estimated starts or an implausible reading speed, and `--verify N` checks that transcribe a short clip around N random verse starts (plus every flagged verse) on its own and report how far after the start the verse's first words are heard.

Output is in the same format as `public/audio-timings/gbt` (an array of chapters, each an array of verse start times in seconds, `null` where a verse has no timing), plus a `report.json` with the quality figures.

The app reads the timings from `public/audio-timings/openbible/<recording folder>/<book code>.json` (for example `souer/Gen.json`), for the books listed in `public/audio-timings/openbible/index.json`. Chapters or books without timings still play, from the start of the chapter.

```sh
python3 -m venv .venv && .venv/bin/pip install -r scripts/verse-timings/requirements.txt
# MP3s downloaded from openbible.com/audio/<narrator>/ into a folder, e.g. BSB_08_Rut_001.mp3
.venv/bin/python scripts/verse-timings/align.py --version BSB --audio-dir <folder> \
    --file-prefix BSB --books Rut,Psa:119,Jhn --out <output folder> --verify 3 \
    --cache-dir <transcripts folder>

# A whole recording, downloading each chapter as it goes, straight into the app's folder.
# Re-running carries on where it stopped; --redo times chapters again.
.venv/bin/python scripts/verse-timings/align.py --version BSB --file-prefix BSB --books all \
    --audio-dir <download folder> --audio-url https://openbible.com/audio/souer/ \
    --out public/audio-timings/openbible/souer --report <report.json> --cache-dir <transcripts folder>
python3 scripts/verse-timings/build-index.py   # then commit public/audio-timings/openbible
```

The **Generate verse timings** GitHub Actions workflow does this on GitHub's runners instead. It is kept on its own branch, `verse-timings-workflow` (in `.github/workflows/verse-timings.yml` there), so it doesn't reach `main`: it splits the recordings listed in `scripts/verse-timings/run.json` into about 16 jobs each (`scripts/verse-timings/plan-jobs.py`), runs them in parallel and commits the timings, plus quality reports in `scripts/verse-timings/reports` (kept only on that branch), back to that branch, from where they can be merged into this one. It runs when `run.json` changes on the `verse-timings-workflow` branch, or by hand from the Actions tab once the workflow file is on the default branch. Books already fully timed are skipped, so running it again carries on where it stopped. To time another narrator, add it to `run.json`; to time particular chapters again, give a recording a `"redo"` list such as `"Gen:10+25,Num:32"`. On GitHub's runners it times audio about 7 times faster than real time, so both recordings took about 2 hours across 20 parallel jobs.

`--cache-dir` keeps each chapter's transcript, so the matching can be changed and re-run in seconds without transcribing again.

It runs about 4 times faster than real time on 4 CPU cores (`small.en`; `base.en` is about twice as fast but put 3% of verse starts more than a second out in a test). A whole recording (75–90 hours) takes about a day on such a machine, or much less with a GPU or by running books in parallel.

Status: all nine openbible.com recordings are timed (phases 2 and 3). Every verse in `public/bibles` has a start time (BSB Psalm 117 has no verses there, so it has none). Quality, from `scripts/verse-timings/reports` on the `verse-timings-workflow` branch:

| Recording | Audio | Words matched | Starts at a pause | Checked starts within −0.5 to +1 s | Estimated verses |
| --- | --- | --- | --- | --- | --- |
| BSB, Bob Souer (`souer`) | 69 h | 98.5% | 87% | 90% | 0.4% |
| BSB, Barry Hays (`hays`) | 86 h | 98.3% | 87% | 86% | 0.3% |
| BSB, Jordan Gilbert (`gilbert`) | 72 h | 97.7% | 92% | 89% | 0.6% |
| BSB, David (`david`) | 79 h | 98.3% | 71% | 87% | 0.3% |
| BSB, Arabella (`arabella`) | 77 h | 98.0% | 90% | 89% | 0.3% |
| BSB, Sophia (`sophia`) | 80 h | 96.8% | 88% | 90% | 0.4% |
| BSB, Frederick Surrey (`bsb_frederick_surrey`) | 73 h | 97.2% | 92% | 92% | 0.4% |
| KJV (`kjv`) | 93 h | 97.6% | 92% | 86% | 0.2% |
| KJV, Sophia (`kjv_sophia`) | 87 h | 94.8% | 90% | 93% | 0.2% |

"Words matched" is from the first transcription of each chapter; chapters re-transcribed in the repair steps match better than it shows. The checks are about 1,300 per recording; most starts outside the window were the check itself being off (its word times can be out by a second), and starts placed early are usually about a second early. Estimated verses, mostly in lists of names (genealogies, 1 Chronicles, Joshua's town lists, Nehemiah), are placed between their neighbours and can be a second or two out. David leaves short pauses between verses, so fewer of his starts are detected at a pause.

## Other options considered

- **Bible Brain (Faith Comes By Hearing)** – audio in 1,800+ languages, some with verse timestamps, but it needs an API key and our key request went unanswered. Support for it was removed; it could be added back if a key becomes available.
- **API.Bible (American Bible Society)** – has an audio endpoint and a free key, but only a small number of audio bibles, non-commercial terms and required usage reporting (FUMS).
- **LibriVox / Internet Archive** – public domain volunteer readings of the KJV, ASV, WEB and others. Free, but file naming and chapter splits are inconsistent, so each version would need a hand-built index.
- **WordProject** – chapter MP3s in about 40 languages, but copyrighted and requires permission to embed.
- **Self hosting** – openbible.com's recordings could be copied to our own storage (they're public domain) if we want to control availability or add verse timings.
