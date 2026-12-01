# Font eye test

A blind, optician-style test for finding the fonts you find most comfortable to
read. Two samples, one choice, no names: you see which font won only when a test
ends. There are three tests: sans serif, serif and monospace.

Built with [Effect](https://effect.website) and [Effect UI](https://github.com/Effect-TS/ui).

## How it avoids bias

- Names are hidden and the left and right sides are random for every pair.
- Both sides show the same text at the same size and weight. By default, fonts
  are scaled so lowercase letters are the same height (`font-size-adjust`);
  otherwise the font drawn bigger tends to win.
- A font is out after two losses, so every font that loses gets another look.
  "About the same" costs both fonts half a loss.
- The ranking is a Bradley–Terry fit over every choice, not the knockout order.

## Fonts

The tests start with about a dozen screen-legible fonts each. Search adds any
family from [Fontsource](https://fontsource.org), which hosts the whole Google
Fonts library and more; its API needs no key. Results link to Google Fonts,
Bunny Fonts and Fontsource for each font.

Fonts load from Fontsource's CDN (regular weight, Latin) under private family
names, so a copy installed on your machine is never used instead.

## Run it

```sh
pnpm install
pnpm dev      # start the app
pnpm test     # tournament and eye-test tests
pnpm build    # type check and build to dist/
```

Pushing to `main` deploys the app to GitHub Pages
(`.github/workflows/pages.yml`); set Settings → Pages → Source to "GitHub Actions".

`@effect/ui` isn't on npm yet; `package.json` installs a snapshot from
[pkg.pr.new](https://pkg.pr.new/~/Effect-TS/ui).

## Layout

- `src/domain/Tournament.ts`: pairing and ranking, pure functions.
- `src/components/EyeTest.ts`: one blind test, with keyboard shortcuts.
  Loading fonts and choosing the next pair are Effect commands.
- `src/FontCatalog.ts`: the Fontsource catalogue as an Effect UI query.
- `src/App.ts`: font lists, search and results.
