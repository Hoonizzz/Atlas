import { Map as MapLibreMap } from "maplibre-gl";

const story = document.querySelector("ml-scrollytelling");
const lens = document.querySelector(".bed-lens");
let map;
let magnifier;
let active = false;
let pointer;
let frame;

function hide() {
  pointer = undefined;
  lens.hidden = true;
  document.documentElement.classList.remove("bed-lens-visible");
  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
}

function createMagnifier(center) {
  // Keep the main map unchanged; darken only the magnifier's basemap.
  const style = map.getStyle();
  const layers = style.layers.filter(layer =>
    layer.id === "satellite" || layer.id === "Greenland_Bed_Visual"
  ).map(layer => ({ ...structuredClone(layer), layout: { ...layer.layout, visibility: "visible" } }));
  const satellite = layers.find(layer => layer.id === "satellite");
  satellite.paint = {
    ...satellite.paint,
    "raster-saturation": -1,
    "raster-brightness-min": 0,
    "raster-brightness-max": 0.18,
    "raster-opacity": 0.35,
    "raster-fade-duration": 0
  };
  const bed = layers.find(layer => layer.id === "Greenland_Bed_Visual");
  // Opaque terrain prevents satellite tile seams showing through the bed.
  bed.paint = { ...bed.paint, "raster-opacity": 1 };
  const sources = Object.fromEntries(layers.map(layer => [layer.source, structuredClone(style.sources[layer.source])]));
  layers.unshift({ id: "lens-dark-background", type: "background", paint: { "background-color": "#101a25" } });
  magnifier = new MapLibreMap({
    container: lens.querySelector(".bed-lens-map"),
    style: { version: 8, sources, layers },
    center,
    zoom: map.getZoom() + 2,
    interactive: false,
    attributionControl: false,
    renderWorldCopies: false,
    fadeDuration: 0
  });
}

function draw() {
  frame = undefined;
  if (!active || !map || !pointer || document.hidden ||
      document.documentElement.classList.contains("atlas-loading")) {
    hide();
    return;
  }
  const bounds = map.getCanvas().getBoundingClientRect();
  const { x, y } = pointer;
  if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) {
    hide();
    return;
  }
  const center = map.unproject([x - bounds.left, y - bounds.top]);
  if (!Number.isFinite(center.lng) || !Number.isFinite(center.lat)) {
    hide();
    return;
  }
  lens.hidden = false;
  document.documentElement.classList.add("bed-lens-visible");
  const size = lens.getBoundingClientRect();
  // Keep the square centered on the pointer, even at viewport edges.
  lens.style.left = `${x - size.width / 2}px`;
  lens.style.top = `${y - size.height / 2}px`;
  if (!magnifier) createMagnifier(center);
  magnifier.resize();
  magnifier.jumpTo({ center, zoom: map.getZoom() + 2, bearing: map.getBearing(), pitch: 0 });
}

function schedule() {
  if (frame === undefined) frame = requestAnimationFrame(draw);
}

document.addEventListener("pointermove", event => {
  if (!active || event.pointerType === "touch" || event.composedPath().some(node =>
    node.matches?.(".chapter-content, .site-header, a, button, input, [role='navigation']")
  )) {
    hide();
    return;
  }
  pointer = { x: event.clientX, y: event.clientY };
  schedule();
}, { passive: true });
document.documentElement.addEventListener("pointerleave", hide);
window.addEventListener("blur", hide);
window.addEventListener("scroll", hide, { passive: true });
window.addEventListener("resize", hide);
document.addEventListener("visibilitychange", hide);
story.addEventListener("ml-scrollytelling:chapter", event => {
  active = event.detail.chapterId === "squirrels";
  hide();
});

async function initialize() {
  await customElements.whenDefined("ml-scrollytelling");
  map = await story.mapReady();
  active = story.activeChapterId === "squirrels";
  map.on("move", schedule);
}

initialize().catch(error => console.error("Bed terrain magnifier:", error));
