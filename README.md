# Font eye test

A blind, optician-style test for finding the fonts you find most comfortable to
read. Two samples, one choice, no names: you see which font won only when a test
ends. There are three tests: sans serif, serif and monospace.

Built with [Effect](https://effect.website) and [Effect UI](https://github.com/Effect-TS/ui).

## How it avoids bias

- Names are hidden and the left and right sides are random for every pair.
- Both sides show the same text at the same size, weight and colour. By default,
  fonts are scaled so lowercase letters are the same height
  (`font-size-adjust`); otherwise the font drawn bigger tends to win.
- Bold uses a real bold weight and samples avoid italics, so no font is shown
  with a synthesised style.
- A font is out after two losses, so every loser gets another look.
- About every fifth choice repeats an earlier pair with the sides swapped. If
  you now prefer a knocked-out font, it comes back once.
- The top four by overall score meet once more in a playoff.
- The ranking is a Bradley–Terry fit over every choice. The results say when
  your re-checks disagree too often for the order to be reliable.

## Fonts

The tests start with about a dozen screen-legible fonts each. Search adds any
family from [Fontsource](https://fontsource.org), which hosts the whole Google
Fonts library and more; its API needs no key. Results link to Google Fonts,
Bunny Fonts and Fontsource for each font.

Fonts load from Fontsource's CDN under private family names, so a copy installed
on your machine is never used instead.

## Run it

```sh
pnpm install
pnpm dev      # start the app
pnpm test     # tournament and component tests
pnpm build    # type check and build to dist/
```

`@effect/ui` isn't on npm yet; `package.json` installs a snapshot from
[pkg.pr.new](https://pkg.pr.new/~/Effect-TS/ui).

## Layout

- `src/domain/Tournament.ts`: the pure tournament: pairing, re-checks, playoff
  and ranking.
- `src/components/EyeTest.ts`: one blind test, with keyboard shortcuts.
- `src/components/FontSearch.ts`: catalogue search and supplier links.
- `src/queries/FontCatalog.ts`, `src/services/FontLoader.ts`: Fontsource
  catalogue and font loading.
- `src/App.ts`: settings, font lists and results.
