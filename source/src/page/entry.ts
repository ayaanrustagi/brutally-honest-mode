// The popup can start this on a tab that was open before the extension was
// installed. One page must never run it twice.
const KEY = "brutallyHonestMode";
if (!Reflect.has(window, KEY)) {
  Reflect.set(window, KEY, true);
  void import("./content");
}
