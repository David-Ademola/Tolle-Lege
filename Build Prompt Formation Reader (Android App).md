# Build Prompt: Formation Reader (Android App)

*Paste everything below the line into Claude Code, Claude Pro, or Google AI Studio, and attach the files listed in section 12.*

---

## 1. Your role and how to work

You are a senior mobile engineer. Build a production-quality **offline-first Android app** called **Tolle Lege**, a personal reading companion for a Catholic lay-formation curriculum. A working web prototype exists and is the reference for behavior, look and feel. Reproduce its features faithfully, then fix the limits noted in section 10.

**Process:** first reply with a short plan (stack choice, architecture, milestones) and any blocking questions. Then build in milestones (section 11), keeping the app runnable after each one. Do not skip features. Do not add features I did not ask for.

**Stack:** use React Native with Expo (development build, not Expo Go) or Flutter. If you propose Capacitor wrapping the web prototype instead, say why, and still implement the native alarm (section 7) with a native plugin. Use SQLite for books and highlights. Everything works offline. No accounts, no cloud, no analytics.

## 2. Product summary

The user reads long theological texts (Dei Verbum, the Catechism, Aquinas, Church Fathers) on a daily schedule. The app keeps a daily reading goal and streak, lets the user import any book (PDF, EPUB, TXT/MD), highlight sentences, bookmark places, search, and see Scripture references as floating Douay-Rheims cards. It must feel like reading an old book, not a SaaS app.

**Not in scope:** a Bible reader (the Bible is a hidden lookup only), text-to-speech (possible paid add-on later), user accounts, cloud sync.

## 3. Design system

**Mood:** aged parchment, manuscript, quiet. Rubric red for emphasis, gilt gold for dividers and accents. No gradients on UI chrome, no card-heavy SaaS look, no all-caps labels.

**Colors (light / dark):**

- parchment `#EDE3CB` / `#221B13`; parchment-2 `#E4D6B6` / `#2B2217`
- ink `#362C1F` / `#E8DCC0`; ink-soft `#6E5F49` / `#B7A886`
- rose (bars) `#E6D3C7` / `#33261F`
- rubric `#7C2E22` / `#DD9280`; gilt `#9C7A2E` / `#D9BB6E`
- hairline `rgba(54,44,31,.16)` / `rgba(232,220,192,.14)`
- Follow the device theme by default, with a setting: Match device / Always light / Always dark.
- A very subtle paper-grain overlay (about 5% opacity, multiply blend) on the light theme.

**Typography:**

- Book text (reading views, chapter headings, drop caps, article labels, the Scripture card): **Caslon Antique** (attached TTF), fallback Libre Caslon Text. The font has only basic ASCII, so curly quotes, dashes, § and accents fall back automatically per glyph.
- All other UI: **Libre Caslon Text** (400, 600, italic); display headings: Libre Caslon Display. Bundle fonts locally.
- Reading defaults: 1.1rem, line-height 1.8, max line length about 62ch, centered column, first letter of each chunk as a rubric-red drop cap.

**Navigation:** bottom bar with **four icon-only tabs** (no labels, but include accessibility labels): Home, Today, Library, Settings. Use the attached SVGs. Active = rubric, inactive = ink-soft. Filled icons use `currentColor`; the settings icon is stroke-based.

**Motion:** a light 350 ms fade/settle when changing tabs; bottom sheets slide up in 250 ms. Nothing else.

## 4. Screens

### Home

- The attached **Chi-Rho SVG** (laurel wreath, recolored to gilt) at the top, about 96 px.
- A hero card with the attached **artwork** (sepia-tinted, darkened scrim) and a **quote of the day** over it in italic Libre Caslon Display, with the source below in gilt. Gilt 1 px border.
- Quote pool = built-in quotes (14 seed quotes, section 9) plus any user highlights flagged "add to home". Pick with `dayOfYear % poolLength`.
- Three small stat cards: day streak, % of the current book, daily goal in minutes.
- Button "Continue today's reading" (goes to Today).
- Link "Pick Up Where You Left Off" (visible once a last-read position exists) opening the reader at that paragraph.
- One line of stats: total words read, recent words/day (last 14 active days; before any data, use goal minutes x 200), and a projected finish date for the current book. Backfill total words from existing progress on first run.
- Header bar shows the current book's title and a streak label.

### Today

- Book chips (horizontally scrollable) to switch the current book; hidden when only one book exists.
- Book title and author, a thin progress bar with a caption ("Beginning", "42% through ...", "Complete").
- The day's chunk of text: **chunk size = goalMinutes x 200 words**, starting at the book's saved word position, rendered with chapter labels, article labels (§n, only for books that have them) and a drop cap.
- Buttons: "Mark today's reading complete (\~N min)" and "Open full text".
- Marking complete advances the saved position by the chunk, records stats, updates the streak (section 6). A book can be marked only once per day.
- Goal choices: 10, 15, 20, 30, 45, 60 minutes.

### Library

- Search box ("Search all books..."): case-insensitive substring search across all books, starts at 3 characters, 300 ms debounce, 60 result cap, snippets of about 130 characters, tap to open the reader at that paragraph.
- Book list: each card shows title, author or "Uploaded - N sections", "reading now" badge, a star to make it the current book, an X to remove (uploaded books only, with an **in-app confirm dialog**), and a chevron to open the full-text reader.
- "+ Add a book" card: import PDF, EPUB, TXT or MD (section 5).
- **Highlights** section with a "Study as flashcards" link, and **Bookmarks** section (section 8).
- **The six phases** (from the attached curriculum file): each phase has a title, description and a checklist of primary texts. Items matching a library book by title words show an "Open" link and auto-tick when that book is 99% read.

### Settings

- Daily reading goal; reminder time (default **19:00**); alarm sound upload; appearance.
- Weekly schedule: for each weekday choose which book is read (or none). On a scheduled day, Today opens that book, but the user may still switch manually that day.
- Reading settings: text size (0.9 to 1.5), line spacing (1.5 to 2.3), side margins (0 to 40 px), applied to Today and the reader.
- Rest days: seven weekday toggles, Sunday on by default.
- Highlight color labels (7 editable names).
- Backup export / import, and reset progress (with in-app confirm).

## 5. Importing books

- **PDF:** extract text per page with a PDF library. Group text into lines by y-position, and start a new paragraph when the gap between lines exceeds 1.6x the page's median line gap. Show a progress screen ("Reading page X of Y").
- **Chapters:** prefer the PDF outline/bookmarks (map each to the first paragraph on or after its page). Otherwise detect headings: a short line (under 70 chars) starting with CHAPTER, PART, BOOK or SECTION plus a numeral, or a short all-caps line. Otherwise treat the book as one section. Metadata title/author if present, else the filename.
- **EPUB:** read the OPF spine in order; each spine item becomes a section titled by its first h1/h2/h3; paragraphs from `<p>` elements.
- **TXT/MD:** split paragraphs on blank lines; use the same heading heuristic.
- Scanned PDFs with no text layer: show a clear error explaining this (OCR is out of scope for v1).
- Store every book as sections `{chapterTitle?, articleNumber?, text}` with paragraphs separated by blank lines. Large books (thousands of pages) must import without freezing the UI (use background work and chunked writes).
- **Built-in book:** *Dei Verbum* with its 26 articles, chapter titles and § labels (supply from the attached PDF).
- Always escape book text before rendering. Never inject raw text as HTML.

## 6. Streak, schedule and progress logic

- Streak counts **days**, not books. The first completion on a given day increments the streak if the previous streak date was yesterday, **skipping rest days** (look back up to 8 days, ignoring rest weekdays). Otherwise the streak resets to 1. Completing a second book the same day does not increment again.
- Per-day tracking of which books were completed, reset at midnight.
- Words read: total, plus a per-day map; pace = average of the last 14 active days.
- Scheduled book for today is applied once per day on first open.
- Per-book progress is a word index.

## 7. Daily reminder (must be native)

The web prototype could only ring while open. The real app must not.

- Schedule a **daily exact alarm/notification** at the user's time (default 19:00), skipping rest days, and skipping the day if reading was already completed.
- The user can upload an audio file (under a few MB) as the alarm sound; copy it into app storage and use it as the notification channel sound or play it on alarm. Include a Test button.
- Handle Android 12+ exact-alarm permission and Android 13+ notification permission with a friendly rationale screen. Reschedule after device reboot. Tapping the notification opens the Today tab.

## 8. Highlights, bookmarks and reading interactions (full-text reader)

The full-text reader shows the whole book with a chapter-jump dropdown, a "Today's place" button, and a "Find" button that opens an in-book search panel.

**Tap-to-select:** tapping a word selects its **whole sentence**, shown with a dotted rubric underline and a faint tint. Sentences end at . ! ? (followed by space, with optional closing quotes), but not after the abbreviations St, Dr, Mr, Mrs, Fr, cf, Cf, vs, No, Bk, ch, Ch, p, pp. Tapping another word in a different sentence **adds** that sentence to the selection; tapping a selected sentence deselects it. Multiple sentences may be selected across paragraphs.

**Bottom sheet** slides up as soon as anything is selected: a two-line preview of the selection, seven color dots each with its **custom label** underneath, a Bookmark button, an "Add to home" checkbox, "Remove highlight" (when any selected sentence is already highlighted) and Close. Tapping a color highlights all selected sentences at once. If the selection is already highlighted, the current color is ringed and tapping another recolors it. There is no always-visible toolbar.

**Highlight colors** (translucent washes on parchment): oxblood `rgba(124,46,34,.30)`, gilt `rgba(201,160,60,.45)`, forest `rgba(80,110,70,.34)`, ink blue `rgba(60,90,130,.32)`, plum `rgba(110,60,100,.32)`, ochre `rgba(196,120,40,.40)`, slate `rgba(90,100,110,.32)`. Default labels are the color names; the user can rename each (max 14 chars).

**Storage:** a highlight stores book, section index, paragraph index, character start and end within the paragraph, the text (first 400 chars), color index, home flag and an optional note. Tapping a highlight in the Library jumps to the exact paragraph and briefly outlines it. Highlights list shows color label, text, book, a note field, "Go to text", add/remove from home, and remove.

**Bookmarks:** saved from the bottom sheet (first selected sentence). Listed in the Library with a snippet; tapping jumps to the spot. Separately, track an automatic **last-read position** (first visible paragraph, saved about 500 ms after scrolling stops) that powers "Pick Up Where You Left Off".

**Flashcards:** from highlights in random order, show the first 55% of the sentence followed by an ellipsis; Reveal shows the full text with book, color label and note; "Got it" advances; "Again" re-queues the card.

## 9. Scripture reference cards (Douay-Rheims)

Use the attached `EntireBible-DR.json` (structure `Book -> chapter -> verse -> text`, 73 books, Douay-Rheims). **Strip the `*` footnote markers.** Store as a hidden lookup table. There is **no Bible reader, no Bible in the library, nothing browsable**.

**Detection** (in every reading view, including imported books): find citations such as `(John 14:9)`, `Rom. 16:26`, `1 Cor 10:12-14`, and lists such as `Eph. 2:18; 2 Peter 1:4`, `Ps. 21:29; 95:1-3`, `Luke 2:19, 51`. Rules: after a main reference, a **semicolon continues the list only when a full chapter:verse follows**; a **comma continues it only when a bare verse number follows that is not followed by a capital letter** (so "; 2 Peter" and ", 2 Peter" start a new reference). Each piece is individually tappable and shown in gilt. Unknown book names are ignored.

**Book names:** accept common abbreviations and modern names and map them to the Douay-Rheims names (1-2 Samuel = 1-2 Kings, 1-2 Kings = 3-4 Kings, Chronicles = Paralipomenon, Ezra = 1 Esdras, Nehemiah = 2 Esdras, Tobit = Tobias, Sirach = Ecclesiasticus, Song of Songs = Canticles, Isaiah = Isaias, Jeremiah = Jeremias, Ezekiel = Ezechiel, Hosea = Osee, Obadiah = Abdias, Jonah = Jonas, Micah = Micheas, Habakkuk = Habacuc, Zephaniah = Sophonias, Haggai = Aggeus, Zechariah = Zacharias, Malachi = Malachias, Maccabees = Machabees, Joshua = Josue, Revelation = Apocalypse).

**Psalm numbering:** citations use modern numbering. For Psalms 10-146 look up chapter minus 1; for Psalm 147 verses 1-11 use DR 146, and verses 12 onward use DR 147 with verse minus 11; others unchanged.

**Card:** tapping a reference shows a floating card **above the tapped word** (below it if there is no room), clamped to the screen, titled with the Douay-Rheims reference actually quoted, for example "Psalms 94:1-3 (Douay-Rheims)", with superscript verse numbers. Ranges show the first six verses, then an ellipsis. If a verse is missing, say "Not found under Douay-Rheims numbering." **Tap anywhere to dismiss**, and that tap must do nothing else. Tapping a reference opens the card instead of selecting a sentence.

**Seed quotes (home pool):** John 1:1; Augustine, *Confessions* ("Thou hast made us for Thyself..."); Job 19:25; Matthew 11:28; Augustine ("Late have I loved Thee..."); Psalm 23:1; 1 Corinthians 13:13; Teresa of Avila ("Let nothing disturb you..."); Ignatius of Antioch ("I am the wheat of God..."); Adoro Te Devote (attr. Aquinas); the Nicene Creed ("God from God, Light from Light..."); Dei Verbum 25 ("We speak to Him when we pray..."); Jerome ("Ignorance of the Scriptures is ignorance of Christ"); attr. St. Dominic ("Always speak to God, or about God").

## 10. Known limits of the prototype to improve

- Real native alarm (section 7) instead of in-app-only ringing.
- Highlights could span paragraphs; the prototype limits each to a single sentence.
- Today's chunked view and the full-text reader should share one renderer so highlights and sentence-tapping work in both.
- Backups should be able to include imported books (share sheet export/import of a single file), not only settings and highlights.
- Never use blocking system dialogs inside web views; use in-app dialogs.
- OCR for scanned PDFs: leave a clean extension point.

## 11. Milestones

1. Project setup, theme tokens, fonts, navigation, light/dark theme, settings storage.
2. Book model, Dei Verbum built in, Today view with chunking, streak, rest days, stats, progress.
3. Importers (PDF, EPUB, TXT/MD) with chapter detection and progress UI; Library list and search.
4. Full-text reader: chapter jump, in-book find, last-read position, bookmarks.
5. Tap-to-select sentences, multi-select, bottom sheet, seven colors with custom labels, highlight list, add-to-home, flashcards.
6. Douay-Rheims reference cards.
7. Home screen (quote pool, artwork, Chi-Rho, snapshots), weekly schedule, phase checklist with auto-link and auto-tick.
8. Native daily alarm with custom sound, permissions and reboot handling.
9. Backup/export/import, polish, accessibility, performance pass on a 2,000-page book, and release build instructions.

**Acceptance:** works fully offline; imports a 1,500+ page PDF without freezing; highlight positions survive changing the daily goal or reading settings; the alarm fires with the app closed; no feature listed above is missing.

## 12. Files to attach

`Dominican_Lay_Formation_Curriculum.md` (phases and texts), `Dei_Verbum.pdf`, `EntireBible-DR.json`, `caslon-antique-normal.ttf`, `Chi-Rho.svg`, `home.svg`, `todays-reading.svg`, `books-stack-of-three.svg`, `settings.svg`, the Christ-with-scroll artwork (JPEG), and, if the tool accepts it, the prototype's single HTML file as a behavioral reference.
