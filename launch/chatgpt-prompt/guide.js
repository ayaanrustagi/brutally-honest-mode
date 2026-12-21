const notice = document.querySelector("#notice");
document.querySelectorAll("[data-copy]").forEach((button) => {
  const label = button.textContent;
  button.onclick = async () => {
    const quote = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(quote.textContent);
      button.textContent = "Copied";
      notice.textContent = "Copied. Paste it after your question.";
      setTimeout(() => (button.textContent = label), 1800);
    } catch {
      getSelection().selectAllChildren(quote);
      notice.textContent = "Press ⌘C or Ctrl+C to copy.";
    }
  };
});
