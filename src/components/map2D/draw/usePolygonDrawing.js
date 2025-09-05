// usePolygonDrawing.js
import L from "leaflet";

export function usePolygonDrawing(map, onDrawFinish, color = "#ff0000") {
  const startDrawing = () => {
    if (!map) return;
    const draw = new L.Draw.Polygon(map, {
      showArea: true,
      shapeOptions: {
        color: color,
      },
    });
    draw.enable();

    const handleCreated = (e) => {
      const layer = e.layer;
      map.eachLayer(l => l.off?.()); // cleanup any old listeners
      onDrawFinish(layer.toGeoJSON(), layer);
    };

    map.once(L.Draw.Event.CREATED, handleCreated);
  };

  return { startDrawing };
}
