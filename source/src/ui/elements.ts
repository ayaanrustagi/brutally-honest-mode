import { dark } from "../page/selectors";
import { PAGE_STYLE } from "./page-style";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = "",
  cls = "",
) {
  const item = document.createElement(tag);
  item.textContent = text;
  item.className = cls;
  return item;
}
export function button(label: string, action: () => void, cls = "") {
  const b = el("button", label, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}
let sheet: CSSStyleSheet | undefined;
/** Shared by every piece, and not subject to the page's own style rules. */
function pageStyle() {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(PAGE_STYLE);
  }
  return sheet;
}
export function host() {
  const node = el("div");
  node.dataset.bhm = "";
  node.style.cssText =
    "display:block;position:relative;min-width:0;flex:none;max-width:100%";
  const root = node.attachShadow({ mode: "open" });
  root.adoptedStyleSheets = [pageStyle()];
  node.toggleAttribute("data-dark", dark());
  return { node, root };
}
