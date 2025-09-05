import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import { renderGeoJsonLeaflet } from "./renderOverlay";
import { getPolygonCentroid } from "./utils/Polygons/polygonCentroid";
function Map2D({ onMapReady, onPolygonCreated, showDrawToolbar, editMode, onPolygonSelected, uploadedLayer, showUploadedLayer, layers, orderedHazards, showAbbreviation = true }) {
  const mapInitialized = useRef(false);
  const prevShow = useRef(showUploadedLayer);
  const layerRefs = useRef({});
  const labelRefs = useRef([]);

  const [mapReady, setMapReady] = useState(false);

  
  
  // ✅ Dedicated label rendering hook
  useEffect(() => {
    console.log("Label effect triggered. Layers data:", layers);
    if (!mapInitialized.current || !window.leafletMap) return;
    

    const map = window.leafletMap;

    // Delay until at least one layer has a defined abbreviation
    const hasAbbreviations = layers.some(layer =>
      layer.visible &&
      layer.data?.features?.[0]?.properties?.abbreviation
    );

    if (!hasAbbreviations) {
      console.log("⏳ Waiting for abbreviation data...");
      return; // Don't render labels yet
    }

    // 🧹 Clear previous labels
    labelRefs.current.forEach(({ marker }) => {
      if (map.hasLayer(marker)) {
        map.removeLayer(marker);
      }
    });
    labelRefs.current = [];

    console.log("✅ Rendering labels for visible layers:");
    layers.forEach((layer) => {
      if (!layer.visible) return;

      const feature = layer.data.features?.[0];
      const abbrev = feature?.properties?.abbreviation;
      // console.log("🔎 Checking label:", {
      //   id: layer.id,
      //   abbrev,
      //   props: feature?.properties,
      // });

      if (abbrev) {
        const centroid = getPolygonCentroid(feature.geometry.coordinates[0]);
       // console.log("📍 Centroid for", abbrev, centroid);

        const labelIcon = L.divIcon({
          html: `<div class="label-container"><span class="label-text">${abbrev}</span></div>`,
          className: "polygon-label",
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });

        const marker = L.marker([centroid[1], centroid[0]], { icon: labelIcon })

         // 🕒 Delay to ensure DOM is ready
        marker.on("add", () => {
          const el = marker.getElement();
          if (el) {
            labelRefs.current.push({ marker, element: el });
            console.log("✅ Label DOM attached for", abbrev);
          } else {
            console.warn("❌ Still failed to get label DOM for", abbrev);
          }
        });
        marker.addTo(map); 
      }
    });
  }, [layers]);

  

  useEffect(() => {
    if (mapInitialized.current) return;
    labelRefs.current = []; // 🧹 Clear out old labelRefs to prevent duplicate tracking


     const container = document.getElementById("map2d");
    if (container && container._leaflet_id) {
      // 🧹 This is key — allows reinit
      container._leaflet_id = null;
    }

    const map = L.map("map2d", {
      zoomControl: true,
      attributionControl: true,
    }).setView([55.0000, -126.8061], 6);
    
    window.leafletMap = map;
    mapInitialized.current = true;
    setMapReady(true);
    onMapReady?.();

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    window.drawnItems = drawnItems;

    // Add existing polygons from App layers state (pass them via props if you want)
    // For now you can consider adding this on layer state changes...

    // Draw Control (only polygon enabled)
    const drawControl = new L.Control.Draw({
      draw: {
        polygon: {
          allowIntersection: false,
          showArea: true,
          shapeOptions: {
            color: "#ff0000",
          },
        },
        polyline: false,
        rectangle: false,
        circle: false,
        marker: false,
        circlemarker: false,
      },
      edit: {
        featureGroup: drawnItems,
        edit: true,
        remove: true,
      },
    });

    map.addControl(drawControl);

    map.on(L.Draw.Event.CREATED, (e) => {
      console.log("🔁 Leaflet fired draw:created");
      const layer = e.layer;
      drawnItems.addLayer(layer);
      const geojson = layer.toGeoJSON();

      onPolygonCreated?.(geojson); // ✅ Call only once
    });

    map.on("click", (e) => {
      if (!editMode) return;
      let found = null;
      drawnItems.eachLayer((layer) => {
        if (
          layer instanceof L.Polygon && layer.getBounds().contains(e.latlng)
        ) {
          found = layer;
        }
      });

      if (found) {
        // Highlight the selected polygon
        map.fitBounds(found.getBounds(), { maxZoom: 14 });
        onPolygonSelected?.(found);
      }
    });

    map.on("zoomend", () => {
      const zoom = map.getZoom();
      const scale = Math.pow(0.9, 18 - zoom); // tweak this formula as needed
      //console.log(`🔍 Zoom level: ${zoom}, Scale: ${scale}`);
      console.log("🧪 labelRefs.current contents:", labelRefs.current);
      labelRefs.current.forEach(({ element }, index) => {
        if (element) {
          const textEl = element.querySelector(".label-text");
          if (textEl) {
            textEl.style.transform = `scale(${scale})`;
            textEl.style.transformOrigin = "center center";
            // Log the transform applied to each abbreviation label
            console.log(`📌 Label ${index + 1} scaled to: ${element.style.transform}`);
          }
        }
      });
    }); // ✅ Close zoomend handler

  }, [onMapReady]); // ✅ Close useEffect


  const previousVisibility = useRef(null);

  // 🔁 Handle show/hide of uploaded weather layer on toggle
  useEffect(() => {
    if (!mapInitialized.current || !window.leafletMap) return;

    const map = window.leafletMap;

    // 🧹 Step 1: Fully remove all previously rendered layers
    Object.values(layerRefs.current).forEach((entry) => {
      if (!entry) return;

      if (entry.polygon && map.hasLayer(entry.polygon)) {
        map.removeLayer(entry.polygon);
      }

      if (entry.label && map.hasLayer(entry.label)) {
        map.removeLayer(entry.label);
      }

      if (map.hasLayer(entry)) {
        map.removeLayer(entry);
      }
    });
    

    layerRefs.current = {}; // Clear registry

    // 🧠 Step 2: Sort based on orderedHazards
    const permanentLayers = layers.filter(l => l.permanent);
    const nonPermanentLayers = layers
      .filter(l => !l.permanent)
      .sort((a, b) => {
        const hazardA = a.hazardType || "Uncategorized";
        const hazardB = b.hazardType || "Uncategorized";
        return orderedHazards.indexOf(hazardA) - orderedHazards.indexOf(hazardB);
      });

    const sortedLayers = [...permanentLayers, ...nonPermanentLayers];

    // 🎨 Step 3: Add all visible layers back in correct order
    console.log("Rendering labels for visible layers:", layers.filter(l => l.visible));

    // layers.forEach((layer, index) => {
    //   console.log(`Layer ${index} features:`, layer.data.features);
    //   layer.data.features.forEach((feature, fIndex) => {
    //     console.log(`Layer ${index} Feature ${fIndex} properties:`, feature.properties);
    //   });
    // });
    sortedLayers.forEach((layer) => {
      if (layer.visible) {
        const geoLayer = renderGeoJsonLeaflet(map, layer.data, null, false, true);
        layerRefs.current[layer.id] = geoLayer;
      }
    });

    // ⬆️ Step 4: Bring visible layers to front in sorted order
    sortedLayers.forEach((layer) => {
      const entry = layerRefs.current[layer.id];
      if (!entry) return;

      const polygon = entry.polygon || entry;  // fallback
      if (map.hasLayer(polygon)) {
        map.removeLayer(polygon);
        polygon.addTo(map);

        if (layer.permanent && polygon.eachLayer) {
          polygon.eachLayer((subLayer) => {
            if (subLayer.bringToBack) {
              subLayer.bringToBack(); // ✅ move each individual shape to back
            }
          });
        }
      }
      // Optional: also bring label to front
      if (entry.label && map.hasLayer(entry.label)) {
        map.removeLayer(entry.label);
        entry.label.addTo(map);
      }
    });
  }, [layers, orderedHazards]);

  

  


  
 // <-- must depend on layers!

  return (
    <>
      <div
        id="map2d"
        style={{
          width: "100%",
          height: "100%",
          position: "absolute",
          top: 0,
          left: 0,
          zIndex: 0,
        }}
      />

      
    </>
  );
}

export default Map2D;