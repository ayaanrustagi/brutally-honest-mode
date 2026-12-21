/** Everything the extension draws on the ChatGPT page. It lives inside a shadow root. */
export const PAGE_STYLE = `
:host{all:initial;--fg:#3f0c26;--bg:#fff;--dim:#6d5460;--track:#f3ebef;--side:#dccbd3;--line:#e7d6de;color-scheme:light;
 --move:cubic-bezier(.21,.06,.15,.99);--spring:cubic-bezier(.34,1.56,.64,1)}
:host([data-dark]){--fg:#faf4f6;--bg:#2a2529;--dim:#cbbfc5;--track:#3a3338;--side:#1c181b;--line:#514850;color-scheme:dark}
*{box-sizing:border-box;font:600 13px/1.4 system-ui;color:var(--fg)}
button,summary{cursor:pointer;-webkit-tap-highlight-color:transparent}
button{border:0;padding:0;background:none}
:focus-visible{outline:3px solid var(--shade,#dc1557);outline-offset:2px}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 2px 6px}
.pill{width:100%;max-width:768px;margin:6px auto 8px var(--left,auto);padding:0 6px;flex-wrap:nowrap}
output{font-size:12px;color:var(--dim)}
[hidden]{display:none!important}

.mini{display:block;width:1em;height:.875em;flex:none;overflow:visible}
.mini__eyes{transform-origin:64px 62px;transition:transform .28s var(--spring);animation:blink 6s 1s infinite}
.mini__lids{transform:translateY(-26px);opacity:0;transition:transform .28s var(--move),opacity .1s}
[data-tone=brutal] .mini__lids,[data-tone=roast] .mini__lids{transform:none;opacity:1}
[data-tone=roast] .mini__lids path:first-child{transform:translateY(-10px)}
[data-tone=off] .mini__eyes{transform:scaleY(.12);animation:none}

/* Solid little blocks with a side. A press pushes them in. */
.slab{display:inline-flex;align-items:center;gap:6px;min-height:31px;margin-bottom:3px;padding:0 13px;border-radius:11px;
 background:var(--track);box-shadow:0 3px 0 var(--side);font-weight:700;transition:transform .2s var(--move),box-shadow .2s var(--move)}
.slab:hover{transform:translateY(-1px);box-shadow:0 4px 0 var(--side)}
.slab:active{transform:translateY(3px);box-shadow:0 0 0 var(--side);transition-duration:.09s}
.slab .mini{font-size:21px;margin-left:-4px}
:host([data-dark]) .slab .mini{filter:drop-shadow(0 0 1px #fff9)}
.slab.hot{background:var(--base);color:var(--type);box-shadow:0 3px 0 var(--shade)}
.slab.hot:active{box-shadow:0 0 0 var(--shade)}
.slab:disabled{opacity:.5;cursor:default;transform:none}

/* The level picker: a candy pill that unfolds into the four choices. */
.pick{position:relative;display:flex;align-items:center;height:36px;margin:4px 0 3px;border-radius:13px;background:var(--track);box-shadow:0 3px 0 var(--side)}
.who{position:relative;z-index:1;display:flex;align-items:center;height:36px;padding:0 13px 0 8px;border-radius:13px;
 background:var(--base);color:var(--type);box-shadow:0 3px 0 var(--shade);font-weight:800;white-space:nowrap;
 transition:background-color .28s var(--move),box-shadow .2s var(--move),transform .2s var(--move),padding .28s var(--move)}
.who:active{transform:translateY(3px);box-shadow:0 0 0 var(--shade)}
.who .mini{font-size:39px;margin:-13px 0 -3px;transition:scale .28s var(--spring)}
.who:hover .mini{scale:1.12 1.07}
.who span{display:block;max-width:90px;padding-left:7px;overflow:hidden;color:inherit;transition:max-width .28s var(--move),padding .28s var(--move),opacity .15s}
.folds{display:grid;grid-template-columns:0fr;visibility:hidden;transition:grid-template-columns .32s var(--move),visibility 0s .32s}
.choices{position:relative;display:flex;min-width:0;overflow:hidden}
[data-open] .folds{grid-template-columns:1fr;visibility:visible;transition:grid-template-columns .32s var(--move)}
[data-open] .who{padding:0 7px}
[data-open] .who span{max-width:0;padding:0;opacity:0}
.choices button{position:relative;z-index:1;height:36px;padding:0 13px;font-weight:700;white-space:nowrap;transition:color .28s var(--move)}
.choices button:focus-visible{outline-offset:-4px;border-radius:12px}
.choices button[aria-pressed=true]{color:var(--type);font-weight:700}
.mark{position:absolute;top:4px;bottom:4px;left:0;width:var(--mark-w,0);border-radius:10px;background:var(--base);
 transform:translateX(var(--mark-x,0));transition:transform .28s var(--move),width .28s var(--move),background-color .28s var(--move)}

/* The chip in a sent message. */
details{white-space:normal;color:var(--dim);overflow-wrap:anywhere;font-size:12.5px}
details[open] summary{margin-bottom:9px}
.original{white-space:pre-wrap;overflow-wrap:break-word}
summary{display:inline-flex;align-items:center;gap:5px;width:fit-content;margin:7px 0 4px;padding:3px 11px 3px 6px;border-radius:10px;white-space:nowrap;
 background:var(--base);color:var(--type);box-shadow:0 2px 0 var(--shade);font-size:12px;font-weight:750;list-style:none;transition:transform .2s var(--spring)}
summary::-webkit-details-marker{display:none}
summary:hover{transform:translateY(-1px)}
summary:active{transform:scale(.96)}
summary .mini{font-size:22px}

/* The card maker. */
dialog{width:min(780px,94vw);max-height:94dvh;padding:0;border:0;border-radius:28px;background:var(--bg);color:var(--fg);box-shadow:0 30px 80px #1d061266;overflow:hidden auto}
dialog::backdrop{background:#2b0d1f9c}
dialog.plain{width:min(430px,94vw);padding:20px}
.maker{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);min-height:min(560px,88dvh)}
.show{position:relative;display:grid;place-items:center;padding:26px;background:var(--base);overflow:hidden;transition:background-color .28s var(--move)}
.show canvas{display:block;max-width:100%;max-height:min(500px,78dvh);border-radius:14px;rotate:-2.5deg;box-shadow:0 7px 0 var(--shade),0 18px 34px #40102b45}
.tools{display:flex;flex-direction:column;padding:24px}
.tools h2{margin:0;font-size:25px;font-weight:800;letter-spacing:-.6px;line-height:1.1}
.tools p{margin:5px 0 14px;color:var(--dim)}
.spread{display:flex;align-items:center;justify-content:space-between;gap:12px}
textarea{width:100%;min-height:112px;padding:12px 14px;border:2px solid var(--line);border-radius:15px;background:var(--bg);font-size:15px;font-weight:550;resize:vertical}
small{font-size:12px;color:var(--dim)}
.group{position:relative;display:flex;margin:12px 0 0;padding:4px;border-radius:14px;background:var(--track)}
.group button{position:relative;z-index:1;flex:1;height:34px;border-radius:11px;font-weight:700;transition:color .28s var(--move)}
.group .mark{border-radius:11px}
.group button[aria-pressed=true]{color:var(--type)}
.swatches{display:flex;gap:10px;margin:14px 0}
.swatches button{flex:1;display:grid;place-items:center;height:52px;margin-bottom:4px;border-radius:14px;background:var(--base);box-shadow:0 4px 0 var(--shade);transition:transform .2s var(--spring),box-shadow .2s var(--move)}
.swatches .mini{font-size:42px;transition:scale .28s var(--spring)}
.swatches button:hover .mini{scale:1.1}
.swatches button[aria-pressed=true]{transform:translateY(4px);box-shadow:0 0 0 var(--shade),inset 0 0 0 3px var(--type)}
.finish{display:flex;gap:10px;margin-top:auto;padding-top:8px}
.finish .slab{min-height:46px;margin-bottom:4px;justify-content:center;border-radius:14px;font-size:15px;box-shadow:0 4px 0 var(--side)}
.finish .hot{flex:1;font-weight:800;box-shadow:0 4px 0 var(--shade)}
.finish .slab:active{transform:translateY(4px);box-shadow:none}
@media(max-width:640px){.maker{grid-template-columns:minmax(0,1fr)}.show canvas{max-height:38dvh}.choices button{padding:0 9px}}
@keyframes blink{0%,46%,50%,100%{scale:1 1}48%{scale:1 .06}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition-duration:1ms!important}}
@media(forced-colors:active){button,summary{border:1px solid}button[aria-pressed=true]{outline:2px solid Highlight}}
`;
