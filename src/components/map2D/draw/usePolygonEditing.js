// usePolygonEditing.js
import L from "leaflet";

export function usePolygonEditing(map, onEditFinish) {
  const enableEditing = (featureLayer) => {
    if (!map || !featureLayer) return;

    const editLayerGroup = new L.FeatureGroup([featureLayer]);
    map.addLayer(editLayerGroup);

    const editControl = new L.Control.Draw({
      edit: {
        featureGroup: editLayerGroup,
        edit: true,
        remove: false,
      },
      draw: false,
    });

    map.addControl(editControl);

    const onEdit = () => {
      const updated = featureLayer.toGeoJSON();
      onEditFinish(updated);
      map.removeControl(editControl);
      map.removeLayer(editLayerGroup);
    };

    map.once(L.Draw.Event.EDITED, onEdit);
  };

  return { enableEditing };
}
