/** Keep the sliding slab under the chosen one, and stretch it to fit. */
export function followChoice(group: HTMLElement, chosen: () => HTMLElement | null | undefined) {
  const place = () => {
    const block = chosen();
    group.toggleAttribute("data-empty", !block);
    if (!block) return;
    group.style.setProperty("--mark-x", block.offsetLeft + "px");
    group.style.setProperty("--mark-w", block.offsetWidth + "px");
  };
  new ResizeObserver(place).observe(group);
  place();
  // It is put in place without a move the first time, and slides from then on.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => group.classList.add("is-placed")),
  );
  return place;
}
