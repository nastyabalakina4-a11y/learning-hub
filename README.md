# Learning Hub

Telegram Mini App that brings learning and interactive activities together in one place.

## Main menu

- 🇷🇸 **Serbian** — existing Serbian A1–A2 learning app, migrated from [srpski](https://github.com/nastyabalakina4-a11y/srpski).
- 🇬🇧 **English** — English learning track (to be developed).
- 🎮 **Game** — standalone game module (source ZIP is expected).

## Product goals

- One Telegram Mini App with a clear home screen and three sections.
- Keep each learning/game module isolated so it can be developed and tested independently.
- Preserve the existing Serbian app's lessons, vocabulary, audio, games, progress and PWA assets during migration.
- Support Telegram WebApp while remaining usable in a regular mobile browser where practical.

## Planned structure

```text
learning-hub/
├── index.html              # Main menu / app entry point
├── assets/                 # Shared styles, icons and images
├── modules/
│   ├── serbian/            # Migrated Serbian course and its assets
│   ├── english/            # English course (planned)
│   └── game/               # Game module (pending source archive)
└── README.md
```

The exact module structure will be adjusted after reviewing the source app and game archive, so that relative paths, audio, service worker behavior and saved progress are not broken.

## Status

- [x] GitHub repository created.
- [x] Initial project plan documented.
- [ ] Inspect and migrate the Serbian app.
- [ ] Build the main menu and navigation.
- [ ] Add the English learning section.
- [ ] Inspect and integrate the game archive.
- [ ] Test in Telegram WebApp and mobile browser.
- [ ] Configure hosting and Telegram Mini App launch.

## Source projects

- Serbian course: https://github.com/nastyabalakina4-a11y/srpski
- Game: pending ZIP upload

## Development notes

Do not modify the original `srpski` repository during migration. Changes should be made in this repository only.
