# Terminal website

A first-person walk through the train. Plain HTML, CSS and JavaScript, no build step.
Live Web: https://arshiyaa8.github.io/terminal-game-website/
## Changing things

- **Links:** open `settings.js` and paste the itch.io page, the trailer id and screenshot file names. Buttons appear by themselves.
- **Words:** each page is its own file: `index.html`, `story.html`, `play.html`, `art.html`, `get-off.html`. One `<section class="stop">` is one place you stand.
- **Where you stand and look:** `views.js`, one line for each stop, in the same order as the HTML.
- **Which lights work and what hangs from the ceiling:** `LOOKS` in `world.js`.

## Where the pictures come from

Every `.webp` picture is cut from the team's own files in the game repo. No other art is used.

| File | Cut from |
| --- | --- |
| `wall`, `floor`, `ceiling`, `stains` | CarriageBackground.png |
| `seats`, `cutouts` (poles, straps, seat legs) | CarriageMidground.png |
| `front` | CarriageForeground.png |
| `sign`, `chain`, `swag`, `cables` | fg1, fg2, fg3, fg5 |

`seats.js` is the outline of the drawn seats, so they can be given depth.
The panels follow the gameplay HUD in the `feature/environment-animation-hud-integration` branch. The two-slot bag follows `Inventory.cs`, and the door shake follows `DoorRattle.cs`.

## Seeing it

Put it on GitHub Pages, or use the Live Server extension in VS Code. Double-clicking `index.html` shows the words only, because browsers block the pictures for local files.

three.js r160 (MIT). Fonts: Sofia Sans (SIL Open Font License).
