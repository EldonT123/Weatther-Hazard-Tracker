import React, { useState, useEffect, useMemo } from "react";
import FilterPanel from "../layerFiltering/FilterPanel";
import "./LayersPane.css";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export default function LayersPane({
  layers,
  onToggleVisibility,
  onSearch,
  showUploadedLayer,
  setShowUploadedLayer,
  filter,
  setFilter,
  orderedHazards,
  setOrderedHazards,
}) {
  const permanentLayers = layers.filter((layer) => layer.permanent);
  const searchableLayers = layers.filter((layer) => !layer.permanent);
  const [hasSearched, setHasSearched] = useState(false);
  // Group filtered layers by hazardType > year > month > day
  
  const [openGroups, setOpenGroups] = useState({});
  

  const toggleGroup = (key) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sensors = useSensors(useSensor(PointerSensor));

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = orderedHazards.indexOf(active.id);
    const newIndex = orderedHazards.indexOf(over.id);

    if (oldIndex === -1 || newIndex === -1) return;
    console.log("Dragging", active.id, "to", over.id);
    const newOrder = arrayMove(orderedHazards, oldIndex, newIndex);

     console.log("🎯 Drag complete");
    console.log("🔀 Old order:", orderedHazards);
    console.log("✅ New order:", newOrder);

    setOrderedHazards(newOrder); // state you need to maintain
  };

  function getOrdinalSuffix(day) {
    const j = day % 10,
          k = day % 100;

    if (j === 1 && k !== 11) return `${day}st`;
    if (j === 2 && k !== 12) return `${day}nd`;
    if (j === 3 && k !== 13) return `${day}rd`;
    return `${day}th`;
  }

  const SortableHazardGroup = ({ id, hazardType, years, renderHazardHeader, renderHazardBody }) => {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      marginBottom: 12,
      display: "flex",
      flexDirection: "column",
    };

    return (
      <div ref={setNodeRef} style={style}>
        <div style={{ display: "flex", alignItems: "center", padding: "4px 0" }}>
          {/* ☰ Drag Icon */}
          <span
            {...attributes}
            {...listeners}
            style={{
              cursor: "grab",
              marginRight: 8,
              fontSize: "1.2em",
              userSelect: "none",
            }}
            title="Drag to reorder"
          >
            ☰
          </span>

          {/* 📁 Hazard Header (handled outside!) */}
          <div style={{ flex: 1 }}>
            {renderHazardHeader(hazardType, years)}
          </div>
        </div>

        {/* 🔽 Nested Layers */}
        <div style={{ paddingLeft: 24 }}>
          {renderHazardBody(hazardType, years)}
        </div>
      </div>
    );
  };

  // Filter the layers based on input fields
  const filteredLayers = searchableLayers.filter((layer) => {
    const { hazardType = "", contributor = "", date = "" } = layer;

    const matchesHazardType = !filter.hazardType || filter.hazardType === hazardType;
    const matchesContributor =
      !filter.contributor || contributor.toLowerCase().includes(filter.contributor.toLowerCase());
    const matchesDate =
      (!filter.dateFrom || new Date(date) >= new Date(filter.dateFrom)) &&
      (!filter.dateTo || new Date(date) <= new Date(filter.dateTo));

    return matchesHazardType && matchesContributor && matchesDate;
  });

  
  

  const grouped = useMemo(() => {
    const result = {};
    filteredLayers.forEach((layer) => {
      const hazardType = layer.hazardType || "Uncategorized";
      const dateStr = layer.date || "Unknown Date";
      const dateObj = new Date(dateStr);
      const year = isNaN(dateObj) ? "Unknown Year" : String(dateObj.getFullYear());
      const month = isNaN(dateObj) ? "Unknown Month" : dateObj.toLocaleString("default", { month: "long" });
      const day = isNaN(dateObj) ? "Unknown Day" : String(dateObj.getDate()).padStart(2, "0");

      if (!result[hazardType]) result[hazardType] = {};
      if (!result[hazardType][year]) result[hazardType][year] = {};
      if (!result[hazardType][year][month]) result[hazardType][year][month] = {};
      if (!result[hazardType][year][month][day]) result[hazardType][year][month][day] = [];

      result[hazardType][year][month][day].push(layer);
    });
    return result;
  }, [filteredLayers]);


  useEffect(() => {
    const newOrder = Object.keys(grouped);

    // Initialize only if it's the first time or missing hazards
    setOrderedHazards((prev) => {
      if (prev.length === 0 || newOrder.some((key) => !prev.includes(key))) {
        return newOrder;
      }
      return prev;
    });
  }, [grouped]);

  
  console.log("📂 openGroups:", openGroups);
  return (
    <div className="layers-pane" style={{ padding: 16 }}>
      <h3>Layers</h3>

      {/* Filter panel */}
      <FilterPanel filter={filter} setFilter={setFilter} onSearch={() => {onSearch(filter); setHasSearched(true); }} />

      {/* Permanent Layers */}
      {permanentLayers.length > 0 && (
        <div>
          <h4>Permanent Layers</h4>
          <ul>
            {permanentLayers.map((layer) => (
              <li key={layer.id} className="layer-item" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {/* 🔷 Colored Box (moved left, styled better) */}
                <span
                  className="layer-color"
                  style={{
                    backgroundColor: layer.color,
                    width: 12,
                    height: 12,
                    borderRadius: 3,
                    border: "1px solid #fff", // optional: make border white for contrast
                    boxShadow: "0 0 0 1px #888", // subtle outer border
                    display: "inline-block",
                  }}
                />

                {/* 📝 Layer Name */}
                <span className="layer-name" style={{ flex: 1 }}>{layer.name}</span>

                {/* 👁️ Visibility Toggle */}
                <button
                  className="layer-toggle"
                  onClick={() => onToggleVisibility(layer.id)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                  }}
                  title={layer.visible ? "Hide layer" : "Show layer"}
                >
                  {layer.visible ? "👁️" : "🚫"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Grouped Searchable Layers */}
      {hasSearched && Object.entries(grouped).length === 0 && (
        <div>No layers match the filter criteria.</div>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={orderedHazards} strategy={verticalListSortingStrategy}>
          {orderedHazards
            .filter((hazardType) => grouped[hazardType]) // ✅ Only render hazard types that exist in filteredLayers
            .map((hazardType) => (
              <SortableHazardGroup
                key={hazardType}
                id={hazardType}
                hazardType={hazardType}
                years={grouped[hazardType]}
                renderHazardHeader={(hazardType, years) => (
                  <div
                    onClick={() => {
                      console.log("✅ Toggling group:", hazardType);
                      toggleGroup(hazardType);
                    }}
                    style={{ fontWeight: "bold", userSelect: "none", cursor: "pointer" }}
                  >
                    {openGroups[hazardType] ? "▼" : "▶"} {hazardType.toUpperCase()}
                  </div>
                )}
                renderHazardBody={(hazardType, years) =>
                  openGroups[hazardType] && (
                    Object.entries(years).map(([year, months]) => (
                      <div key={year} style={{ marginLeft: 16 }}>
                        <div
                          onClick={() => toggleGroup(`${hazardType}-${year}`)}
                          style={{ cursor: "pointer", fontWeight: 600 }}
                        >
                          {openGroups[`${hazardType}-${year}`] ? "▼" : "▶"} {year}
                        </div>

                        {openGroups[`${hazardType}-${year}`] &&
                          Object.entries(months).map(([month, days]) => (
                            <div key={month} style={{ marginLeft: 16 }}>
                              <div
                                onClick={() => toggleGroup(`${hazardType}-${year}-${month}`)}
                                style={{ cursor: "pointer", fontWeight: 500 }}
                              >
                                {openGroups[`${hazardType}-${year}-${month}`] ? "▼" : "▶"} {month}
                              </div>

                              {openGroups[`${hazardType}-${year}-${month}`] &&
                                Object.entries(days).map(([day, layers]) => (
                                  <div key={day} style={{ marginLeft: 16 }}>
                                    <div
                                      onClick={() =>
                                        toggleGroup(`${hazardType}-${year}-${month}-${day}`)
                                      }
                                      style={{ cursor: "pointer", fontWeight: 400 }}
                                    >
                                      {openGroups[`${hazardType}-${year}-${month}-${day}`]
                                        ? "▼"
                                        : "▶"}{" "}
                                      {getOrdinalSuffix(day)}
                                    </div>

                                    {openGroups[`${hazardType}-${year}-${month}-${day}`] && (
                                      <ul style={{ marginLeft: 0, listStyleType: "circle" }}>
                                        {layers.map((layer) => (
                                          <li key={layer.id} className="layer-item">
                                            <span
                                              className="layer-color"
                                              style={{
                                                backgroundColor: layer.color,
                                                display: "inline-block",
                                                width: 12,
                                                height: 12,
                                                marginRight: 6,
                                                borderRadius: 3,
                                                border: "1px solid #888",
                                              }}
                                            />
                                            <span className="layer-name">{layer.name}</span>
                                            <button
                                              className="layer-toggle"
                                              onClick={() => onToggleVisibility(layer.id)}
                                              style={{
                                                marginLeft: 8,
                                                background: "none",
                                                border: "none",
                                                cursor: "pointer",
                                              }}
                                              title={layer.visible ? "Hide layer" : "Show layer"}
                                            >
                                              {layer.visible ? "👁️" : "🚫"}
                                            </button>
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                ))}
                            </div>
                          ))}
                      </div>
                    ))
                  )
                }
              />
            ))}
        </SortableContext>
      </DndContext>

    </div>
  );
}
