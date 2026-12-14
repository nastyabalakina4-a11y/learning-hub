# Serbian course module

Migrated from [nastyabalakina4-a11y/srpski](https://github.com/nastyabalakina4-a11y/srpski).

## Included

- `index.html` — course home
- `a1.html`, `a2.html` — A1 and A2 lessons
- `exam.html` — level test
- `games.html` — practice games
- `rechnik.html`, `slovar.html` — dictionary and personal vocabulary
- `vocab.json`, `sync.js` — vocabulary data and Telegram CloudStorage sync
- `manifest.webmanifest`, `sw.js`, icons — PWA support
- `audio/index.json` — audio pronunciation index

## Audio

The source repository contains 2,886 MP3 files (about 22.7 MB). To avoid duplicating all audio binaries, the course currently loads the audio index and MP3 files from the original public `srpski` repository using raw GitHub URLs. Keep that repository public and preserve its `audio/` folder for pronunciation playback.

## Run

Serve this folder over HTTP(S), then open `index.html`. The course pages use relative links and share the local `sync.js` and `vocab.json` files.
