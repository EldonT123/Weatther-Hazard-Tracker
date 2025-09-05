import React, { useState } from "react";

export default function SearchComponent({ onResults }) {
  const [hazardType, setHazardType] = useState("");
  const [contributor, setContributor] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const handleSearch = async () => {
    const filter = {
      hazardType,
      contributor,
      dateFrom,
      dateTo
    };

    try {
      const res = await fetch("http://localhost:5000/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(filter)
      });

      const data = await res.json();
      console.log("Search results:", data);
      onResults(data); // Pass to parent (e.g. to render on map)
    } catch (err) {
      console.error("Search error:", err);
    }
  };

  return (
    <div>
      <h3>Search Hazards</h3>
      <label>
        Hazard Type:
        <input value={hazardType} onChange={e => setHazardType(e.target.value)} />
      </label>
      <br />
      <label>
        Contributor:
        <input value={contributor} onChange={e => setContributor(e.target.value)} />
      </label>
      <br />
      <label>
        From:
        <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
      </label>
      <br />
      <label>
        To:
        <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
      </label>
      <br />
      <button onClick={handleSearch}>Search</button>
    </div>
  );
}
