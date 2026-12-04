const carousel = document.querySelector(".rock-flour-carousel");
const slides = [...carousel.querySelectorAll(".rock-flour-slide")];
const steps = [...carousel.querySelectorAll("[data-step]")];
let current = 0;

function showSlide(index) {
  current = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => { slide.hidden = i !== current; });
  steps.forEach((step, i) => {
    if (i === current) step.setAttribute("aria-current", "true");
    else step.removeAttribute("aria-current");
  });
}

carousel.querySelector(".rock-flour-prev").addEventListener("click", () => showSlide(current - 1));
carousel.querySelector(".rock-flour-next").addEventListener("click", () => showSlide(current + 1));
steps.forEach(step => step.addEventListener("click", () => showSlide(Number(step.dataset.step))));
carousel.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    showSlide(current + (event.key === "ArrowRight" ? 1 : -1));
  }
});
