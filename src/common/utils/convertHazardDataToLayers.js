// utils/convertHazardDataToLayers.js

import { v4 as uuidv4 } from "uuid";

export const convertHazardDataToLayers = (hazardData) => {
  const layers = [];

  for (const [hazardType, polygons] of Object.entries(hazardData)) {
    for (const polygon of polygons) {
      const featureCollection = {
        type: "FeatureCollection",
        features: [polygon],
      };

      layers.push({
        id: uuidv4(),
        name: polygon.properties.name || `${hazardType} polygon`,
        color: polygon.properties.color || "#d3d3d3",
        visible: true,
        type: "custom",
        data: featureCollection,
        hazardType,
        contributor: polygon.properties.contributor || "",
        date: polygon.properties.date || "",
        permanent: false,
      });
    }
  }

  return layers;
};
