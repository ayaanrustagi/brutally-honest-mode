// Small stand-ins for the AI sites. Each one runs on the same kind of editor library
// as the real site and carries the attributes seen on it, so the extension meets the
// same typing behaviour. They are not copies of the sites.
import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Quill from "quill";
import { createEditor, $getRoot, KEY_ENTER_COMMAND, COMMAND_PRIORITY_LOW, $createParagraphNode, CLEAR_EDITOR_COMMAND } from "lexical";
import { registerPlainText } from "@lexical/plain-text";
import { replicas, shell } from "./replicas.js";

const params = new URLSearchParams(location.search);
const replica = replicas(location.hostname, params);
const { kind, attrs = {} } = replica;
document.body.insertAdjacentHTML("afterbegin", shell(replica));
document.addEventListener("submit", (e) => e.preventDefault());
window.sent = [];
const log = document.querySelector("#log");
const send = document.querySelector("[data-lab-send]");
if (replica.hidesSend) {
  const spot = send.parentElement, look = () => {
    const isEmpty = !document.querySelector("#mount [contenteditable]")?.innerText.trim();
    if (isEmpty === send.isConnected) isEmpty ? send.remove() : spot.append(send);
  };
  new MutationObserver(look).observe(document.querySelector("#mount"), { childList: true, subtree: true, characterData: true });
}
const dress = (e) => Object.entries(attrs).forEach(([name, value]) => e.setAttribute(name, value));
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function say(role, text) {
  const lines = replica.raw ? escape(text) : text.split("\n").filter(Boolean).map((line) => "<p>" + escape(line) + "</p>").join("");
  log.insertAdjacentHTML("beforeend", replica[role](lines, log.children.length));
  if (replica.hugs && role === "user") hug(log.lastElementChild.querySelector(".cds-message-bubble"));
}
/** Claude measures the words on screen, fixes the bubble to that width, and folds what is too tall. */
function hug(bubble) {
  const body = bubble.querySelector(".cds-user-message-body"), fold = body.parentElement;
  const range = document.createRange(), padding = 32, tall = 200;
  new ResizeObserver(() => {
    const words = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let left = Infinity, right = -Infinity;
    while (words.nextNode()) {
      range.selectNodeContents(words.currentNode);
      for (const line of range.getClientRects()) { left = Math.min(left, line.left); right = Math.max(right, line.right); }
    }
    bubble.style.maxWidth = Math.ceil(Math.max(0, right - left)) + padding + "px";
    fold.toggleAttribute("data-cds-folded", fold.scrollHeight > tall);
  }).observe(body);
}
function deliver(text, clear) {
  if (!text.trim() || window.blocked) return;
  const number = window.sent.push(text);
  say("user", text);
  setTimeout(clear, 40);
  setTimeout(() => say("assistant", "Sample answer number " + number), 150);
}
/** ChatGPT swaps the sent message for an edit box, and drops everything after it on save. */
window.edit = (number) => {
  const unit = log.querySelectorAll("[data-lab-unit]")[number];
  const bubble = unit.innerHTML, text = unit.textContent;
  unit.innerHTML = '<form><div class="ProseMirror" contenteditable="true" role="textbox" data-composer-markdown="" aria-label="Edit message"><p></p></div><button type="button">Cancel</button><button type="submit">Send</button></form>';
  const box = unit.querySelector("[contenteditable]");
  box.firstChild.textContent = text;
  unit.querySelector("form").onsubmit = () => {
    const now = box.innerText;
    window.sent.push(now);
    unit.innerHTML = bubble;
    unit.querySelector(".whitespace-pre-wrap").textContent = now;
    while (unit.parentElement.nextElementSibling) unit.parentElement.nextElementSibling.remove();
    setTimeout(() => say("assistant", "Edited answer"), 150);
  };
};
if (kind === "react" || kind === "newline") {
  function App() {
    const [text, setText] = useState("");
    const go = () => deliver(text, () => setText(""));
    window.go = go;
    send.onclick = go;
    send.disabled = !text.trim();
    const Tag = replica.tag ?? "textarea";
    return <Tag {...attrs} value={text} onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => { if (kind === "react" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } }} />;
  }
  createRoot(document.querySelector("#mount")).render(<App />);
}
if (kind === "tiptap") {
  const editor = new Editor({ element: document.querySelector("#mount"), extensions: [StarterKit], content: "",
    editorProps: { attributes: attrs, handleKeyDown: (_, e) => { if (e.key === "Enter" && !e.shiftKey) { go(); return true; } return false; } } });
  const go = () => deliver(editor.getText({ blockSeparator: "\n" }), () => editor.commands.clearContent(true));
  send.onclick = go;
}
if (kind === "quill") {
  const quill = new Quill("#mount", { modules: { toolbar: false, keyboard: { bindings: { send: { key: "Enter", handler: () => { go(); return false; } } } } } });
  dress(quill.root);
  const go = () => deliver(quill.getText().trimEnd(), () => quill.setText(""));
  send.onclick = go;
}
if (kind === "lexical") {
  const root = document.createElement("div"); root.contentEditable = "true"; dress(root); document.querySelector("#mount").append(root);
  const editor = createEditor({ namespace: "lab", onError: (e) => { throw e; } });
  editor.setRootElement(root); registerPlainText(editor);
  editor.update(() => { if (!$getRoot().getFirstChild()) $getRoot().append($createParagraphNode()); });
  // Gemini's own copy of the text runs a moment behind the box, and that copy is what it sends.
  let text = ""; editor.registerTextContentListener((t) => { if (replica.lag) setTimeout(() => { text = t; }, replica.lag); else text = t; });
  const go = () => deliver(text, () => editor.update(() => { $getRoot().clear().append($createParagraphNode()); }));
  editor.registerCommand(KEY_ENTER_COMMAND, (e) => { if (e?.shiftKey) return false; e?.preventDefault(); go(); return true; }, COMMAND_PRIORITY_LOW);
  send.onclick = go;
}
