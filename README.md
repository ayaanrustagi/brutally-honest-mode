# Brutally Honest Mode

A free Chrome extension that gets AI chats to skip the praise. Pick **Honest**, **Brutal** or **Roast Me** above the message box, then chat as usual.

- **Website:** https://www.ayaanrustagi.com/brutally-honest/
- **Privacy:** https://www.ayaanrustagi.com/brutally-honest/privacy.html
- **Version:** 1.0.2. Not on the Chrome Web Store yet.

Built in: ChatGPT, Claude, Gemini, Grok, Perplexity, Copilot, DeepSeek, Meta AI, Le Chat, Qwen, Kimi, Poe, Duck.ai, Z.ai and Google AI Studio. You can add any other AI chat from the popup.

## Install

1. Download this repo, or get the ZIP from the website and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Press **Load unpacked** and pick the `extension` folder. With the website ZIP, pick the folder that contains `manifest.json`.
4. Open a fresh tab with your AI.

## How it works

It adds a short note to your message: on the first message of a chat, after you change the level, and again every eight messages. You can open the tag on any sent message and read the whole note. Off tells the AI to go back to normal. Your account settings never change.

It works on the page you see and uses no AI company's API. `source/src/sites.json` lists the built-in sites with the parts of the page to look for. `source/src/page/selectors.ts` adds general clues for sites that change or were added by hand. AI sites change their pages often, so `sites.json` is the first place to look when one stops working.

ChatGPT keeps the strictest path: if the page is not recognised, the extension switches itself off. On other sites it takes the note back out when a message did not go.

It changes the tone, not the facts. A blunt answer can still be wrong.

## Folders

- `extension/` is the built extension. Do not edit it by hand.
- `source/` is the TypeScript project with its tests.
- `launch/` is the website.
- `store/` has the store text and pictures.

## Build and test

Needs a current Node.js, plus `zip` and `unzip`.

```sh
cd source
npm ci
npx playwright install chromium
npm test
npm run e2e
npm run zip
```

The browser tests run on local stand-ins for the AI sites, not on the real ones.

Not affiliated with OpenAI or any other AI company.
