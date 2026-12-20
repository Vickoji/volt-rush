# Volt Rush · Kairo Bay

[Play on GitHub Pages](https://vickoji.github.io/volt-rush/) · [Download the offline game](https://github.com/Vickoji/volt-rush/raw/gh-pages/Volt-Rush.html)

[![Volt and Mira above a street chase in Kairo Bay](public/art/bay.webp)](https://vickoji.github.io/volt-rush/)

## Story mode

Your brother Ren is missing. His yellow coupe is outside Mira’s garage, and his last phone call points to a relay in Midtown. Get in the car and drive north.

The story takes you across four districts in five missions. Follow a moving courier, pick up Ren, evade patrols, restore power and decide who gets the recording. Your choice changes the final pursuit and ending. Finish the story to unlock free roam and custom map waypoints.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Advance a scene | Enter or Space | Next or Play |
| Walk or drive | W / S or up / down | Hold ▲ / ▼ |
| Turn | A / D or left / right | Left / right buttons |
| Enter, exit or talk | E | Action prompt |
| Boost or sprint | Shift | Boost or Sprint |
| Handbrake and drift | Space while turning | Slide |
| Open or close map | Tab | Minimap or Back to city |
| Change camera | C | Pause → Switch camera |
| Reposition a stuck car | R | Pause → Recover car |
| Pause or resume | P or Escape | Pause or Resume |
| Sound and music | M | Speaker |
| Fullscreen where supported | F | Fullscreen |

Hold the brake until the coupe stops, then keep holding to reverse. Slow down before a turn and let off the throttle if the back starts to slide. If patrols box you in for six seconds, you’ll need to retry from the checkpoint.

Blue power cells repair the car and earn $250 each. Earnings unlock six paint finishes in the pause menu. The game saves checkpoint progress, collected cells and paint locally when browser storage is available. To play the other ending, choose **New story** in the pause menu.

Story mode requires WebGL 2. A hardware-accelerated browser in landscape gives the best view. For offline play, download and open `Volt-Rush.html`. All assets and music are included.

## Arcade

The original flying game is still here. Use the arrow keys, WASD or drag to move, Space for Rush and E for Nova. Your gauntlet fires automatically. Clear two drone waves, pick an upgrade after each wave, then dodge the Null Engine’s beam. Your high score is stored separately from story progress.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

For the production build and tests, install Playwright's Chromium if you don't have a system Chromium at `/usr/bin/chromium` or a browser configured through `CHROMIUM_PATH`.

```sh
npx playwright install chromium
npm test
```

`npm run build` generates a static site in `dist/` and a standalone `dist/Volt-Rush.html`. Save that file and open it in a modern browser to play offline. GitHub Pages serves the contents of `dist/` from the root of the `gh-pages` branch.

## Art and sound

The cover, story portraits and arcade skyline are original AI-generated images. Three.js renders the city, vehicles and animated characters from procedural meshes. The arcade mode uses Canvas 2D. Web Audio synthesizes the music, engine, sirens and effects. Sound starts muted. Bangers, Barlow Condensed and Space Grotesk are bundled via Fontsource. Third-party licenses are included in the [build notices](https://vickoji.github.io/volt-rush/notices.txt) and offline file.
