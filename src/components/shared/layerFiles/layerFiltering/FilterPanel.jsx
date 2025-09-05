import React, { useEffect, useState } from "react";
// import "./FilterPanel.css";
export default function FilterPanel({ filter, setFilter, onSearch}) {
  
  const [hazardOptions, setHazardOptions] = useState([])
  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_URL}/api/hazardTypes`)
      .then((res) => {
        if (!res.ok) throw new Error("Network error");
        return res.json();
      })
      .then((data) => {
        console.log("✅ Loaded hazard types:", data);
        setHazardOptions(data); // No need to include "custom"
      })
      .catch((err) => console.error("❌ Failed to fetch hazard types:", err));
  }, []);

  return (
    <div className="filter-panel" style={{ padding: 8 }}>
      <label style={{ display: "block", marginBottom: 8 }}>
        Hazard Type:{" "}
        <select
          value={filter.hazardType || ""}
          onChange={(e) => {
            console.log("🔽 Dropdown changed to:", e.target.value);
            setFilter((f) => ({ ...f, hazardType: e.target.value }));
          }}
          style={{ minWidth: 150 }}
        >
          <option value="">All Hazards</option>
          {Array.isArray(hazardOptions) &&
          hazardOptions.map((hazard) => (
            <option key={hazard} value={hazard}>
              {hazard.charAt(0).toUpperCase() + hazard.slice(1)}
            </option>
        ))}
        </select>
      </label>

      <label style={{ display: "block", marginBottom: 8 }}>
        Vulnerability Keyword:{" "}
        <input
          type="text"
          placeholder=""
          value={filter.vulnerability || ""}
          onChange={(e) => setFilter((f) => ({ ...f, vulnerability: e.target.value }))}
          style={{ width: "100%" }}
        />
      </label>


      <label style={{ display: "block", marginBottom: 8 }}>
        Contributor:{" "}
        <input
          type="text"
          placeholder=""
          value={filter.contributor || ""}
          onChange={(e) => setFilter((f) => ({ ...f, contributor: e.target.value }))}
          style={{ width: "100%" }}
        />
      </label>

      <label style={{ display: "block", marginBottom: 8 }}>
        Date From:{" "}
        <input
          type="date"
          value={filter.dateFrom || ""}
          onChange={(e) => setFilter((f) => ({ ...f, dateFrom: e.target.value }))}
          style={{ width: "100%" }}
        />
      </label>

      <label style={{ display: "block", marginBottom: 8 }}>
        Date To:{" "}
        <input
          type="date"
          value={filter.dateTo || ""}
          onChange={(e) => setFilter((f) => ({ ...f, dateTo: e.target.value }))}
          style={{ width: "100%" }}
        />
      </label>

      <button 
        onClick={onSearch} 
        style={{ marginTop: 12, padding: "6px 12px", background: "#2196F3", color: "white", border: "none", borderRadius: 4, cursor: "pointer" }}
      >
        🔍 Search
      </button>

    </div>
  );
}
// Note: This component assumes `filter` is an object with properties like hazardType, contributor, dateFrom, and dateTo.
// It also assumes `setFilter` is a function that updates the filter state in the parent component.