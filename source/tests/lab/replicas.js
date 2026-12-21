// What each site's page looked like on 20 Dec 2026. "live" was read from the real
// logged-out page. "code" comes from recently updated open-source projects, because
// the real page asked for a sign-in or a human check.
const div = (attrs) => (lines) => `<div ${attrs}>${lines}</div>`;
const plain = { user: div('data-lab="user"'), assistant: div('data-lab="assistant"') };
const card = 'style="border:1px solid #ccc;border-radius:22px;padding:12px;background:#fff;display:grid;gap:8px"';
const lexical = { role: "textbox", "data-lexical-editor": "true" };
const SITES = {
  // ChatGPT signed in, as served on 20 Dec 2026. The logged-out page has a plain textarea: see tests/chat.html.
  "chatgpt.com": {
    from: "live", kind: "tiptap", raw: true, box: 'form data-chatgpt-composer="" data-composer-placement="home"',
    attrs: { role: "textbox", "data-composer-markdown": "", "aria-label": "Ask ChatGPT" },
    send: 'button type="submit" aria-label="Send" data-composer-primary-action=""',
    user: (text, i) => `<div data-chatgpt-search-unit-key="${i}:user"><div data-content-search-unit-key="${i}:user" data-lab-unit><div data-user-message-bubble="true"><div class="whitespace-pre-wrap">${text}</div></div></div></div>`,
    assistant: (text, i) => `<div data-chatgpt-assistant-response="" data-chatgpt-search-unit-key="${i}:assistant" data-final-response=""><h4 style="position:absolute;clip:rect(0,0,0,0)">ChatGPT said:</h4><div data-markdown-text-style="assistant-message" style="padding-left:90px"><p>${text}</p></div></div><button aria-label="Copy">Copy</button>`,
  },
  // The page before that one. Some people may still get it.
  "chatgpt.com/older": {
    from: "code", kind: "tiptap", raw: true, box: 'form data-type="unified-composer"',
    attrs: { id: "prompt-textarea", role: "textbox" }, send: 'button type="button" aria-label="Send prompt" data-testid="send-button"',
    user: (text, i) => `<section data-testid="conversation-turn-${i}" data-turn="user"><div data-message-author-role="user"><div class="whitespace-pre-wrap">${text}</div></div></section>`,
    assistant: (text, i) => `<section data-testid="conversation-turn-${i}" data-turn="assistant"><div data-message-author-role="assistant"><div class="markdown">${text}</div></div><button data-testid="copy-turn-action-button" aria-label="Copy">Copy</button></section>`,
  },
  "claude.ai": {
    // The bubble was read from the signed-in page on 21 Dec 2026.
    from: "live", kind: "tiptap", hugs: true, attrs: { role: "textbox", "data-testid": "chat-input" },
    send: 'button aria-label="Send message"',
    user: (lines) => `<article role="article"><div data-cds="UserMessage"><div class="cds-message-bubble"><div class="cds-message-foldable"><div class="cds-user-message-body"><div data-testid="user-message">${lines}</div></div></div></div></div></article>`,
    assistant: (lines) => `<div data-testid="assistant-message"><div class="standard-markdown">${lines}</div></div>`,
  },
  "gemini.google.com": {
    from: "live", kind: "lexical", lag: 60, box: "form", attrs: { ...lexical, "data-test-id": "prompt-input", "aria-label": "Ask Gemini" },
    send: 'button type="submit" aria-label="Send message" data-test-id="send-button"',
    user: (lines) => `<section aria-label="You" data-test-id="user-query"><div data-testid="user-prompt-bubble"><div data-testid="user-prompt-content">${lines}</div></div></section>`,
    assistant: (lines) => `<section aria-label="Gemini" data-test-id="model-response" data-turn-status="settled"><div>${lines}</div><div aria-label="Response actions"><button type="button"><span aria-hidden="true">content_copy</span></button></div></section>`,
  },
  "grok.com": {
    from: "live", kind: "tiptap", box: 'form data-composer data-composer-surface="true"',
    attrs: { role: "textbox", "data-query-bar-editor": "", "aria-label": "Message Grok" },
    send: 'button type="button" aria-label="Send" data-testid="chat-submit"',
    user: (lines) => `<div role="article" data-testid="user-message"><h2 style="position:absolute;clip:rect(0,0,0,0)">You</h2>${lines}</div>`,
    assistant: (lines) => `<div data-testid="assistant-message"><div data-response-markdown>${lines}</div></div>`,
  },
  "www.perplexity.ai": {
    from: "live", kind: "lexical", box: 'div data-composer="true"', attrs: { ...lexical, "aria-label": "Type @ for connectors" },
    send: 'button type="button" aria-label="Submit"',
    user: (lines) => `<div data-message-bubble="right"><div><div data-renderer="lm">${lines}</div></div></div>`,
    assistant: (lines) => `<div data-workflow-final-text><div data-renderer="lm">${lines}</div></div>`,
  },
  "copilot.microsoft.com": { from: "code", kind: "react", send: 'button aria-label="Submit message"', user: div('data-content="user-message"'), assistant: plain.assistant },
  "chat.deepseek.com": {
    from: "code", kind: "react", send: 'div role="button" class="ds-button ds-button--primary ds-button--filled"',
    user: (lines) => `<div class="ds-message"><div class="ds-collapsible-text">${lines}</div></div>`,
    assistant: (lines) => `<div class="ds-message"><div class="ds-markdown">${lines}</div></div>`,
  },
  "www.meta.ai": {
    from: "live", kind: "react", tag: "input", attrs: { type: "text", "aria-label": "Ask Meta AI" }, send: 'button aria-label="Send"',
    user: (lines, i) => `<div data-message-id="${i}_user"><div data-slot="text">${lines}</div></div>`,
    assistant: (lines, i) => `<div data-message-id="${i}_assistant">${lines}</div>`,
  },
  "chat.mistral.ai": {
    from: "code", kind: "tiptap", send: 'button aria-label="Send question"',
    user: (lines) => `<div data-message-author-role="user"><div class="select-text">${lines}</div></div>`,
    assistant: (lines) => `<div data-message-author-role="assistant"><div data-message-part-type="answer">${lines}</div></div>`,
  },
  "chat.qwen.ai": { from: "live", kind: "react", attrs: { class: "message-input-textarea" }, send: 'button class="send-button" aria-label="Send"', user: div('class="chat-user-message"'), assistant: plain.assistant },
  "www.kimi.com": { from: "live", kind: "lexical", attrs: { ...lexical, class: "chat-input-editor" }, send: 'div class="send-button-container"', user: div('class="chat-content-item-user"'), assistant: plain.assistant },
  "poe.com": {
    from: "code", kind: "react", send: 'button aria-label="Send message"',
    user: (lines) => `<div class="Message_humanMessageBubble__x"><div class="Message_selectableText__x">${lines}</div></div>`,
    assistant: (lines) => `<div class="Message_botMessageBubble__x"><div class="Message_selectableText__x">${lines}</div></div>`,
  },
  "duck.ai": { from: "live", kind: "react", box: 'form data-chat-footer="true"', attrs: { name: "user-prompt" }, send: 'button type="submit" aria-label="Ask"', ...plain },
  "chat.z.ai": { from: "live", kind: "react", box: "form", attrs: { id: "chat-input" }, send: 'button type="submit" id="send-message-button" aria-label="Send Message"', user: div('class="chat-user" data-user-bubble="true"'), 
    assistant: (lines) => `<div class="chat-assistant markdown-prose"><div id="response-content-con"><div class="markdown-prose"><div class="not-prose"><button type="button"><span>Thought Process</span></button><div><div class="chat-markdown">What the person wants</div></div></div><div class="chat-markdown">${lines}</div></div></div></div>`,
  },
  "aistudio.google.com": {
    from: "code", kind: "newline", box: "ms-prompt-box", sendIn: "ms-run-button", send: 'button aria-label="Run"',
    user: (lines) => `<ms-chat-turn><div class="chat-turn-container user"><ms-prompt-chunk>${lines}</ms-prompt-chunk></div></ms-chat-turn>`,
    assistant: (lines) => `<ms-chat-turn><div class="chat-turn-container model"><ms-thought-chunk>Thought</ms-thought-chunk></div></ms-chat-turn><ms-chat-turn><div class="chat-turn-container model"><ms-prompt-chunk><ms-text-chunk>${lines}</ms-text-chunk></ms-prompt-chunk></div></ms-chat-turn>`,
  },
};
const UNKNOWN = { kind: "react", send: 'button aria-label="Send message"', ...plain };

export function replicas(host, params) {
  if (host === "chatgpt.com" && params.has("older")) return SITES["chatgpt.com/older"];
  // Gemini was serving its old editor to some people on the same day.
  if (host === "gemini.google.com" && params.has("old"))
    return {
      // Signed in, there is no send button until something is typed (21 Dec 2026).
      ...SITES[host], hidesSend: true, kind: "quill", box: "div", attrs: { role: "textbox", "aria-label": "Enter a prompt for Gemini" },
      user: (lines) => `<user-query><div class="query-text"><span class="cdk-visually-hidden">You said</span>${lines}</div></user-query>`,
      assistant: (lines) => `<model-response><message-content>${lines}</message-content></model-response>`,
    };
  return SITES[host] ?? { ...UNKNOWN, kind: params.get("kind") ?? UNKNOWN.kind };
}
export function shell({ box = "div", send, sendIn }) {
  const name = (open) => open.split(" ")[0];
  const button = `<${send} data-lab-send>&#8593;</${name(send)}>`;
  return `<aside></aside><main><div id="log"></div><div id="bar"><${box} id="card" ${card}>
    <div id="mount"></div><div id="row"><button type="button" aria-label="Attach file">+</button>${sendIn ? `<${sendIn}>${button}</${sendIn}>` : button}</div>
  </${name(box)}></div></main>`;
}
