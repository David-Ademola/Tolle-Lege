# Tolle Lege

An offline Android reading companion for a Catholic lay-formation curriculum: a daily reading goal and
streak, any book imported from PDF, EPUB, TXT or Markdown, sentence highlights and bookmarks,
Douay-Rheims cards for Scripture references, the curriculum's six phases, and a daily alarm. No accounts,
no cloud, no analytics; everything lives in SQLite on the phone.

Built with Expo (SDK 58) and Expo Router. Android only.

## Develop

```bash
npm install                 # also builds the PDF importer page (scripts/build-importer.mjs)
npx expo run:android        # build and install a development build on a connected phone or emulator
npx expo start              # then start Metro for that build
```

The app needs a development build, not Expo Go: it has native code of its own (the alarm module) and
native libraries Expo Go doesn't include. Rebuild after changing anything native (`modules/`, a new
native dependency, `app.json` plugins). JavaScript changes reload as usual.

Before calling a change done:

```bash
npx tsc --noEmit            # typecheck
npx expo lint               # lint
npm test                    # unit tests (Jest, with Node's SQLite standing in for the phone's)
npm run perf                # optional: a 2,000-page book through import, search, reading and backup
```

The alarm module has Kotlin unit tests too:

```bash
cd android && ./gradlew :reading-reminder:testDebugUnitTest
```

## Layout

| Path                        | What                                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `src/app/`                  | Screens (Expo Router): the four tabs, reader, import, flashcards, alarm setup |
| `src/books/`                | Books, sections, paragraphs, highlights, bookmarks, search (SQLite)           |
| `src/import/`               | Importers; PDF and EPUB run in a hidden WebView (`src/import/webview`)        |
| `src/reader/`               | The shared paragraph renderer, selection sheet, Scripture card                |
| `src/reading/`              | Today's chunk, streak, stats, schedule, positions                             |
| `src/scripture/`            | Citation detection, book names, Psalm numbering, Douay-Rheims lookup          |
| `src/home/`, `src/library/` | Home hero and quotes; library cards, phases, reordering                       |
| `src/reminder/`             | Alarm rule, permissions, sound                                                |
| `src/backup/`               | Backup file, restore, reset progress                                          |
| `src/db/database.ts`        | Schema migrations (append only)                                               |
| `modules/reading-reminder/` | Local Expo module (Kotlin): the daily alarm                                   |
| `assets/bible/`             | The Douay-Rheims lookup table (generated, see below)                          |

`android/` is generated (Continuous Native Generation) and not committed; configure native behaviour in
`app.json` and in the local module.

## The Douay-Rheims table

`assets/bible/douay-rheims.db` is built from Project Gutenberg's public-domain Douay-Rheims
([eBook #1581](https://www.gutenberg.org/ebooks/1581), Challoner revision). The build checks every book,
chapter and verse number before writing. To rebuild:

```bash
curl -L -o pg1581.txt https://www.gutenberg.org/cache/epub/1581/pg1581.txt
node scripts/build-bible.mjs pg1581.txt
```

This also rewrites `src/scripture/bible-version.ts`, a hash of the table's contents; installed apps copy
the new table under that name, so commit both files together.

## Release builds

Builds and Play Store submission run on EAS; no local Android Studio is needed. Use `npx eas-cli@latest`
in place of `eas` if it isn't installed globally.

### Once

1. A Google Play developer account, and the app created in Play Console with package
   `com.tollelege.formationreader`.
2. `eas login`. The first `eas build` links the project to your Expo account (it adds the project id to
   `app.json`; commit that).
3. Signing: on the first Android build, choose **Generate new keystore**. EAS keeps it. Download a copy
   for safe keeping with `eas credentials` → Android → production → _credentials.json: Upload/Download_ →
   _Download credentials from EAS to credentials.json_. Store it somewhere private, never in this
   repository. Google Play App Signing holds the app's signing key; this keystore is the upload key.
4. For `eas submit`: create a Google service account with access to the app in Play Console, download its
   JSON key, and add it with `eas credentials` → Android → production → _Google Service Account_ →
   _Set up a Google Service Account Key for Play Store Submissions_.

### Each release

1. Raise `version` in `app.json` (the version users see, e.g. `1.1.0`). Version codes are counted by EAS
   (`appVersionSource: remote`, `autoIncrement`), so there's nothing else to bump.
2. Check: `npx tsc --noEmit && npx expo lint && npm test`.
3. Build the store bundle: `eas build --platform android --profile production` (an `.aab`).
4. Submit: `eas submit --platform android --profile production`. It uploads to the **internal testing**
   track as a **draft** (see `eas.json`); review and roll it out, or promote it, in Play Console.

To try a release build on a phone without the store: `eas build --platform android --profile preview`
gives an installable `.apk`.

### Play Console notes

- **Exact alarms.** The app uses `SCHEDULE_EXACT_ALARM` (granted by the user in system settings, which
  the app's alarm setup screen walks through), not the restricted `USE_EXACT_ALARM`. The daily reading
  alarm is the app's core reminder feature.
- **Data safety.** The app collects and shares no data: no accounts, network calls or analytics. Backups
  are files the user saves and moves themselves.
- **Notifications.** Asked for on Android 13+ for the alarm.
