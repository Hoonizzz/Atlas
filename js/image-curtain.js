for (const curtain of document.querySelectorAll(".image-curtain")) {
  const range = curtain.querySelector(".curtain-range");
  function update() {
    const value = Math.max(0, Math.min(100, Number(range.value)));
    curtain.style.setProperty("--curtain-position", `${value}%`);
    range.setAttribute("aria-valuetext", `May image covers ${Math.round(value)} percent`);
  }
  // The native range preserves arrow-key controls and assistive technology.
  range.addEventListener("input", update);
  function move(event) {
    const bounds = curtain.getBoundingClientRect();
    range.value = String(Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100)));
    update();
  }
  range.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.preventDefault();
    range.focus({ preventScroll: true });
    range.setPointerCapture(event.pointerId);
    move(event);
  });
  range.addEventListener("pointermove", event => {
    if (range.hasPointerCapture(event.pointerId)) move(event);
  });
  function release(event) {
    if (range.hasPointerCapture(event.pointerId)) range.releasePointerCapture(event.pointerId);
  }
  range.addEventListener("pointerup", release);
  range.addEventListener("pointercancel", release);
  update();
}
