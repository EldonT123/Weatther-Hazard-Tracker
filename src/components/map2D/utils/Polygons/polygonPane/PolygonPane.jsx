import React, { useState, useEffect } from "react";
import "./PolygonPane.css";

export default function PolygonPane({ onClose, onDraw }) {
  const [form, setForm] = useState({
    hazardname: "",
    contributor: "",
    date: new Date().toISOString().slice(0, 16),
    hazardType: "",
    customHazardName: "",
    abbreviation: "",
    vulnerability: "",
    evidence: "",
    severity: "",
  });
  const [hazardOptions, setHazardOptions] = useState([]);
  const [error, setError] = useState("");
  const isCustomHazard = form.hazardType === "custom";
  
  

  useEffect(() => {    
    // Fetch hazard types
    fetch(`${process.env.REACT_APP_API_URL}/api/hazardTypes`)
      .then((res) => res.json())
      .then((data) => {
        const withCustom = [...data];
        if (!withCustom.includes("custom")) withCustom.push("custom");
        setHazardOptions(withCustom);
      })
      .catch((err) => console.error("❌ Failed to fetch hazard types", err));
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleDrawClick = (e) => {
    e.preventDefault();

    const hazardType =
      form.hazardType === "custom"
        ? form.customHazardName.trim().toLowerCase()
        : form.hazardType;

    const vulnerability = form.vulnerability.includes("custom") && form.customVulnerability
      ? [
          ...form.vulnerability.filter((v) => v !== "custom"),
          form.customVulnerability.trim().toLowerCase().replace(/\s+/g, "_")
        ]
      : form.vulnerability;

    if (!hazardType || !form.contributor) {
      setError("Please provide both a hazard type and contributor name.");
      return;
    }

     // Add abbreviation validation when custom hazard is selected
    if (isCustomHazard && !form.abbreviation.trim()) {
      setError("Please provide an abbreviation for the custom hazard type.");
      return;
    }

    setError("");
    onDraw({
      ...form,
      hazardType,
      vulnerability,
    });
  };

  return (
    <>
      <div className="modal-backdrop" onClick={onClose}></div>
      <div className="side-drawer">
        <h2>Create Hazard Polygon</h2>
        <form>
          <label>
            Hazard Name:
            <input
              type="text"
              name="hazardname"
              value={form.hazardname}
              onChange={handleChange}
            />
          </label>

          <label>
            Contributor Name:
            <input
              type="text"
              name="contributor"
              value={form.contributor}
              onChange={handleChange}
            />
          </label>

          <label>
            Date & Time:
            <input
              type="datetime-local"
              name="date"
              value={form.date}
              onChange={handleChange}
            />
          </label>

          <label>
            Hazard Type:
            <select
              name="hazardType"
              value={form.hazardType}
              onChange={handleChange}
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
                Custom Hazard Name:
                <input
                  type="text"
                  name="customHazardName"
                  placeholder="e.g., landslide"
                  value={form.customHazardName}
                  onChange={handleChange}
                />
              </label>

              <label>
                Abbreviation:
                <input
                  type="text"
                  name="abbreviation"
                  maxLength={5} // optional limit
                  placeholder="e.g., LS"
                  value={form.abbreviation}
                  onChange={handleChange}
                />
              </label>
            </>
          )}

          <label>
            Vulnerabilities:
            <input
              type="text"
              name="vulnerability"
              value={form.vulnerability}
              onChange={handleChange}
            />
          </label>

          <label>
            Evidence:
            <input
              type="text"
              name="evidence"
              value={form.evidence}
              onChange={handleChange}
            />
          </label>

          <label>
            Severity:
            <select
              name="severity"
              value={form.severity || ""}
              onChange={handleChange}
            >
              <option value="">Select Severity</option>
              <option value="1">1 - None (Light Gray)</option>
              <option value="2">2 - Moderate (Dark Gray)</option>
              <option value="3">3 - Marginal (Yellow)</option>
              <option value="4">4 - Severe (Orange)</option>
              <option value="5">5 - Major (Red)</option>
            </select>
          </label>

          {error && <div className="error-msg">{error}</div>}

          <div className="polygon-actions">
            <button type="button" onClick={handleDrawClick}>
              Start Drawing
            </button>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
