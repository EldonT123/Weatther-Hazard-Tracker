import React, { useEffect, useState } from "react";
import "./PolygonEditorPopup.css";

export default function PolygonEditorPopup({ polygon, onChange, onSave, onCancel, onDelete  }) {
  const metadata = polygon?.properties || {};
  const isCustomHazard = metadata.hazardType === "custom";

  const [hazardOptions, setHazardOptions] = useState([]);

  useEffect(() => {
    // Fetch hazard types
    fetch(`${process.env.REACT_APP_API_URL}/api/hazardTypes`)
      .then((res) => {
        if (!res.ok) throw new Error("Network response was not ok");
        return res.json();
      })
      .then((data) => {
        const withCustom = [...data];
        if (!withCustom.includes("custom")) {
          withCustom.push("custom");
        }
        setHazardOptions(withCustom);
      })
      .catch((err) => console.error("❌ Failed to fetch hazard types", err));
  }, []);

  return (
    <div className="side-drawer">
      <button
        className="delete-button"
        onClick={() => onDelete(polygon)}
        title="Delete this polygon"
      >
        🗑️
      </button>
      <h2>Edit Hazard Polygon</h2>
      <form>
        <label>
          Hazard Name:
          <input
            type="text"
            value={metadata.name || ""}
            onChange={(e) => onChange("name", e.target.value)}
          />
        </label>

        <label>
          Contributor Name:
          <input
            type="text"
            value={metadata.contributor || ""}
            onChange={(e) => onChange("contributor", e.target.value)}
          />
        </label>

        <label>
          Date & Time:
          <input
            type="datetime-local"
            value={metadata.date ? metadata.date.slice(0, 16) : ""}
            onChange={(e) => onChange("date", e.target.value)}
          />
        </label>

        <label>
          Hazard Type:
          <select
            value={metadata.hazardType || ""}
            onChange={(e) => onChange("hazardType", e.target.value)}
          >
            <option value="">Select</option>
            {hazardOptions.map((type) => (
              <option key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </option>
            ))}
          </select>
        </label>

        {isCustomHazard && (
          <>
            <label>
              Custom Hazard Type:
              <input
                type="text"
                placeholder="e.g., landslide"
                value={metadata.customHazardName || ""}
                onChange={(e) => onChange("customHazardName", e.target.value)}
              />
            </label>

            <label>
              Abbreviation:
              <input
                type="text"
                maxLength={5} // optional limit
                placeholder="e.g., LS"
                value={metadata.abbreviation || ""}
                onChange={(e) => onChange("abbreviation", e.target.value)}
              />
            </label>
          </>
        )}

        <label>
          Vulnerabilities:
          <input
            type="text"
            value={metadata.vulnerability || ""}
            onChange={(e) => onChange("vulnerability", e.target.value)}
          />
        </label>


        <label>
          Evidence:
          <input
            type="text"
            value={metadata.evidence || ""}
            onChange={(e) => onChange("evidence", e.target.value)}
          />
        </label>

        <label>
          Severity:
          <select
            value={metadata.severity || ""}
            onChange={(e) => onChange("severity", e.target.value)}
          >
            <option value="">Select Severity</option>
            <option value="1">1 - None (Light Gray)</option>
            <option value="2">2 - Moderate (Dark Gray)</option>
            <option value="3">3 - Marginal (Yellow)</option>
            <option value="4">4 - Severe (Orange)</option>
            <option value="5">5 - Major (Red)</option>
          </select>
        </label>

        <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
          <button type="button" onClick={onSave}>
            💾 Save & Exit
          </button>
          <button type="button" onClick={onCancel}>
            ❌ Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
