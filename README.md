# Whisper — Voice notes

A lightweight, voice-first notes app that runs entirely in your browser. Capture thoughts with speech, write notes by hand, search and favorite them, and keep everything saved locally on your device.

## Run it

Open `index.html` in a modern browser, or serve the project from `localhost`:

```bash
python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

## Voice capture

Press **Start recording** and allow microphone access. Speech recognition is provided by the browser's Web Speech API and works best in current Chrome or Edge. Browsers without speech recognition can still create, edit, search, and favorite written notes.

Notes are stored in this browser's `localStorage`; they are not uploaded to a server. Clearing browser storage removes them.

## Shortcuts

- `N` — create a note
- `Space` — start or stop recording when focus is outside a text field
- `⌘ K` / `Ctrl K` — focus search
- `Escape` — stop recording
