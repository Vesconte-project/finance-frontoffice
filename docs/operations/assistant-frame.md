# The assistant's chat frame

The conversation of the assistant runs in a frame that is a small site of its own, `assistant-frame/`,
built from this repository and served from its own address. The reader connects their OpenRouter
account in it, once per browser. The frame speaks with OpenRouter; the page around it reads company
data and moves the reader.

## What each side keeps

| Where | What | Written by |
| --- | --- | --- |
| The site's storage in the browser, `vesconte:assistant-connection` | One part of the key, the box, with whose it is and its dates | `lib/assistant/connection.ts` |
| A cookie of the frame's address, `__Host-vesconte-chat` | The other part, the secret, for 30 days at most, and the reader's daily limit | `components/assistant/frame/box.ts` |

A browser has one secret and one box. The page hands the box to the frame each time the panel opens;
the frame opens it, reads the key at OpenRouter and says whether the reader is connected. A key that
arrives where the page had no box gets a new secret; tabs that connect at the same time share it. When
the browser keeps no cookie there is no box: the key lasts until the page is reloaded, and the panel
says so.

The box belongs to one reader of the site. Signing out, deleting the account, the end of the session
and another reader in the same browser delete it; so does the page of an account that is closed,
wherever it was deleted. Disconnect deletes the box and the secret, in the frame's settings and on the
account page, which loads the frame out of sight for it (`forgetInFrame` in
`components/assistant/chat-frame.ts`). The frame tells those of the other tabs, and every open
conversation ends. None of these cancels the key at OpenRouter: the panel and the account page say
until when it works there, with a link to it.

When the key ends, by its date, after 30 days or because OpenRouter refuses it, the box goes and that
the connection ended is kept in its place, so that every tab says it until the reader connects again.
A box that a frame could not open is marked, and other tabs go on with theirs.

A question may ask the AI several times. Before each of them the frame reads the key at
`GET /api/v1/key`: what it spent today, what is left of its limit and when it ends. One question runs
in the browser at a time, in whichever tab; the others wait for it.

Questions stop once the key has spent the daily limit in OpenRouter's day. The reader chooses it in the
frame's settings, from the list in `DAILY_LIMIT` (`components/assistant/frame/box.ts`), and each
connection starts with its first amount, $1. It is kept beside the secret, as `id.secret.amount`, so it
holds in every tab and goes with the connection; an amount that is not in the list reads as the first. An open
frame goes on with the last amount it read where the cookie is missing, so in a browser that keeps none it
lasts until the page is reloaded. A frame that changes it tells those of the other tabs
(`BroadcastChannel`), and they show it at once. No message carries it to the page. The key's own limit,
for all it spends, is set at OpenRouter.

## Settings

`ASSISTANT_FRAME_ORIGIN` is the frame's address and `NEXT_PUBLIC_APP_URL` the site's. Both are read
in `lib/assistant/addresses.ts` only, as exact addresses: `https`, or `http` on `localhost` and names
that end in `.localhost`. In production both are the public ones.

| Deployment | Set | Used for |
| --- | --- | --- |
| The site | `ASSISTANT_FRAME_ORIGIN`, when it is built and when it runs | The frame's address, and `frame-src` in the pages' policy |
| The frame | `NEXT_PUBLIC_APP_URL`, when it is built | The one site that may show it, and whose messages it takes |

Without `ASSISTANT_FRAME_ORIGIN` the site offers no chat; finding a section goes on. The site's
address is the one the reader ends on, for instance with `www` when the other name redirects to it.
Both addresses belong to the same registrable domain: the browser keeps the frame's cookie only then.
Two `vercel.app` names do not, so a chat between them connects until the page is reloaded.

The site serves `/assistant-connect`, where the login at OpenRouter ends, whatever the features say. It
is one static page, the same for everyone, and nothing links to it.

## Publishing

The frame is a second Vercel project of this repository with `assistant-frame` as its root directory
and the files outside it included. `assistant-frame/vercel.json` has its install and build commands;
`npm run frame:build` writes `assistant-frame/.vercel/output`: one file, and the headers sent at every address of the project.

1. Publish the frame, promoted to production by hand. Its project does not follow `main`.
2. Publish the site.

A new frame takes the messages of the site before it: `FRAME_VERSIONS` in
`components/assistant/frame/protocol.ts` lists the versions it knows, and
`tests/fixtures/assistant-messages-v1.json` holds the messages of the first. A change to the messages
gets a new number, with the previous one kept until the site has moved. When a page and a frame share
no version, the panel asks the reader to reload the page.

## The tools

`components/assistant/frame/tools.json` holds the name, description and arguments of each tool, as
finance-backend commits them in `docs/ai-tools.json`. `node scripts/assistant-tools.mjs` writes it from
that file, and `--check` compares it. `tests/assistant-tools.test.mjs` runs the comparison where the
file is at hand (`FINANCE_BACKEND_DIR`, or finance-backend beside this repository). The page only tells
the frame the names of the tools open to the reader.

The frame reads the arguments of a call by that declaration (`components/assistant/frame/schema.ts`),
and tells the AI which one to correct. `MAX_TOOL_ANSWER` in `lib/assistant/tool-names.ts` is the
backend's own number and changes with it.

To add a tool, once the backend serves it:

1. Run the script.
2. Add its name in `lib/assistant/tool-names.ts`, in the backend's order.
3. In `lib/assistant/tools-client.ts`, say what it is given (`ToolArguments`) and how its answer is read (`DATA`).
4. Add an answer to `tests/fixtures/ai-tools/<tool>.json` and to `e2e/fixtures/ai-access.mjs`, its
   sample in `tests/assistant-tools-client.test.ts`, and one to the number of paths in the test there
   called "the AI paths are a closed list".
5. Publish the frame before the site.

The frame offers and runs it like the others, and `numberFacts` finds the figures and filings in its
answer. Only a tool with a card of its own, as a prepared test has, needs more:
`lib/assistant/lab-test.ts`, `frame/protocol.ts` and `frame/test-card.ts`.

## Another part of the site

`lib/assistant/connection.ts` says whether this browser is connected and until when. The AI part of the
account page shows that and nothing else of it.

```tsx
const connection = useSyncExternalStore(subscribeConnection, () => connectionHere(userId), () => NOT_CONNECTED)
// status: none, connected or ended. With connected:
//   until: when this browser's connection ends, or null in a browser that keeps nothing: until a reload
//   worksUntil: when the key ends at OpenRouter, or null when it has no end there; keyGoesOn() puts it in words

// Disconnect, as the account page does it: every tab is told at once, then the frame forgets its part.
disconnect()
await forgetInFrame(origin)
```

## On this computer

`NEXT_PUBLIC_APP_URL=http://localhost:3000 npm run frame:serve -- 3002` serves the frame, and
`ASSISTANT_FRAME_ORIGIN=http://localhost:3002 npm run dev` the site that shows it. `vesconte.localhost`
and `ai.vesconte.localhost` stand for the two names of the public site; `e2e/assistant-chat.spec.ts`
uses these.
