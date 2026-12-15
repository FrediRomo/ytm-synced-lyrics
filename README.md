# YTM Synced Lyrics

A Chrome extension that shows time-synced lyrics on YouTube Music. The current line is highlighted and scrolled into view as the song plays, karaoke-style.

YouTube Music only shows static lyrics for most songs. This extension looks up synced lyrics on [LRCLIB](https://lrclib.net), a free, open lyrics database. When it finds them, it shows them in the **Lyrics** tab in place of the static ones.

## Features

- The current line is highlighted, and lyrics scroll automatically to keep it in view.
- Click any line to jump to that point in the song.
- Scroll yourself and auto-scroll pauses for a few seconds.
- Choose the font and text size from the toolbar popup. Changes apply live and sync across your signed-in Chrome browsers.
- When a song has no synced lyrics, YouTube Music's own lyrics show as usual.

## Install

The extension isn't on the Chrome Web Store yet. To install it from source:

1. Clone or download this repository.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the repository folder.
4. Open [music.youtube.com](https://music.youtube.com), play a song and open the **Lyrics** tab.

To change the font or size, click the extension's icon in the toolbar. If you don't see it, pin it from the puzzle-piece menu.

## Privacy

The extension sends the title, artist, album and duration of the song you're playing to LRCLIB's public API to look up lyrics. It sends nothing else, and it collects no data itself. Your font settings are stored in Chrome's extension storage.

## Development

The extension is plain JavaScript with no build step and no dependencies.

- After changing files, click reload on the extension's card in `chrome://extensions`, then refresh the YouTube Music tab.
- Run the unit tests with `node --test` (Node 18+). Run it with no arguments; it finds `tests/*.test.js` on its own.

| File | Role |
|---|---|
| `manifest.json` | Extension manifest (Manifest V3) |
| `background.js` | Service worker that fetches lyrics from LRCLIB |
| `content.js` | Runs on YouTube Music: detects track changes, shows the lyrics panel, syncs it to playback |
| `lrc.js` | Parses LRC (timestamped lyrics) |
| `settings.js` | Font and size settings, shared by the popup and the page |
| `popup.html` / `popup.js` / `popup.css` | The toolbar popup |
| `styles.css` | Lyrics panel styles |
| `fonts/` | Bundled Figtree font |

The extension relies on parts of YouTube Music's page structure, such as the lyrics tab and player bar. If YouTube Music changes those, the lyrics panel may stop appearing; the selectors to update are in `content.js`.

## Credits

- Lyrics from [LRCLIB](https://lrclib.net).
- [Figtree](https://github.com/erikdkennedy/figtree) by Erik Kennedy, licensed under the SIL Open Font License 1.1 (see `fonts/OFL.txt`).

This project isn't affiliated with or endorsed by YouTube or Google.

## License

[MIT](LICENSE). The bundled Figtree font keeps its own license, the SIL Open Font License 1.1.
