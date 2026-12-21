import { suffix, type Level } from "../core";

const SETTLE_MS = 20000; // a new chat gets its own address soon after the first message
const CHAT_ID = /[\w-]{12,}/u; // addresses of saved chats carry a long id
const STARTING = /\/new(\/|$)/u; // some sites pass through a second address on the way
const isSaved = (path: string) => CHAT_ID.test(path) && !STARTING.test(path);
const chat = { path: location.pathname, notes: [] as string[], sentAt: 0 };

/**
 * What was added to each message of this chat, for sites whose own messages
 * cannot be read. Holds only our notes, never what the person wrote, and is
 * gone when the page closes.
 */
export function remembered() {
  if (chat.path !== location.pathname) {
    const isSameChat =
      !isSaved(chat.path) &&
      CHAT_ID.test(location.pathname) &&
      chat.notes.length === 1 &&
      Date.now() - chat.sentAt < SETTLE_MS;
    if (!isSameChat) chat.notes = [];
    chat.path = location.pathname;
  }
  return chat.notes;
}
export function remember(level?: Level) {
  chat.notes = [...remembered(), level ? suffix(level) : ""];
  chat.sentAt = Date.now();
}
