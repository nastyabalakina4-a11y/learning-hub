# Learning Hub

Telegram Mini App for language learning and interactive experiences.

## Modules

- 🇷🇸 **Serbian** — migrated A1–A2 course, lessons, vocabulary, dictionary, exam and practice games. Open `modules/serbian/index.html`.
- 🇬🇧 **English** — planned.
- 🎮 **Ulvi: Through the Mirror** — game prototype in `modules/game/index.html`.

## Migration status

The Serbian app's HTML, JavaScript, JSON, PWA manifest and icon files are stored in `modules/serbian/`. Audio files (about 2,886 MP3s) remain hosted in the original `srpski` repository and the migrated course loads them from there, avoiding duplication of 22+ MB of media.

The original `srpski` repository has not been modified.

## Development

The app modules are kept separate so each can be developed and tested independently. Telegram WebApp integration and the shared home screen are next steps.


<!-- Trigger a fresh GitHub Pages deployment: 2026-12-14-1604 -->
