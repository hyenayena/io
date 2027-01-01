# io

When work needs your answer, yena waits for it without end and calls you on every output you have. Answer on any of them; the question then goes from all.

| | |
|---|---|
| Category | `io` |
| Commands | `io` |
| Depends on | `core`: its text kit; `chat`: what waits, and the contract of the outputs |
| Data | `<YENA_DATA>/io/outputs.json`: the outputs you switched off |
| Not exported | nothing |

## Outputs

| Output | What you get | Off |
|---|---|---|
| Console | A line in every yena app and a desktop notification, once for a question no window shows; the list when an app starts | Never |
| Pin | The questions and permissions of every chat, eight at a time; you answer there | `io off pin` |

Switch them in the settings (Input and output) or with `io on` and `io off`. A new output is on until you switch it off.

What reaches you is what only you can decide: the questions of your chats and every permission, those of subchats too. A question that goes up a team stays there until nobody in it can answer.

## Commands

| Command | Assistant | What it does |
|---|---|---|
| `io status` | safe | The outputs, and what waits for you |
| `io on <output>`, `io off <output>` | confirm | Uses an output, or not |

## For other modules

The contract is in chat, `src/contract/waiting.ts` (exported from its `public.ts`), so nothing depends on this module and all works without it.

- **A new output:** `offerOutput(host.events, {id, label, state, show, release?})`, and its return value on dispose. `show` gets all that waits each time it changes, and an empty list when the output is off. Call `ioChanged(host.events)` when it comes online. The switch in the settings appears by itself. The pin module is the example.
- **A question of your own:** `offerWaiting(host.events, () => list)`, and `ioChanged(host.events)` when the list changes. A plain question is a `question` with no options. Questions of chats need none of this.

## Limits

- A restart of yena's service ends the chats' open questions.
- Grok and Gemini end a console command that waits for your yes after their own limit for a tool call, ten minutes at the least. Their questions and other permissions wait without end.

## Development

`mod check <folder>` compares the module with yena's layout, `mod test <folder>` runs its typecheck and tests, and `mod install <folder>` turns it on.
