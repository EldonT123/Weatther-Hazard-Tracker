import { useState } from "react";
import FilterPanel from "components/shared/layerFiles/layerFiltering/FilterPanel";
import LayerList from "components/shared/layerFiles/layerFiltering/LayerList";



// Temporary in-memory store (later you can hook this to file saving)
export const hazardTypes = ["fire", "flood", "heatwave", "snowstorm", "windstorm"];

export const initialHazardData = hazardTypes.reduce((acc, type) => {
  acc[type] = [];
  return acc;
}, {});

// === File: App.js ===


function App() {
  const [hazardData, setHazardData] = useState(initialHazardData);
  const [filter, setFilter] = useState({
    hazardType: "all",
    contributor: "",
    dateFrom: null,
    dateTo: null,
  });

  const addPolygonToHazard = (hazardType, polygonData) => {
    setHazardData((prev) => ({
      ...prev,
      [hazardType]: [...prev[hazardType], polygonData],
    }));
  };

  const filteredPolygons = Object.entries(hazardData)
    .flatMap(([type, polygons]) => {
      if (filter.hazardType !== "all" && type !== filter.hazardType) return [];
      return polygons.filter((poly) => {
        const matchContributor = !filter.contributor || poly.contributor.includes(filter.contributor);
        const matchDate = (!filter.dateFrom || new Date(poly.date) >= new Date(filter.dateFrom)) &&
                          (!filter.dateTo || new Date(poly.date) <= new Date(filter.dateTo));
        return matchContributor && matchDate;
      });
    });

  return (
    <div className="app">
      <FilterPanel filter={filter} setFilter={setFilter} />
      <LayerList layers={filteredPolygons} />
      {/* Other components for map, pane, etc. */}
    </div>
  );
}
