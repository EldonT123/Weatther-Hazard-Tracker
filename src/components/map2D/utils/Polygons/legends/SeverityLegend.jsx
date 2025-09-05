import React from "react";

export default function SeverityLegend() {
  const severityColors = [
    { color: "#ff0000", label: "Major" },      // red
    { color: "orange", label: "Severe" },
    { color: "#ffff00", label: "Marginal" },   // yellow
    { color: "#505050", label: "Minor" },      // dark grey
    { color: "#d3d3d3", label: "None" },       // light grey
  ];

  return (
    <div style={styles.container}>
      <h5 style={styles.header}>Severity Colors</h5>
      <ul style={styles.list}>
        {severityColors.map(({ color, label }) => (
          <li key={color} style={styles.item}>
            <div
              style={{
                ...styles.colorBox,
                backgroundColor: color,
              }}
            />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

const styles = {
  container: {
    backgroundColor: "#645d5d",
    borderRadius: 8,
    border: "2px solid black",
    padding: 12,
    boxShadow: "0 0 10px rgba(0,0,0,0.3)",
    fontSize: 14,
    color: "white",
    maxHeight: 250,
    overflowY: "auto",
  },
  header: {
    margin: "0 0 10px 0",
    fontSize: 16,
    borderBottom: "1px solid #ddd",
    paddingBottom: 6,
  },
  list: {
    listStyle: "none",
    padding: 0,
    margin: 0,
  },
  item: {
    display: "flex",
    alignItems: "center",
    marginBottom: 8,
  },
  colorBox: {
    width: 20,
    height: 20,
    border: "1px solid #000",
    marginRight: 10,
  },
};
