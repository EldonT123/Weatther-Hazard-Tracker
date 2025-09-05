import React from "react";
import './AbbreviationLegend.css';
import { Color } from "cesium";

export default function AbbreviationLegend({ layers }) {
  // Extract unique abbreviations with their descriptions (meanings)
  // Assuming each layer's abbreviation maps to a meaning stored in properties.abbreviation and properties.meaning (or vulnerability or hazardType)
  
  // You can adjust this depending on where you store the full meaning
  const abbrevMap = {};

  layers.forEach((layer) => {
    if (layer.visible && layer.data?.features) {
      layer.data.features.forEach((feature) => {
        const abbrev = feature.properties?.abbreviation;
        if (abbrev && !abbrevMap[abbrev]) {
          // Adjust the description source here:
          abbrevMap[abbrev] = feature.properties?.meaning || feature.properties?.hazardType || feature.properties?.vulnerability || "No description";
        }
      });
    }
  });

  const abbrevList = Object.entries(abbrevMap);

  if (abbrevList.length === 0) return null;

  return (
    <div style={styles.container}>
      <h4 style={styles.header}>Abbreviations</h4>
      <ul className="abbrev-list">
        {abbrevList.map(([abbr, meaning]) => (
          <li key={abbr} className="abbrev-item">
            <strong>{abbr}</strong>: {meaning}
          </li>
        ))}
      </ul>
    </div>
  );
}

const styles = {
  container: {
    position: "fixed",
    bottom: "148px",
    right: "170px",
    width: "220px",
    maxHeight: "200px",
    overflowY: "auto",
    backgroundColor: "#645d5d",
    borderRadius: "8px",
    border: "2px solid black",
    fontSize: "14px",
    Color: "white",
    boxShadow: "0 0 10px rgba(0,0,0,0.3)",
    padding: "12px",
    zIndex: 1000,
  },
  header: {
    margin: "0 0 8px 0",
    fontSize: "16px",
    color: "white",
    borderBottom: "1px solid #ddd",
    paddingBottom: "4px",
  },
  list: {
    listStyle: "none",
    margin: 0,
    padding: 0,
  },
  item: {
    marginBottom: "6px",
  },
};
