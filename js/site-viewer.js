import { Map as MapLibreMap } from "maplibre-gl";

const dialog = document.querySelector(".site-viewer");
const square = dialog.querySelector(".site-viewer-square");
const host = dialog.querySelector(".site-viewer-map");
const status = dialog.querySelector(".site-viewer-status");
const title = dialog.querySelector("h2");
const coordinates = dialog.querySelector(".site-viewer-coordinates");
const zoomIn = dialog.querySelector(".site-viewer-zoom-in");
const zoomOut = dialog.querySelector(".site-viewer-zoom-out");
const closeButton = dialog.querySelector(".site-viewer-close");
let viewer;
let returnFocus;
let preparing = false;
let loadingTimeout;

function updateZoomButtons() {
  if (!viewer) return;
  zoomIn.disabled = viewer.getZoom() >= viewer.getMaxZoom();
  zoomOut.disabled = viewer.getZoom() <= viewer.getMinZoom();
}

function finishPreparing() {
  if (!dialog.open) return;
  preparing = false;
  clearTimeout(loadingTimeout);
  status.hidden = true;
  updateZoomButtons();
}

function createViewer(mainMap, site, zoom) {
  const style = mainMap.getStyle();
  const satellite = style.layers.find(layer => layer.id === "satellite");
  if (!satellite) throw new Error("Satellite layer is unavailable");
  viewer = new MapLibreMap({
    container: host,
    style: {
      version: 8,
      sources: { imagery: structuredClone(style.sources[satellite.source]) },
      layers: [{ id: "site-satellite", type: "raster", source: "imagery", paint: {
        "raster-opacity": 1, "raster-fade-duration": 0, "raster-resampling": "linear"
      } }]
    },
    center: site.coordinates,
    zoom,
    minZoom: 3,
    maxZoom: 22,
    interactive: true,
    // Keep story scrolling and map rotation separate from left-button panning.
    scrollZoom: false,
    dragRotate: false,
    boxZoom: false,
    doubleClickZoom: false,
    keyboard: false,
    touchZoomRotate: false,
    touchPitch: false,
    attributionControl: false,
    renderWorldCopies: false,
    fadeDuration: 0,
    // Retain nearby tiles when they leave the expanded viewport.
    maxTileCacheSize: 256
  });
  viewer.on("idle", finishPreparing);
  viewer.on("zoom", updateZoomButtons);
  viewer.on("error", event => {
    console.error("Site satellite map:", event.error);
    if (preparing && dialog.open) {
      status.textContent = "Some imagery could not load. Try moving or zooming out.";
    }
  });
}

export function openSiteViewer(site, mainMap) {
  returnFocus = document.activeElement;
  title.textContent = site.name;
  coordinates.textContent = `${site.coordinates[1].toFixed(4)}\u00b0 N, ${Math.abs(site.coordinates[0]).toFixed(4)}\u00b0 W`;
  if (!dialog.open) dialog.show();
  document.documentElement.classList.add("site-viewer-open");
  closeButton.focus();
  preparing = true;
  status.hidden = false;
  status.textContent = "Loading satellite map and surrounding area...";
  clearTimeout(loadingTimeout);
  loadingTimeout = setTimeout(() => {
    if (preparing && dialog.open) {
      status.textContent = "Imagery is taking longer to load. You can move or zoom out to try another view.";
    }
  }, 45000);
  try {
    // Preserve the geographic footprint of the old 1024px image at zoom 12.
    const side = square.getBoundingClientRect().width;
    const zoom = Math.max(3, Math.min(22, 12 + Math.log2(side / 1024)));
    if (!viewer) createViewer(mainMap, site, zoom);
    else {
      viewer.stop();
      viewer.resize();
      viewer.jumpTo({ center: site.coordinates, zoom, bearing: 0, pitch: 0 });
    }
    updateZoomButtons();
    viewer.triggerRepaint();
  } catch (error) {
    clearTimeout(loadingTimeout);
    status.textContent = "Unable to initialize satellite imagery.";
    console.error(error);
  }
}

export function closeSiteViewer() {
  if (dialog.open) dialog.close();
}

closeButton.addEventListener("click", closeSiteViewer);
zoomIn.addEventListener("click", () => {
  if (viewer) viewer.easeTo({ zoom: Math.min(viewer.getMaxZoom(), viewer.getZoom() + 1), duration: 200 });
});
zoomOut.addEventListener("click", () => {
  if (viewer) viewer.easeTo({ zoom: Math.max(viewer.getMinZoom(), viewer.getZoom() - 1), duration: 200 });
});
dialog.addEventListener("close", () => {
  document.documentElement.classList.remove("site-viewer-open");
  preparing = false;
  clearTimeout(loadingTimeout);
  viewer?.stop();
  returnFocus?.focus();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && dialog.open) {
    event.preventDefault();
    closeSiteViewer();
  }
});
// The same live map is reused across sites, preserving its tile cache.
new ResizeObserver(() => {
  if (viewer && dialog.open) viewer.resize();
}).observe(square);
