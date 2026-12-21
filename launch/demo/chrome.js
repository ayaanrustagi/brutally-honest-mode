/* The launch page shows the real popup. This stands in for the parts of Chrome it uses. */
(() => {
  const kept = {};
  const listeners = [];
  const tell = () => listeners.forEach((listener) => listener({}, "local"));
  const nothing = async () => undefined;
  window.chrome = {
    runtime: { id: "demo", sendMessage: nothing },
    permissions: { request: nothing, remove: nothing },
    scripting: { executeScript: async () => [] },
    tabs: { query: async () => [], sendMessage: nothing },
    storage: {
      onChanged: { addListener: (listener) => listeners.push(listener) },
      local: {
        get: async () => ({ ...kept }),
        set: async (values) => {
          Object.assign(kept, values);
          tell();
          if (values.level) parent.postMessage({ honestLevel: values.level }, "*");
        },
      },
    },
  };
  // The page around it can set the level too, for example from the big buttons.
  addEventListener("message", ({ source, data }) => {
    const level = data?.honestLevel;
    if (source !== parent || typeof level !== "string" || kept.level === level)
      return;
    Object.assign(kept, { level, last: level });
    tell();
  });
  // Only the ChatGPT link goes anywhere from here.
  addEventListener("click", (event) => {
    const link = event.target.closest?.("a");
    if (link && link.id !== "go") event.preventDefault();
  });
})();
