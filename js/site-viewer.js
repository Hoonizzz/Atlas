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

// The native cache uses EPSG:3184. Request Web Mercator exports instead
// so MapLibre positions the orthophotos correctly.
const ORTHOPHOTO_SERVICE = "https://kort.nunagis.gl/refserver/rest/services/Ortofoto/Byortofotos/ImageServer";
const ORTHOPHOTO_TILES = `${ORTHOPHOTO_SERVICE}/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=png32&interpolation=RSP_BilinearInterpolation&f=image`;

// Authenticated WMS exports cached locally; API keys never reach the browser.
function spotImage(site, wide = false) {
  const image = wide ? site.wideImage : site.image;
  return {
    type: "image",
    url: new URL("../" + image.file, import.meta.url).href,
    coordinates: image.coordinates
  };
}
let selectedSite;
function updateSiteImage() {
  const source = viewer.getSource("spot-selected");
  if (source && selectedSite) {
    const image = spotImage(selectedSite);
    source.updateImage({ url: image.url, coordinates: image.coordinates });
  }
  const wideSource = viewer.getSource("spot-wide-selected");
  if (wideSource && selectedSite) {
    const image = spotImage(selectedSite, true);
    wideSource.updateImage({ url: image.url, coordinates: image.coordinates });
  }
}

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
  const mainStyle = mainMap.getStyle();
  const satellite = mainStyle.layers.find(layer => layer.id === "satellite");
  if (!satellite) throw new Error("Satellite fallback layer is unavailable");
  // Extend the existing main-map attribution; keep the inset UI unchanged.
  const creditHost = mainMap.getContainer().querySelector(".maplibre-ctrl-attrib-inner");
  if (creditHost && !creditHost.querySelector(".spot-image-credit")) {
    const credit = document.createElement("a");
    credit.className = "spot-image-credit";
    credit.href = "https://dataforsyningen.dk/data/4783";
    credit.target = "_blank";
    credit.rel = "noopener noreferrer";
    credit.textContent = " | SPOT © Dataforsyningen / Klimadatastyrelsen";
    creditHost.append(credit);
  }
  viewer = new MapLibreMap({
    container: host,
    style: {
      version: 8,
      sources: {
        fallback: structuredClone(mainStyle.sources[satellite.source]),
        "spot-selected": spotImage(site),
        "spot-wide-selected": spotImage(site, true),
        imagery: {
        type: "raster",
        tiles: [ORTHOPHOTO_TILES],
        tileSize: 512,
        minzoom: 3,
        maxzoom: 20,
        attribution: 'Orthophoto © Asiaq / <a href="https://nunagis.gl/" target="_blank" rel="noopener noreferrer">NunaGIS</a>'
      } },
      layers: [{ id: "site-background", type: "background", paint: { "background-color": "#121e2b" } },
      // Byortofotos covers selected towns, not every candidate site. Its
      // transparent no-data pixels reveal the existing satellite imagery.
      { id: "site-satellite-fallback", type: "raster", source: "fallback", paint: {
        "raster-opacity": 1, "raster-fade-duration": 0
      } },
      { id: "site-satellite", type: "raster", source: "imagery", paint: {
        "raster-opacity": 1, "raster-fade-duration": 0, "raster-resampling": "linear"
      } },
      { id: "site-spot-wide-selected", type: "raster", source: "spot-wide-selected",
        minzoom: 10.13,
        paint: { "raster-opacity": 1, "raster-fade-duration": 0, "raster-resampling": "linear" }
      },
      { id: "site-spot-selected", type: "raster", source: "spot-selected",
        // 512px map tiles: 1:250,000 at zoom 10.13 in EPSG:3857.
        minzoom: 10.13,
        paint: { "raster-opacity": 1, "raster-fade-duration": 0, "raster-resampling": "linear" }
      }]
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
  viewer.on("load", updateSiteImage);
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
  selectedSite = site;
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
    const zoom = Math.max(10.5, Math.min(22, 12 + Math.log2(side / 1024)));
    if (!viewer) createViewer(mainMap, site, zoom);
    else {
      viewer.stop();
      updateSiteImage();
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
