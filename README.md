# Scoreboard

Livingston Bowl pick'em scoreboard, built with Angular 22. Picks are read from a Google Sheet.

Requires Node `^22.22.3 || ^24.15.0 || >=26.0.0`.

## Adding a season

Add an entry to the top of `SEASONS` in `src/app/seasons.ts` with the sheet id and tab `gid` from the sheet URL
(`https://docs.google.com/spreadsheets/d/<sheetId>/edit#gid=<gid>`). The first entry is the default; older seasons
stay in the Season dropdown and can be linked with `?season=<label>`.

The sheet must be shared as "Anyone with the link can view". It should have a header row of bowl names, a `Name`
column, and one row per player. Mark results by adding `(W)` or `(L)` to each pick.

## Commands

- `npm start` – dev server at `http://localhost:4200/`
- `npm run build` – production build to `dist/`
- `npm test` – unit tests (Vitest)
- `npm run deploy` – build and publish to GitHub Pages
