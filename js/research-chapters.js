// Move the existing interactive sections intact, preserving their listeners.
// YAML chapters provide the normal chapter navigation and scroll activation.
export const researchChaptersReady = (async () => {
  const story = document.querySelector("ml-scrollytelling");
  await customElements.whenDefined("ml-scrollytelling");
  await story.mapReady();
  for (const [id, selector] of [
    ["rock-flour", ".rock-flour-research"],
    ["meltwater-transition", ".meltwater-comparison"]
  ]) {
    const chapter = story.querySelector(`.scrolly-chapter[data-chapter-id="${id}"]`);
    const section = document.querySelector(selector);
    const content = chapter?.querySelector(".chapter-content");
    if (!content || !section) throw new Error(`Missing research chapter: ${id}`);
    chapter.classList.add("research-chapter");
    chapter.setAttribute("aria-labelledby", section.getAttribute("aria-labelledby"));
    content.replaceChildren(section);
  }
})();
