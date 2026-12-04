import { Marker } from "maplibre-gl";
import { openSiteViewer, closeSiteViewer } from "./site-viewer.js";

import { satelliteSites as sites } from "./satellite-sites.js";

const story = document.querySelector("ml-scrollytelling");
let map;
let markers = [];
let visible = false;

function update(chapterId) {
  document.documentElement.classList.toggle("candidate-sites-active", chapterId === "stream-return");
  if (!map) return;
  const show = chapterId === "stream-return";
  if (show === visible) return;
  visible = show;
  if (!show) closeSiteViewer();
  for (const marker of markers) {
    if (show) marker.addTo(map);
    else marker.remove();
  }
}

story.addEventListener("ml-scrollytelling:chapter", event => update(event.detail.chapterId));

async function initialize() {
  await customElements.whenDefined("ml-scrollytelling");
  map = await story.mapReady();
  markers = sites.map(site => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "candidate-site-marker";
    element.setAttribute("aria-label", `View satellite image of ${site.name}`);
    element.title = site.name;
    element.addEventListener("click", event => {
      event.stopPropagation();
      openSiteViewer(site, map);
    });
    // Bottom-center is the triangle's tip, with no coordinate offset.
    return new Marker({
      element,
      anchor: "bottom",
      offset: [0, 0],
      rotationAlignment: "viewport",
      pitchAlignment: "viewport"
    }).setLngLat(site.coordinates);
  });
  update(story.activeChapterId);
}

initialize().catch(error => console.error("Candidate site markers:", error));
