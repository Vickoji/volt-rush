# Volt Rush

[Play on GitHub Pages](https://vickoji.github.io/volt-rush/) · [Download the offline game](https://github.com/Vickoji/volt-rush/raw/gh-pages/Volt-Rush.html)

[![Volt Rush hero flying over the city](public/art/volt.webp)](https://vickoji.github.io/volt-rush/)

Fly above Neon Crossing, survive two waves of drones and take down the Null Engine in this single-player arcade game. The hero fires automatically. Line up a row of drones, then use Rush to punch through them. Chaining quick kills builds a multiplier of up to 6×.

## Controls

| Action | Keyboard | Touch or mouse |
| --- | --- | --- |
| Fly | WASD or arrow keys | Drag on the battlefield |
| Rush through enemies and dodge fire | Space | Rush |
| Release a fully charged Nova | E | Nova |
| Choose an upgrade | 1, 2 or 3 | Select a card |
| Pause or resume | P or Escape | Pause or Resume |
| Sound and music | M | Speaker |
| Fullscreen where supported | F | Fullscreen |

Green crosses restore health. Each cleared wave grants a choice of three upgrades and restores two health. In the boss fight, move away from the red warning line or save Nova to cancel the beam.

Sound starts muted. The game saves your best score in your browser when storage is available. The system's reduced motion preference disables camera shake and background scrolling.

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

The cover and city skyline are original AI-generated illustrations. The flying hero, drones, boss and combat effects are drawn in Canvas 2D. Web Audio synthesizes the music and effects during play. Bangers, Barlow Condensed and Space Grotesk are bundled via Fontsource. Their licenses are included in the [build notices](https://vickoji.github.io/volt-rush/notices.txt) and the offline file.
