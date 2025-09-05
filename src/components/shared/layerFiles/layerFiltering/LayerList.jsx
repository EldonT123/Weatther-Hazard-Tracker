import React, { useState } from "react";

export default function LayerList({ layers, filter }) {
  const formatDateRange = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US"); // MM/DD/YYYY
  };

  const [openGroups, setOpenGroups] = useState({});
  const toggleGroup = (key) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  

  // Filtering logic
  const filtered = layers.filter((l) => {
    const matchesType = !filter.hazardType || l.hazardType === filter.hazardType;
    const matchesContributor = !filter.contributor || l.contributor.toLowerCase().includes(filter.contributor.toLowerCase());
    const matchesDate =
      (!filter.dateFrom || new Date(l.date) >= new Date(filter.dateFrom)) &&
      (!filter.dateTo || new Date(l.date) <= new Date(filter.dateTo));
    const matchesVulnerability =
      !filter.vulnerability || (l.vulnerability?.toLowerCase().includes(filter.vulnerability.toLowerCase()));

    return matchesType && matchesContributor && matchesDate && matchesVulnerability;
  });

  // Separate permanent and non-permanent layers
  const permanentLayers = filtered.filter(l => l.permanent);
  const nonPermanentLayers = filtered.filter(l => !l.permanent);

  // Group by hazard type then by date
  const groupByHazardAndDate = (polygons) => {
    const grouped = {};

    polygons.forEach((poly) => {
      const hazard = poly.hazardType || poly.properties?.hazardType;
      const date = poly.date || poly.properties?.date;
      const dateKey = formatDateRange(date); // Format as "MM/DD/YYYY - MM/DD/YYYY"

      if (!grouped[hazard]) grouped[hazard] = {};
      if (!grouped[hazard][dateKey]) grouped[hazard][dateKey] = [];

      grouped[hazard][dateKey].push(poly);
    });

    return grouped;
  };

  const grouped = groupByHazardAndDate(layers); // ✅ Declare before using

  return (
    <div className="layers-pane">
      <h3>Layers</h3>

      {/* Show permanent layers (like pub/hwy forecast) */}
      {permanentLayers.length > 0 && (
        <div>
          <h4>Permanent Layers</h4>
          <ul>
            {permanentLayers.map((layer, i) => (
              <li key={i}>{layer.name || `Layer ${i + 1}`}</li>
            ))}
          </ul>
        </div>
      )}

      {Object.entries(grouped).map(([hazardType, dateGroups]) => (
        <div key={hazardType}>
          <details>
            <summary><strong>{hazardType}</strong></summary>
            {Object.entries(dateGroups).map(([date, polys]) => (
              <details key={date} style={{ marginLeft: 16 }}>
                <summary>{date}</summary>
                <ul>
                  {polys.map((poly, i) => (
                    <li key={i}>
                      {poly.name || `Polygon ${i + 1}`} ({poly.contributor || "Unknown"})
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </details>
        </div>
      ))}
    </div>
  );
}

// Note: This component assumes `layers` is an array of objects with properties like hazardType, contributor, and date.