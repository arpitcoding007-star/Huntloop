/**
 * Puts a question in the page's own assistant box and takes the person there.
 * Nothing is asked, so nothing is spent, until they press Ask.
 */
export function askInPage(question: string) {
  const box = document.querySelector<HTMLTextAreaElement>("#ask textarea");
  if (!box) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  if (question && !box.value.trim()) {
    setter?.call(box, question);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  box.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  box.focus({ preventScroll: true });
}
