import L from "leaflet";
import { getPolygonCentroid } from "./utils/Polygons/polygonCentroid";

export function renderGeoJsonLeaflet(
  map,
  geojson,
  onPolygonClick = null,
  editMode = false
) {
  try {
    // Ensure the global polygon map is initialized
    if (!window.drawnPolygons) {
      window.drawnPolygons = new Map(); // id => Leaflet layer
    }

    // Create a group to hold polygons and labels
    const layerGroup = L.layerGroup();

    const geoJsonLayer = L.geoJSON(geojson, {
      style: (feature) => ({
        color: feature.properties.color || "#3388ff",
        weight: 2,
        fillOpacity: 0.2,
      }),

      onEachFeature: (feature, layer) => {
        const id = feature.properties?.id;
        if (!id) {
          //console.warn("⚠️ Feature missing ID — cannot track for editing.");
          return;
        }

        // Save reference to this polygon layer for editing later
        window.drawnPolygons.set(id, layer);

        // Polygon click behavior
        layer.on("click", (e) => {
          if (editMode && onPolygonClick) {
            onPolygonClick(feature, layer); // existing edit support
          } else if (!editMode) {
            // Show popup metadata
            const {
              name,
              hazardType,
              contributor,
              date,
              evidence,
              vulnerability,
            } = feature.properties;

            const popupContent = `
              <div style="max-width: 250px;">
                <strong>${name || "Unnamed Polygon"}</strong><br/>
                <b>Hazard Type:</b> ${hazardType || "N/A"}<br/>
                <b>Vulnerabilities:</b> ${vulnerability || "N/A"}<br/>
                <b>Contributor:</b> ${contributor || "N/A"}<br/>
                <b>Date:</b> ${
                  date ? new Date(date).toLocaleString() : "N/A"
                }<br/>
                <b>Evidence:</b>
                <div style="max-height: 80px; overflow-y: auto; border: 1px solid #ccc; padding: 4px; margin-top: 4px;">
                  ${evidence || "No evidence provided."}
                </div>
              </div>
            `;

            layer.bindPopup(popupContent).openPopup(e.latlng);
          }
        });

        // Add label if abbreviation exists
        const abbrev = feature.properties?.abbreviation;
        if (abbrev) {
          const coords = feature.geometry?.coordinates?.[0];
          const color = feature.properties?.color || "#888";

          if (coords) {
            const centroid = getPolygonCentroid(coords);

            const label = L.marker([centroid[1], centroid[0]], {
              icon: L.divIcon({
                className: "polygon-label",
                html: `
                  <div style="
                    background-color: ${color};
                    border: 2px solid Black;
                    color: Black;
                    font-weight: bold;
                    font-size: 10px;
                    padding: 2px 6px;
                    border-radius: 4px;
                    box-shadow: 0 0 2px rgba(0,0,0,0.3);
                    white-space: nowrap;
                  ">
                    ${abbrev}
                  </div>
                `,
                iconSize: null,
              }),
              interactive: false,
            });

            label.addTo(layerGroup);

            if (!layer._labels) {
              layer._labels = [];
            }
            layer._labels.push(label);
          }
        }

        // Add the polygon itself to the group
        layer.addTo(layerGroup);
      },
    });

    // Add the geoJson layer to the group (mostly empty now as polygons added individually)
    geoJsonLayer.addTo(layerGroup);

    // Add the whole group to the map
    layerGroup.addTo(map);

    // Return the group so caller can manage removal
    return layerGroup;
  } catch (e) {
    console.error("🚨 Leaflet failed to render GeoJSON:", e);
    setTimeout(() => {
      throw e;
    }, 10000);
  }
}
