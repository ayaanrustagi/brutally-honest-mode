# Store pictures

Run `node store/make.mjs` in source/ after a build. It opens the built extension, takes its own pictures of the popup, the chat controls and the cards, and lays them out from source/store/scenes.html and scenes.css. Nothing is drawn by hand, so the pictures cannot drift from the product. It also makes the 48 and 128 px icons.

The sizes follow the [Chrome Web Store image rules](https://developer.chrome.com/docs/webstore/images): 1280 × 800 for screenshots and 440 × 280 for the tile.

| File | Words | What it shows |
| --- | --- | --- |
| 01.png | How blunt? | The real popup in all three levels |
| 02.png | All your AIs | Twelve of the fifteen built-in sites, by name only, with no logos |
| 03.png | No sugar coating | The picker, chip and buttons working on a plain chat page |
| 04.png | Nice / Real | The same feedback in two tones, marked as examples |
| 05.png | Share the burn | Three cards made with the real card maker |
| tile.png | Brutally Honest | Fuzz and the name |

Every reply shown is marked as a sample or an example and was written for the picture. None of them claims to be a real answer from an AI. Keep it that way if you change the words.

The names of other companies are used only to say where the extension works. Do not add their logos.
