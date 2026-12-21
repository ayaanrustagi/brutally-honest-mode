// Puts the real popup on the launch page. It runs on a small stand-in for Chrome.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const from = "../extension/";
const to = "../launch/demo/";
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const name of ["popup.js", "popup.css", "stage.css", "face.css", "art"])
  cpSync(from + name, to + name, { recursive: true });
for (const name of ["48.png", "fuzz.webp"])
  cpSync(from + "icons/" + name, to + "icons/" + name);
cpSync("src/demo/chrome.js", to + "chrome.js");
const page = readFileSync(from + "popup.html", "utf8");
const script = '<script src="popup.js"></script>';
if (!page.includes(script)) throw Error("The popup page has changed shape.");
writeFileSync(
  to + "popup.html",
  page
    .replace(script, '<script src="chrome.js"></script>\n    ' + script)
    .replace("<title>", '<meta name="robots" content="noindex" />\n    <title>'),
);
