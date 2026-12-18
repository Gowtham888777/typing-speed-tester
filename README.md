# Typing Speed Tester

A dependency-free typing test web app. It shows a passage of text and measures how
fast and accurately you type it, updating time, WPM, CPM, accuracy, and errors
live as you type.

## Run it

Open `index.html` in any modern browser. No build step or server is needed.

## Features

- **Passage display** with live per-character feedback:
  - pending characters are muted
  - correctly typed characters turn bright
  - mistakes are highlighted in red until you fix them with Backspace
  - a blinking caret marks the next character (paused while the window is unfocused)
- **Live stats**: elapsed time, words per minute, characters per minute, accuracy,
  and total errors.
- **Modes**: untimed passage, 30-second sprint, 60-second sprint.
- **Timer** starts at your first keystroke, ticks every 100 ms, and stops when you
  finish the passage (or when the sprint time runs out).
- **Progress bar** showing how far through the passage you are.
- **Results screen** with final WPM, CPM, accuracy, time, errors, and correct
  characters.
- **Input safeguards**: paste/drop is blocked, and navigation/edit shortcuts that
  would scramble the test are ignored so the test stays append-only (Backspace is
  still allowed for corrections).
- Responsive dark layout, reduced-motion support, and keyboard-friendly buttons.

## How the numbers are calculated

| Metric   | Formula |
| -------- | ------- |
| CPM      | `correct characters / minutes elapsed` |
| WPM      | `CPM / 5` (one "word" = 5 correct characters) |
| Accuracy | `(keystrokes - error keystrokes) / keystrokes × 100` |
| Errors   | count of inserted characters that did not match the passage |

Errors count mistakes made during the session. Fixing a mistake with Backspace
updates the highlighted text and accuracy, but the mistake stays in the error
count (this is why accuracy can stay below 100% even after corrections).

## Files

- `index.html` — page structure and controls
- `styles.css` — theme, layout, caret and feedback styling
- `app.js` — state, timer, input handling, stats, and rendering
