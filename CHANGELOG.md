# Changelog

All notable changes to Komponent Depo. Dates are YYYY-MM-DD.

## [Unreleased]

### Added
- **Part catalogue.** More than 190 common parts, from resistors and sensors to Arduino and ESP32 boards, motors and displays, ready to add. Search in English, Turkish or German ("temperature", "sıcaklık"), set how many you have and add them all at once. Parts you already own show their stock and are topped up.
- While you type the name of a new part, matching catalogue entries appear below it. One tap fills in the category, package and description.
- **What can I build?** *Project ideas* compares 24 small builds with your vault and puts the ones you can make right now on top: night light, parking sensor, self-watering plant, line-following robot, Wi-Fi weather station and more. Each has its parts with stock lights, the wiring pin by pin and a warning where something can break. *Start this project* turns it into a project, and what is missing goes on the shopping list.
- **New project, step by step.** Choose a ready idea, paste a parts list or plan your own: name it, pick parts from your vault and the catalogue in one search, then see what you have and what is missing before the project is created.

### Fixed
- A 22k resistor was taken for a 2.2k one (and 47k for 4.7k) when an order or a parts list was imported, because the decimal point was ignored.
- A line of a parts list no longer matches a longer part number (LM35 was taken for LM358), and a 10k potentiometer no longer stands in for a 10k resistor.
- Right after opening the part form, the cursor could jump back to the name while you were already typing in another field.

## [2.5.1] - 2026-12-29

### Fixed
- **Photos arrive much faster.** Openverse allows visitors without an account ten searches a day and refused every one of ours, and the app waited and asked again each time. It is now asked only when Wikimedia Commons has few photos of a part, at most once per part, and not again for a while once it says no. In our test the photos of the six example parts took 6 seconds instead of 19.

## [2.5.0] - 2026-12-28

### Added
- **One inventory on two devices.** Loading a backup now asks what to do. *Merge* brings the lists of your phone and computer together: parts that are only on one side are kept, and of a part changed on both the latest version stays. You see how many parts are new or newer before anything happens. Projects are merged too. *Replace* works as before, and both can be undone; until now, loading a backup removed the current list for good.
- **Paste a parts list into a project.** Copy the list from a project page, a chat or a KiCad, EasyEDA or JLCPCB parts file. Each line ("3x 10k resistor", "Servo: 2 pcs") is matched with your stock, by part number, name or value; a 1k resistor is never taken for a 10k one. You check every row first. Missing parts join the vault with 0 in stock, so the shopping list picks them up, and undo takes the whole list back.
- **Order file.** The shopping list downloads as a CSV with shop part number, name, quantity and package, for the parts list upload of shops like LCSC, DigiKey or Mouser. It says how many parts have no shop part number. When the parts arrive, *Import an order* reads the same file and adds them to stock.

### Fixed
- A part that was low and also short for a project appeared twice in the shopping list and was counted twice in the estimated total. It is now one line with the larger amount.

## [2.4.0] - 2026-12-27

### Added
- **Resistor calculator.** *Calculate* works out the resistor for an LED (supply voltage, LED colour, current, how many in a row) and shows its colour bands, or finds two resistors that lower a voltage, for example 5 V to 3.3 V for an ESP32 pin. It looks in your own stock first and tells you which drawer they are in. A warning appears when the resistor would get too hot.

## [2.3.0] - 2026-12-26

### Added
- Pin drawings: the sheet of a common part (555, op-amps, 74HC and CD40 logic, L293D, ULN2003, ATmega328P, BC547, IRFZ44N, LM7805, LM317, DS18B20 and more) shows which leg is which. Nothing to fill in, the part is recognised by its name. Modules and packages with another pin order get no drawing, and parts sold with two orders say so.

## [2.2.0] - 2026-12-23

### Added
- **Import an order.** Open the CSV of an LCSC, DigiKey or Mouser order, or paste the rows from Excel, and the quantities go into stock. Parts you already have are matched by shop part number or name and topped up; the rest become new parts with description, package and price. You see every row first, can untick it, send it to another part or pick other columns, and undo the whole import. Prices in another currency are converted with the rate you type, or left out.
- **Scan codes with the camera.** *Scan* reads the labels you print here and the square codes on LCSC, DigiKey and Mouser bags. A known bag offers to add its quantity to stock; a new one opens the form already filled in. It needs a browser with a built-in code reader (Chrome on Android and macOS, for example); elsewhere the same box takes a typed part number.
- **Nested locations.** Write `Cabinet A / Drawer 3` and *Locations* shows the cabinet with its drawers and how much is in each. Open one to see only its parts, rename it with everything inside, or print a QR label for the drawer that opens its contents. Existing locations stay as they are.
- **Shop part number** on every part (for example `C25804`), searchable and included in the CSV export.

## [2.1.0] - 2026-12-23

### Added
- **Works offline and installs as an app.** A small service worker keeps the page for offline use (network first, so updates still arrive), with a web app manifest and icons. Photo search says plainly when you are offline.
- **Reads resistor and capacitor values.** A part named `4k7`, `220R`, `2M2` or `10 kΩ` shows its value and the matching colour bands (4 bands at 5%, 5 bands at 1%), with the colours also written out. Capacitors named `100nF`, `4n7` or `104` show the value in µF / nF / pF and the three-digit code. Short names like `4k7` or `4n7` now pick the right category by themselves; `1N4148` is no longer mistaken for a capacitor.
- **Backup reminder.** After 25 saves and 14 days without a backup (or with none at all), a small notice offers a one-click backup, at most once a day. Settings show when the last backup was made.

### Changed
- **No more 5 MB limit.** Parts and projects are stored in IndexedDB instead of `localStorage`, so an inventory with hundreds of photos fits. Existing inventories move over by themselves on first load: they are copied, read back, and only then removed from `localStorage`. Browsers without IndexedDB keep using `localStorage`.
- Settings show the real storage use and how much the browser allows, and whether the data is protected from automatic clean-up. Saving your first part asks the browser to keep the data (`navigator.storage.persist()`).

### Development
- `npm run build:tr` writes `dist/komponent-depo-tr.html`, a copy that opens in Turkish by default, for the offline download. It replaces the hand-edited copy.
- Playwright tests (`npm test`): storage, migration from `localStorage`, a 12 MB inventory, the `localStorage` fallback, a change made just before leaving, adding a part, languages and themes, the backup reminder and offline start. They run in CI on every push; Dependabot keeps the test tooling and Actions current.

### Fixed
- A change made right before closing the tab is no longer lost: unconfirmed writes are kept in `localStorage` on the way out and applied on the next visit.
- When a save fails, the warning now offers to download a backup right away.
- Accessibility: the list view now writes out “Low stock” / “Out of stock” next to the coloured light, and the stock state is announced in projects and the command palette. The parts page has a real (visually hidden) main heading, project cards use the right heading level, the part sheet is a proper dialog element, and the photo tools are fully disabled until a photo is added. axe reports no problems in either theme.

## [2.0.0] - 2026-09-29

### Added
- **Command palette** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd>): jump to any part or project, filter, switch theme or language, print labels, back up.
- **Projects**: parts lists with need vs. have per part, coverage cells, “ready to build ×N”, and **Build ×1** that takes the parts out of stock (with undo). Shortages of planned projects appear in the shopping list.
- **Bulk selection**: select parts (Shift-click for ranges, Ctrl+A for all), then move, recategorize, favorite, print labels or delete them together.
- **QR labels**: A4 sheets, 3 × 7 (63.5 × 38.1 mm) with name, category, location code and a QR code that opens the part. The QR encoder is built in.
- Stock lights with designed unlit states, a 10-cell level bar, and “used in projects” on each part.
- Link parameters `tab` and `q`; the location field suggests existing locations.
- Backups now include projects (older array backups still import).

### Changed
- **New look**: calm graphite surface with one amber accent, authored SVG icons (no emoji), circuit-symbol category icons, new logo.
- Details, the part form, settings, the shopping list and projects open in side sheets (bottom sheets on phones).
- Motion: drawer-curve sheets, short stagger on filter changes, a theme switch reveal, grid/list crossfade; everything respects reduced motion. The command palette opens instantly.
- Phone layout: status strip as a grid, larger touch targets, no input zoom, safe-area aware.
- Photo suggestion tiles are real buttons with a loading shimmer; card photos keep their placeholder until loaded.

## [1.0.0] - 2026-09-28

First public version: parts with photos found by name, photo editor, shopping list, stock history, three languages.

[Unreleased]: https://github.com/cankaragoz11/komponent-depo/compare/v2.5.1...HEAD
[2.5.1]: https://github.com/cankaragoz11/komponent-depo/compare/v2.5.0...v2.5.1
[2.5.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/cankaragoz11/komponent-depo/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/cankaragoz11/komponent-depo/releases/tag/v2.0.0
[1.0.0]: https://github.com/cankaragoz11/komponent-depo/commits/549b6d7
