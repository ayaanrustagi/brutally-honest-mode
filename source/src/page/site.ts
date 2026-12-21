import list from "../sites.json";

/** How to find things on one AI site. Everything but the editor can be missing. */
export type Site = {
  name: string;
  url: string;
  hosts: string[];
  /** Only change a message when every part of the page is recognised. */
  strict?: boolean;
  editor?: string;
  send?: string;
  stop?: string;
  user?: string;
  userText?: string;
  assistant?: string;
  assistantText?: string;
};
export const sites: Site[] = list;

export const siteFor = (host: string) =>
  sites.find(({ hosts }) => hosts.includes(host));

/** An AI site that the person added. The page's own clues have to do. */
const added: Site = { name: "This site", url: "", hosts: [] };
export const site = siteFor(location.hostname) ?? added;
