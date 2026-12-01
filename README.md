# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/coldlucid/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/coldlucid/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: every protocol that records no token, ranked by an implied value derived from its own TVL, seven-day growth and age — with the steps to farm each one.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

Node 22.18 or later, standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>

## How it works

`main.ts` reads the sealed DefiLlama snapshot (`/input/snapshot.json`), scores every launch candidate with the model in `lib/model.ts`, and writes:

- `board.json` — the ranked board (198 rows: the 40-protocol watchlist plus every other launch candidate at every size)
- `data.js` — the dashboard's data, from the same board
- `dashboard/` — the static page (no network, no framework)
- `screenshots/` — the board, a detail view and a filtered view
- `dossier.json` — built with `vendor/makefun-board.ts`

## The model

A protocol is a launch candidate when it records no token and is not a wrapped, staked or bridged product of one that trades — the watchlist's own rule, applied at every size instead of only above the $50M floor.

Implied value = TVL × multiple × growth × maturity, where the multiple is the median market-cap per dollar of TVL of the tokens that already trade in the same category (computed from the snapshot itself, at least 4 traded tokens, else the market median), growth follows the 7-day TVL change clamped to −50…+100%, and maturity follows how long the protocol has run with no token. No name is ever special-cased.

Farm plans are derived from each protocol's own record (category, chains, TVL, age), with a cost and a time on every step.

## License

MIT — see LICENSE.
