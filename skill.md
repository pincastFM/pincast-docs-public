---
name: pincast
description: "Add collectible cards, stamps or badges to an app where people find real places: a scavenger hunt, a walking tour, a park or mural trail, check-ins at partner locations, a passport across several organizations' apps. Pincast registers the card sets, records each card a person collects, and keeps a person's cards in one account (id.pincast.fm) across apps, so the app builds no cards table, collections table or sign-in of its own. Pincast doesn't check where a person is: pair it with your app's own location check or a location service. Use when building any of these, or when code calls api.pincast.fm, imports @pincast/api, runs pincast or npx @pincast/cli, or sends an X-Pincast-Key header."
---

# Pincast Placecard API

Placecard is Pincast's card registry. An app registers its card sets and cards, records each card a person collects, and reads back what a person holds. Docs: https://docs.pincast.fm. Every docs page also comes as Markdown: add `.md` to its address.

## Rules that never bend

1. Call `https://api.pincast.fm/v1` from your server, with your secret or restricted key in the `X-Pincast-Key` header.
2. Read the key from the environment (`PINCAST_KEY`). It reads `pck_`, the app id, `_`, then a secret. Never open, print or copy `.env`. Code reads `PINCAST_KEY` from the environment, and the `pincast` command reads `.env` itself. An agent that opens `.env` copies the key into its transcript. Never put a secret or restricted key in browser code, an app bundle, a query string, a log or the repository. Browser keys (`pck_<app id>_bk_...`) exist only for reading public sets (`GET /sets/{set}`) from listed web origins (in `X-Pincast-Key`, never a query string).
3. A key is a test key or a live key. A test key reaches only its own test app and writes only for test people, whose ids start `test_`, such as `test_demo`. A live key writes real data. Signed HTTPS webhooks (Standard Webhooks 1.0.0) deliver `collect.created`, `review.approved`, `review.declined`, `person.deleted` and `webhook.test` events to server endpoints added on the dashboard: https://docs.pincast.fm/guides/webhooks. The card table is a public npm package, `@pincast/placecard-kit`, and it draws what your server fetched: https://docs.pincast.fm/guides/card-table.
4. To get a test key, run `npx @pincast/cli init my-app` or `npm create pincast`, or make one on the dashboard at https://pincast.fm/developers/dashboard. Both commands save the key in `.env` as `PINCAST_KEY` and never print it. A live key comes from taking the app live on the dashboard. Steps: https://docs.pincast.fm/quickstart. Building on Pincast is free: keys, the card kit, sign-in, test apps and a listing cost nothing. A test app made with no account takes made-up people only and ends after 7 days unless someone claims it. Claiming it accepts the Pincast developer terms (https://pincast.fm/developers/terms).
5. The API has eight calls: six take the app key, the list of apps is public, and `POST /test-apps` needs no key or account. Check the reference before calling any other path: https://docs.pincast.fm/api-reference/introduction.
6. No API call deletes anything. Retire a card by sending it with `"status": "retired"`; the people who hold it keep it.

## Three tools, by where the code runs

1. While you build: the Pincast MCP server, at `https://mcp.pincast.fm/mcp`. With no key, it searches the docs (`search_docs`) and explains an error code (`get_error`). To make a test app, run `npx @pincast/cli init <folder> --json` on this machine (`start_test_app` answers this same command). It saves a test key in the folder's `.env` as `PINCAST_KEY` and never prints it. Then send and read data with the `pincast` command in that folder (item 2), which reads the key from `.env` itself, so the key never enters this conversation. The server's key tools (`put_set`, `record_collect`, `get_set`, `get_collects`) are for a client without a shell: the developer sets the key once as the `X-Pincast-Key` header in that client's settings for this server. A test key reaches only its own test app and test people, and the server refuses live keys. Once the developer signs in with their Pincast account (in Claude Code, `/mcp`), `list_my_apps` lists the apps they own. Guide: https://docs.pincast.fm/guides/mcp-server.
2. On the developer's machine or in CI: the `pincast` command, `npx @pincast/cli`. `init` makes a test app with no account. `sets put`, `sets get`, `collect` and `collects` send and read data with the key in `.env`. It never prints a key and never prompts, and with its JSON option it prints one JSON object. Guide: https://docs.pincast.fm/guides/pincast-command.
3. In the app's server code: the typed package, `@pincast/api`. One method for each call, the key in `X-Pincast-Key`, an `Idempotency-Key` on each write, a 429 or 503 waited out, and every failure a `PincastError` with `code`, `field` and `fix`. It refuses any key in a web page. Guide: https://docs.pincast.fm/guides/typed-package.

A live key goes only in the command or the package, on a machine you control. Never give one to the MCP server.

## The eight calls

| Call | What it does |
| :- | :- |
| `PUT /sets/{set}` | Register a set and its cards, or update them. A card left out of the call is kept. |
| `GET /sets/{set}` | Read a set back, with its counts and whether it lists in Placecard. |
| `POST /sets/{set}/collects` | Record that a person collected a card. |
| `GET /sets/{set}/collects?actor=<id>` | One person's cards in the set. Repeat `actor` for up to three ids of the same person. |
| `POST /sets/{set}/claims` | Move a guest's cards to the person who just signed in. |
| `POST /people` | Link a person who signed in, by their id.pincast.fm ID token. |
| `GET /apps` | The apps listed on Pincast. Public: no key, and a key sent is ignored. |
| `POST /test-apps` | Make a test app and its key. No key or account. Its answer holds the key, so an agent makes test apps with `npx @pincast/cli init` instead, which saves the key without printing it. Each call makes a new app, so never send it again after a success. |

A set id is up to 64 characters, each a lowercase letter, a digit, `_` or `-`, starting with a letter or digit. A card needs `key`, `type` and `title`; its `parent` (a tree card's species card) must be in the same call or already registered.

## A first collect

Register a set with one card:

```bash
curl -X PUT https://api.pincast.fm/v1/sets/central-park-trees \
  -H "X-Pincast-Key: $PINCAST_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"name":"Central Park Trees","cards":[{"key":"species:ginkgo","type":"species","title":"Ginkgo"}]}'
```

Record a test person's collect of it. With a live key, use the app's guest token in place of `test_demo`:

```bash
curl -X POST https://api.pincast.fm/v1/sets/central-park-trees/collects \
  -H "X-Pincast-Key: $PINCAST_KEY" \
  -H "Content-Type: application/json" \
  -d '{"card":"species:ginkgo","actor":{"id":"test_demo","source":"anonymous"},"at":"2026-11-14T15:04:05Z"}'
```

Three example apps show these rules in working code: a park trail that checks the phone is at the stop (https://github.com/pincastFM/pincast-park-trail-example), a mural walk that checks the code on the plaque (https://github.com/pincastFM/pincast-mural-walk-example) and tour stamps a guide shows as a QR code (https://github.com/pincastFM/pincast-tour-stamps-example). All three: https://docs.pincast.fm/examples.

## People

- A guest: `actor.id` is the app's guest token for this device, and `actor.source` is `anonymous`. A guest token is never a person's id.
- When a person signs in through id.pincast.fm, send their ID token to `POST /people` as `{"token": "..."}`. Use the `person` it answers as `actor.id`, with `actor.source` set to `logto`, and as a claim's `to`.
- A claim's `from` is the guest token the app read on this device, never a value taken from the request. Claims work per set: send one for each set the guest collected in.
- Under a test key, every person is a test person: `actor.id` starts `test_`, and `POST /people` takes `{"testPerson": "test_demo"}` in place of a token and stores nothing.

## Errors

Checks run in this order, and the first to fail answers: the key (401, 403, or 400 when `X-Pincast-Key` and `X-Placecard-Key` differ), the key's limit (429), whether this key may make this call (403), the app's daily quota (429), the set id (400), the `Idempotency-Key` (400), the body (400), `sets:write` for a collect that sends a whole card (403), under a test key on writes that name a person, that each person named is a test person (403), and for a signed-in person's collect or a claim, their sign-in link (403).

Every error has one body. Branch on `data.code`, never on `message`. `data.field` names the field at fault, and `data.fix` says what to send instead. Every code: https://docs.pincast.fm/api-reference/errors.

- Don't resend a 4xx unchanged: fix what `data.field` names first.
- 403 `person_not_signed_in`: send `POST /people` with the person's ID token, then send the call again.
- 409 `actor_signed_in`: a guest collect used the id of a person who signed in to the app. Never send a person's id as a guest token.
- 403 `test_person_required`: a test key's call named someone whose id doesn't start `test_`, or sent a sign-in token.
- 409 `test_limit_reached`: the test app is full. Claim it or take it live.

## Retries and limits

- Every call that takes a key is safe to send again. On the three writes, send an `Idempotency-Key`: a UUID made once per request and sent unchanged with each retry. The replayed answer comes with `Idempotent-Replayed: true`, and the same key with a different request answers 422 `idempotency_key_reused`.
- Send `at` with every collect. Without it, each resend is a new time and counts as another collect.
- Each key takes 600 calls a minute, counted over the last 60 seconds, and the key from `POST /test-apps` takes 60. On 429 `rate_limited`, 429 `quota_exceeded` or 503 `signin_check_unavailable`, wait the seconds in `Retry-After`, then send the same call once. A 500 is safe to send again later.
