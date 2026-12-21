const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.setContent(
      '<form><textarea id="mobile-composer-prompt"></textarea><button type="submit">Send</button></form>',
    );
    await p.fill("textarea", "Draft 👋\nTwo lines");
    const result = await p.evaluate(() => {
      const field = document.querySelector("textarea"),
        before = field.value;
      field.setRangeText(" [test]", before.length, before.length);
      const added = field.value === before + " [test]";
      field.setRangeText("", before.length, field.value.length);
      return { added, restored: field.value === before };
    });
    console.log(result);
    if (!result.added || !result.restored) throw Error("Unsafe write");
  } finally {
    await b.close();
  }
})();
