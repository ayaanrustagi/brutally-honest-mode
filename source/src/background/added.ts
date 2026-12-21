const ID = "added-sites";
const FILES = ["content.js"];
/** One exact site. A grant for every site must never start us on every page. */
const ONE_SITE = /^https:\/\/[^*/]+\/\*$/u;

/** Sites the person added themselves, on top of the ones in the manifest. */
async function addedSites() {
  const { origins = [] } = await chrome.permissions.getAll();
  const { content_scripts: scripts = [], host_permissions: own = [] } =
    chrome.runtime.getManifest();
  const known = new Set([...scripts.flatMap(({ matches }) => matches), ...own]);
  return origins.filter(
    (origin) => ONE_SITE.test(origin) && !known.has(origin),
  );
}

/** Make the running list match what the person has allowed. */
export async function syncAdded() {
  const matches = await addedSites();
  const registered = await chrome.scripting.getRegisteredContentScripts({
    ids: [ID],
  });
  if (!matches.length) {
    if (registered.length)
      await chrome.scripting.unregisterContentScripts({ ids: [ID] });
    return;
  }
  const script = { id: ID, matches, js: FILES, persistAcrossSessions: true };
  if (registered.length)
    await chrome.scripting.updateContentScripts([script]);
  else await chrome.scripting.registerContentScripts([script]);
}

/** Start on tabs that are already open, so nobody has to reload. */
export async function startOn(origins: string[]) {
  const url = origins.filter((origin) => ONE_SITE.test(origin));
  if (!url.length) return;
  const tabs = await chrome.tabs.query({ url });
  await Promise.allSettled(
    tabs.map(({ id }) =>
      id === undefined
        ? undefined
        : chrome.scripting.executeScript({ target: { tabId: id }, files: FILES }),
    ),
  );
}
