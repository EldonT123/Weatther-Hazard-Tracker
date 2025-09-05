import { useState, useEffect, useRef, useMemo} from "react";
import Map2D from "./components/map2D/Map2D";
import Map3D from "./components/map3D/Map3D";
import FileUploadModal from "./components/shared/uploadFiles/FileUploadModal";
import { renderGeoJsonLeaflet } from "./components/map2D/renderOverlay";
import { renderGeoJsonCesium } from "./components/map3D/renderOverlay";
import LayersPane from "./components/shared/layerFiles/layerPane/LayersPane";
import { initialHazardData } from "./components/map2D/utils/Polygons/polygonDataHandling/hazardStore";
import { v4 as uuidv4 } from "uuid"; // For unique IDs
import ConversionTools from "./common/utils/ConversionTools/ConversionTools"; 
import PolygonPane from "./components/map2D/utils/Polygons/polygonPane/PolygonPane";
import SearchComponent from "components/map2D/utils/searchComponent";
import PolygonEditPopup from "components/map2D/utils/Polygons/polygonEditing/PolygonEditPopup";
import L from "leaflet";
import "leaflet-draw";
import FilterPanel from "components/shared/layerFiles/layerFiltering/FilterPanel";
import AbbreviationLegend from "./components/map2D/utils/Polygons/legends/AbbreviationLegend";
import SeverityLegend from "./components/map2D/utils/Polygons/legends/SeverityLegend";
import { fetchAbbreviationForHazard } from "./common/utils/fetchAbbreviation"; // Adjust path as needed
import { convertHazardDataToLayers } from "./common/utils/convertHazardDataToLayers";

window.L = L;


function App() {
  const [mode, setMode] = useState("2D");
  const [showUpload, setShowUpload] = useState(false);
  const [loadedFiles, setLoadedFiles] = useState([]); // Keep track of loaded file IDs
  const [mapReady, setMapReady] = useState(false);
  const [layers, setLayers] = useState([]);
  const [showPolygonPane, setShowPolygonPane] = useState(false);
  const [showConversionTools, setShowConversionTools] = useState(false);
  const [pendingPolygonMetadata, setPendingPolygonMetadata] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [selectedPolygon, setSelectedPolygon] = useState(null);
  const [editPaneVisible, setEditPaneVisible] = useState(false);
  const [hazardData, setHazardData] = useState(initialHazardData);
  const [searchResults, setSearchResults] = useState([]);
  const [editMetadata, setEditMetadata] = useState(null);
  const [layerOrder, setLayerOrder] = useState([]); // stores ordered list of layer IDs
  const [orderedHazards, setOrderedHazards] = useState([]);

  

  
  
  const pendingMetaRef = useRef(null); // 🟢 Holds metadata while user is drawing
  const [uploadedLayer, setUploadedLayer] = useState(null);
  const [showUploadedLayer, setShowUploadedLayer] = useState(false);
  const seenPolygonIds = useRef(new Set());
  const polygonLayersRef = useRef({});
  const selectedPolygonRef = useRef(null);
  const originalDateRef = useRef(null);
  const originalHazardTypeRef = useRef(null);
  const originalFileNameRef = useRef(null);
  const originalIdRef = useRef(null); // ✅ new ref for original ID
  const originalSet = useRef(false); // ✅ new flag
  const severityColorMap = {
      1: "#d3d3d3", // Light Gray
      2: "#808080", // Dark Gray
      3: "#ffff00", // Yellow
      4: "#ffa500", // Orange
      5: "#ff0000", // Red
    };

   // 🚩 Used for coloring new layers
  const getNextColor = () => {
    const palette = ["#e6194b", "#3cb44b", "#ffe119", "#4363d8", "#f58231", "#911eb4"];
    return palette[layers.length % palette.length];
  };

  

  // 🔵 Start drawing with metadata from PolygonPane
  const handleStartDrawing = (formData) => {
    console.log("Begin drawing polygon with metadata:", formData);
    pendingMetaRef.current = formData; // Save metadata
    setShowPolygonPane(false); // Close drawer

    const draw = new window.L.Draw.Polygon(window.leafletMap, {
      showArea: true,
      allowIntersection: false,
      repeatMode: false,
      shapeOptions: {
        color: severityColorMap[formData.severity] || "#d3d3d3", // Default to light gray if severity not set
      },
    });
    draw.enable();
  };

  

    // 🟩 Called when the user finishes drawing a polygon
  const handlePolygonCreated = async (geojson) => {
    const md = pendingMetaRef.current;
    if (!md) {
      console.warn("⚠️ No pending metadata — polygon discarded.");
      return;
    }

    

    console.log("Pending metadata:", md);
    const actualHazardType = md.hazardType === "custom"
    ? md.customHazardName?.trim().toLowerCase().replace(/\s+/g, "_")
    : md.hazardType;

     // 🆕 Fetch abbreviation only if it's not user-supplied
    let abbreviation = md.abbreviation?.trim();
    if (!abbreviation && actualHazardType !== "custom") {
      abbreviation = await fetchAbbreviationForHazard(actualHazardType);
    }

    const enriched = {
      type: "Feature",
      geometry: geojson.geometry,
      properties: {
        id: uuidv4(),
        name: md.hazardname || md.customHazardName || "Unnamed Polygon",
        contributor: md.contributor || "Unknown",
        date: md.date || new Date().toISOString(),
        hazardType: actualHazardType || "unknown",
        vulnerability: md.vulnerability || "",
        abbreviation: abbreviation || "",
        evidence: md.evidence || "",
        severity: md.severity || "1",
        color: severityColorMap[md.severity] || "#d3d3d3",
        isChanged: true,
      }
    };

    

    console.log("🟢 Polygon created with metadata:", enriched);

    // 🧠 Update hazardData
    const type = enriched.properties.hazardType;
    setHazardData((prev) => {
      const existingPolygons = prev[type] || [];

      const updatedPolygons = existingPolygons.some(
        (poly) => poly.properties.id === enriched.properties.id
      )
        ? existingPolygons.map((poly) =>
            poly.properties.id === enriched.properties.id ? enriched : poly
          )
        : [...existingPolygons, enriched];

      return {
        ...prev,
        [type]: updatedPolygons,
      };
    });

    // 📌 Add to visible layers (wrap in FeatureCollection)
    const featureCollection = {
      type: "FeatureCollection",
      features: [enriched],
    };

    handleParsedData(featureCollection, {
      name: enriched.properties.hazardname || `Polygon ${Date.now()}`,
      hazardType: enriched.properties.hazardType,
      contributor: enriched.properties.contributor,
      date: enriched.properties.date,
      color: enriched.properties.color, // <-- critical!
      type: "custom",
      visible: true,
      _meta: enriched._meta
    });
  }

  const handleEditMetadataChange = (key, value) => {
    setEditMetadata(prev => ({
      ...prev,
      [key]: value,
    }));
  };

  const handlePolygonClick = (feature, leafletLayer) => {
    if (!editMode) return;

    // Use ref to get the current selected polygon
    const prevPolygon = selectedPolygonRef.current;

    // Disable editing on the previously selected polygon
    if (prevPolygon && prevPolygon.properties.id !== feature.properties.id) {
      const oldLayer = polygonLayersRef.current[prevPolygon.properties.id];
      if (oldLayer) {
        oldLayer.editing.disable();
        console.log("✅ Disabled editing for previous polygon:", prevPolygon.properties.id);
      }
    }

    // Enable editing on the newly clicked polygon
    if (leafletLayer && !leafletLayer.editing.enabled()) {
      leafletLayer.editing.enable();
    }

    // Update both ref and state
    selectedPolygonRef.current = feature;
    setSelectedPolygon({
      ...feature,
      originalDate: feature.properties.date,
      originalHazardType: feature.properties.hazardType,
      
      
    });
    console.log("Original File Name:", feature.properties.fileName);
    setEditMetadata({ ...feature.properties });
    setEditPaneVisible(true);
  };

  useEffect(() => {
    if (selectedPolygon && !originalSet.current) {
      originalDateRef.current = selectedPolygon.properties?.date || null;
      originalHazardTypeRef.current = selectedPolygon.properties?.hazardType || null;
      originalFileNameRef.current = selectedPolygon._meta?.diskFilename || "unknown_filename";
      originalIdRef.current = selectedPolygon.properties?.id || null;
      originalSet.current = true;
      console.log("✅ Stored original date/type/id:", originalDateRef.current, originalHazardTypeRef.current, originalIdRef);
    }
  }, [selectedPolygon]);

  const onSaveEdit = async () => {
    if (!selectedPolygon) return;

    const layer = polygonLayersRef.current[selectedPolygon.properties.id];
    if (!layer) return;

    // ✅ Grab latest geometry from editable layer
    const updatedGeoJson = layer.toGeoJSON();



    const rawHazardName = selectedPolygon.properties.name || "unknown_hazard";
    // Clean it up for filename safety
    const safeHazardName = rawHazardName.trim().toLowerCase().replace(/[^a-z0-9\-_\s]/g, '').replace(/\s+/g, "_");
    
    // Compose filename
    const shortId = selectedPolygon.properties.id.slice(0, 4);
    console.log("📝 Short ID for filename:", selectedPolygon.properties.id);
    console.log("📝 Short ID for filename:", shortId);
    //console.log("📝 ID:", id);
    const fileName = `${safeHazardName}-${shortId}.json`;
    console.log("📝 Composed file name:", fileName);
    




    // ✅ Store original date before edits (for relocation detection)
    const originalDate = originalDateRef.current;
    const originalHazardType = originalHazardTypeRef.current;
    const originalFileName = selectedPolygon.properties.id
    console.log("Original date:", originalDate, "Original hazard type:", originalHazardType, "Original File Name:", originalFileName);
    
    // ✅ Fix: resolve custom hazard name
    console.log("🧪 editMetadata before save:", editMetadata);
    const rawHazardType = selectedPolygon.properties.hazardType;

    const finalHazardType =
      rawHazardType === "custom"
        ? selectedPolygon.properties.customHazardname?.trim().toLowerCase().replace(/\s+/g, "_")
        : rawHazardType;

    // ✅ Construct updated polygon object with new geometry and new hazardType
    const newId = uuidv4(); // ✅ Generate a new unique ID
    const updatedPolygon = {
      ...selectedPolygon,
      geometry: updatedGeoJson.geometry,
      properties: {
        ...selectedPolygon.properties,
        id: newId, // ✅ Replace with new ID
        hazardType: finalHazardType, // ✅ This is critical to overwrite the new type!
        isChanged: true,

      },
    };

    const severity = updatedPolygon.properties.severity;
    updatedPolygon.properties.color = severityColorMap[severity] || "#cccccc"; 
    

    layer.editing.disable(); // ⛔ Disable editing after save

    // ✅ Update polygon in frontend state
    setHazardData((prev) => {
      const oldType = originalHazardType;
      const newType = finalHazardType;

      const updated = { ...prev };

      // Remove from old hazardType
      if (oldType !== newType) {
        updated[oldType] = (updated[oldType] || []).filter(
          (poly) => poly.properties.id !== updatedPolygon.properties.id
        );
      }

      // Add to new hazardType
      updated[newType] = (updated[newType] || []);
      const existsInNewType = updated[newType].some(
        (poly) => poly.properties.id === updatedPolygon.properties.id
      );

      if (existsInNewType) {
        updated[newType] = updated[newType].map((poly) =>
          poly.properties.id === updatedPolygon.properties.id ? updatedPolygon : poly
        );
      } else {
        updated[newType].push(updatedPolygon);
      }

      return updated;
    });

    // 🆕 Save updated polygon to disk via backend API
    try {
      

      //const hazardFromPolygon = updatedPolygon.properties?.hazardType;

      console.log("📤 Saving polygon with original filename:", selectedPolygon.properties.id);
      console.log("Sending savePolygon request with:", {
        originalDate,
        originalHazardType,
        originalFileName: selectedPolygon.properties.id,
      });
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/savePolygon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hazardType: finalHazardType,
          polygonData: updatedPolygon,
          originalDate,
          originalHazardType,
          //originalFileName: selectedPolygon?.properties?.id, // ✅ ADD THIS
          
        }),
      });
      


      if (!res.ok) {
        const errMsg = await res.text();
        console.error("❌ Save failed:", errMsg);
        alert("Failed to save polygon to disk.");
      } else {
        console.log("✅ Polygon successfully saved to disk.");
        updatedPolygon.properties.isChanged = false; // ✅ Clear dirty flag
        handlePolygonDelete(selectedPolygon, true) // ✅ Delete old polygon file
      }
    } catch (err) {
      console.error("❌ Error saving polygon to disk:", err);
      alert("Error saving polygon. Please check your connection or try again.");
    }

    // ✅ Update selected polygon and close edit UI
    //setSelectedPolygon(updatedPolygon);
    console.log("Selected polygon:", selectedPolygon);
    setEditPaneVisible(false);
    setEditMode(false); // 👈 Exit edit mode too
    alert("✅ Polygon edited and saved successfully.");
    setSelectedPolygon(null); // or whatever resets the editor
    originalSet.current = false; // ✅ allow future edits to re-set the original refs

    
  };



  const cancelEdit = () => {
    if (selectedPolygon) {
      const id = selectedPolygon.properties.id;
      const layer = polygonLayersRef.current[id];
      if (layer?.editing?.enabled()) {
        layer.editing.disable(); // ❌ Hide vertices/points
      }
    }

    selectedPolygonRef.current = null; // Clear ref
    setSelectedPolygon(null); // or whatever resets the editor
    originalSet.current = false; // ✅ allow future edits to re-set the original refs
    setEditPaneVisible(false);
  };

  
    
    // Called when a new file is parsed/uploaded
  const handleParsedData = (parsed, meta = {}) => {
    try {
      // 🟢 Try to inherit color from first feature if available
      const firstFeatureColor = parsed?.features?.[0]?.properties?.color;
      const color = meta.color || firstFeatureColor || getNextColor();

      if (parsed.type === "FeatureCollection") {
        parsed.features = parsed.features.map((feature) => {
          const severity = feature.properties?.severity;
          const severityColor = severityColorMap[severity] || color; // fallback to random if undefined
          return {
            ...feature,
            properties: {
              ...feature.properties,
              color: severityColor,
            },
          };
        });
      }


    console.log("ℹ️ Duplicate check disabled. Proceeding to render layer.");
    //   // 🛡️ Prevent duplicates by checking if polygon ID already exists in layers
    //    // ✅ Filter out duplicates using session-wide ID tracking
    // const incomingFeatures = parsed.features || [];
    // const newFeatures = incomingFeatures.filter((f) => {
    //   const id = f.properties?.id;
    //   if (!id || seenPolygonIds.current.has(id)) {
    //     return false;
    //   }
    //   seenPolygonIds.current.add(id);
    //   return true;
    // });

    // if (newFeatures.length === 0) {
    //   console.warn("⚠️ All polygons in this layer are duplicates — skipping render.");
    //   return;
    // }

    const filteredParsed = {
      type: "FeatureCollection",
      features: parsed.features,
    };

      const newLayer = {
        id: uuidv4(),
        name: meta.name || `Layer ${layers.length + 1}`,
        color,
        visible: meta.visible !== undefined ? meta.visible : true,
        type: meta.type || "custom",
        data: filteredParsed,
        permanent: meta.permanent || false,
        hazardType: meta.hazardType || "",
        contributor: meta.contributor || "",
        date: meta.date || "",
      };

      setLayers((prev) => [...prev, newLayer]);

      if (
        (meta.visible === undefined || meta.visible === true) &&
        filteredParsed?.type === "FeatureCollection"
      ) {
        if (mode === "2D" && window.leafletMap) {
          renderGeoJsonLeaflet(window.leafletMap, filteredParsed, editMode ? handlePolygonClick : null);
        } else if (mode === "3D" && window.cesiumViewer) {
          renderGeoJsonCesium(window.cesiumViewer, filteredParsed, editMode ? handlePolygonClick : null);
        }
      }
    } catch (err) {
      console.error("🚨 Error in handleParsedData():", err);
    }
  };



  const handleUploadParsed = (geojson) => {
    setUploadedLayer(geojson);
    //setShowUploadedLayer(true); // Show it immediately after upload
  };

    // Toggle visibility
  const toggleLayerVisibility = (id) => {
    setLayers((prevLayers) =>
      prevLayers.map((layer) =>
        layer.id === id ? { ...layer, visible: !layer.visible } : layer
      )
    );
  };

  const toggleWeatherRegions = () => {
    console.log("Toggling weather regions layer visibility");
    setLayers(prev =>
      prev.map(layer => {
        if (layer.type === "weather-region") {
          return { ...layer, visible: !layer.visible };
        }
        return layer;
      })
    );
  };

  /*
  function handleOldParsedData(geojson) {
    if (mode === "3D" && window.cesiumViewer) {
      renderGeoJsonCesium(window.cesiumViewer, geojson);
    } else if (mode === "2D" && window.leafletMap) {
      renderGeoJsonLeaflet(window.leafletMap, geojson);
    } else {
      console.warn("Map not ready, skipping render.");
    }
  }
  */

  useEffect(() => {
    setLayers(convertHazardDataToLayers(hazardData));
  }, [hazardData]);


  // 🔄 Step 3: Load existing uploaded files on app load
useEffect(() => {
  if (!mapReady) return;

  // Function to load multiple GeoJSON JS files
  async function loadMultipleGeojsonFiles() {
    const files = [
      `${process.env.REACT_APP_API_URL}/data/hwy_forecast_regions/hwy_forecast_regions_geojson.js`,
      `${process.env.REACT_APP_API_URL}/data/pub_forecast_regions/pub_forecast_regions_geojson.js`,
    ];

    const layers = [];

    for (const fileUrl of files) {
      try {
        const res = await fetch(fileUrl);
        const text = await res.text();

        let geojson;
        try {
          geojson = JSON.parse(text);
        } catch {
          // Fallback: evaluate JS and extract FeatureCollection object
          const func = new Function(`
            ${text}
            // Try common variable names here
            if (typeof hwy_forecast_regions !== "undefined") return hwy_forecast_regions;
            if (typeof pub_forecast_regions !== "undefined") return pub_forecast_regions;
            return null;
          `);
          geojson = func.call({});
        }

        if (geojson) {
          layers.push(geojson);
          console.log(`✅ Loaded layer from ${fileUrl}`);
        } else {
          console.warn(`⚠️ No valid GeoJSON found in ${fileUrl}`);
        }
      } catch (err) {
        console.error(`❌ Failed to load ${fileUrl}:`, err);
      }
    }

    return layers;
  }

  async function initializeData() {
    try {
      // Your existing polygon & datasets loading here
      const polygonRes = await fetch(`${process.env.REACT_APP_API_URL}/api/loadPolygons`);
      const polygonResult = await polygonRes.json();
      
      // 🔧 Patch each polygon to have isChanged: false
      const seenIds = new Set();
      const patchedResult = {};

      for (const [hazardType, polygons] of Object.entries(polygonResult)) {
       patchedResult[hazardType] = [];

        for (const polygon of polygons) {
          const id = polygon?.properties?.id;
          if (!id || seenIds.has(id)) continue;

          seenIds.add(id);

          console.log("🧾 Loaded polygon:", {
            name: polygon.properties.name,
            id,
            file: polygon._meta?.diskFilename,
          });
          patchedResult[hazardType].push({
            ...polygon,
            _meta: polygon._meta, // ✅ preserve file metadata
            properties: {
              ...polygon.properties,
              isChanged: false,
            },
          });
        }
      }

      setHazardData(patchedResult);

      // for (const [hazardType, polygons] of Object.entries(patchedResult)) {
      //   polygons.forEach((polygon) => {
      //     handleParsedData(
      //       {
      //         type: "FeatureCollection",
      //         features: [polygon],
      //       },
      //       {
      //         hazardType,
      //         name: polygon.properties.name || `${hazardType} polygon`,
      //         color: polygon.properties.color || "#d3d3d3",
      //         visible: true,
      //         type: "custom",
      //       }
      //     );
      //   });
      // }

      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/datasets`);
      const datasets = await res.json();
      for (const ds of datasets) {
        const fileRes = await fetch(ds.dataFile);
        const fileText = await fileRes.text();

        let geojson;
        try {
          geojson = JSON.parse(fileText);
        } catch {
          const func = new Function(`
            ${fileText}
            for (const key of Object.keys(this)) {
              const obj = this[key];
              if (obj && typeof obj === "object" && obj.type === "FeatureCollection" && Array.isArray(obj.features)) {
                return obj;
              }
            }
            return null;
          `);
          geojson = func.call({});
        }

        if (geojson) handleParsedData(geojson, { name: ds.name || "Dataset" });
      }

      // Now load your multiple highway forecast layers
      const loadedLayers = await loadMultipleGeojsonFiles();
      loadedLayers.forEach((geojson, index) => {
        handleParsedData(geojson, {
          name: geojson.name || "Weather Region Layer",
          type: "weather-region",      // 👈 Add this
          visible: false,               // 👈 Start hidden
          permanent: true, // 👈 Don't allow user to toggle visibility
          color: index === 0 ? "#6495ED" :  "#91BEE0",
        });
      });
    } catch (err) {
      console.error("❌ Error loading saved polygons or datasets:", err);
    }
  }

  initializeData();

}, [mapReady]);

  // 🔍 Step 4: Handle search request
  // // Filter state
      const [filter, setFilter] = useState({
        hazardType: "",
        contributor: "",
        dateFrom: "",
        dateTo: "",
      });

    const handleSearch = async (filter) => {
    console.log("🔍 Submitting search request:", filter);

    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(filter),
      });

      const rawFeatures = await res.json();
      console.log("✅ Results from backend:", rawFeatures);

      const validFeatures = rawFeatures
        .filter((f) => f && f.geometry)
        .map((f) => ({
          type: "Feature",
          geometry: f.geometry,
          properties: {
            ...f,
            geometry: undefined,
          },
        }));

      // 🚨 Remove old search results
      setLayers(prev => prev.filter(layer => layer.type !== "search"));

      // ✅ Add each feature as its own layer
      const newSearchLayers = validFeatures.map((feature, index) => ({
        id: uuidv4(),
        name: feature.properties.name || `Polygon ${index + 1}`,
        color: getNextColor(),
        visible: true,
        type: "search",
        data: {
          type: "FeatureCollection",
          features: [feature],
        },
        permanent: false,
        hazardType: feature.properties.hazardType || "unknown",
        contributor: feature.properties.contributor || "",
        date: feature.properties.date || "",
      }));

      setLayers(prev => [...prev, ...newSearchLayers]);

    } catch (err) {
      console.error("❌ Failed to fetch search results:", err);
    }
  };

    useEffect(() => {
        const today = new Date();
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(today.getMonth() - 3);

        const defaultFilter = {
          hazardType: "",
          contributor: "",
          dateFrom: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0], // 3 months ago
          dateTo: today.toISOString().split("T")[0],
        };

        setFilter(defaultFilter); // 👈 this must be a useState in App.js
        handleSearch(defaultFilter);
      }, []);

      useEffect(() => {
        if (!mapReady) return;

        polygonLayersRef.current = {};

        if (window.leafletMap) {
          window.leafletMap.eachLayer((layer) => {
            if (layer.options && layer.options.pane !== 'tilePane') {
              window.leafletMap.removeLayer(layer);
            }
          });

          // ✅ STEP 1: Render permanent layers first
          layers
            .filter((layer) => layer.visible && layer.permanent)
            .forEach((layer) => {
              const leafletLayer = renderGeoJsonLeaflet(
                window.leafletMap,
                layer.data,
                handlePolygonClick,
                editMode
              );
              leafletLayer.eachLayer((featureLayer) => {
                const id = featureLayer.feature?.properties?.id;
                if (id) polygonLayersRef.current[id] = featureLayer;
              });
            });

          // ✅ STEP 2: Render non-permanent layers second (they will appear *above*)
          layers
            .filter((layer) => layer.visible && !layer.permanent)
            .forEach((layer) => {
              const leafletLayer = renderGeoJsonLeaflet(
                window.leafletMap,
                layer.data,
                handlePolygonClick,
                editMode
              );
              leafletLayer.eachLayer((featureLayer) => {
                const id = featureLayer.feature?.properties?.id;
                if (id) polygonLayersRef.current[id] = featureLayer;
              });
            });
        }
      }, [layers, mapReady, editMode]);
  

    // 💾 Save session to backend
    const handleSaveSession = async () => {
    try {
      for (const [hazardType, entries] of Object.entries(hazardData)) {
        for (const polygonData of entries) {
          if (!polygonData.properties.isChanged) continue;
            console.log("📤 Sending polygon to server:", { hazardType, polygonData });

            const response = await fetch(`${process.env.REACT_APP_API_URL}/api/savePolygon`, {
              method: "POST",
              headers: {"Content-Type": "application/json"},
              body: JSON.stringify({ hazardType, polygonData }),
            });

            const result = await response.json();
            if (!response.ok) {
              console.error("❌ Server responded with error:", result);
            }else{
              console.log("✅ Polygon saved on server:", result);
              polygonData.properties.isChanged = false;
            }
        }
      }
      alert("✅ Session saved successfully.");
    } catch (err) {
      console.error("❌ Error saving session:", err);
      alert("Failed to save session. Check the console for details.");
    }
  };

  const handlePolygonDelete = async (polygon, skipConfirm = false) => {
    if (!skipConfirm) {
      const confirmed = window.confirm("Are you sure you want to delete this polygon?");
      if (!confirmed) return;
    }

    try {
      const res = await fetch(
        `${process.env.REACT_APP_API_URL}/api/deletePolygon/${polygon.properties.id}`,
        { method: "DELETE" }
      );

      if (!res.ok) throw new Error("Failed to delete polygon from server");

      console.log("🗑️ Polygon deleted from backend");

      // Now remove from UI
      const type = polygon.properties.hazardType;
      setHazardData((prev) => {
        const updated = { ...prev };
        updated[type] = (updated[type] || []).filter(
          (poly) => poly.properties.id !== polygon.properties.id
        );
        return updated;
      });

      const layer = polygonLayersRef.current[polygon.properties.id];
      if (layer) {
        window.leafletMap.removeLayer(layer);
        delete polygonLayersRef.current[polygon.properties.id];
      }
      setSelectedPolygon(null);
      setEditPaneVisible(false);
    } catch (err) {
      console.error("❌ Error deleting polygon:", err);
      alert("Failed to delete the polygon.");
    }
  };







  return (
    <>
      <div className="app-container" style={{
          display: "flex",
          marginTop: 56, // header height
          marginLeft: 240, // layer pane width
          height: `calc(100vh - 56px)`,
        }}>
        <LayersPane
          layers={layers}
          onToggleVisibility={toggleLayerVisibility}
          onToggleWeatherRegions={toggleWeatherRegions} // ✅ pass this
          filter={filter}
          setFilter={setFilter}
          onSearch={handleSearch}
          showUploadedLayer={showUploadedLayer}
          setShowUploadedLayer={setShowUploadedLayer}
          uploadedLayer={uploadedLayer}
          orderedHazards={orderedHazards}
          setOrderedHazards={setOrderedHazards}
          
        />
        

        console.log("📤 Passing hazardOptions to FilterPanel:", backendHazardTypes);
        
        <header
          style={{
            width: "100%",
            position: "fixed",
            border: "2px solid#000000",
            top: 0,
            left: 0,
            zIndex: 120,
            background: "#645d5d",
            color: "white",
            borderBottom: "1px solid #444",
            padding: "12px 24px",
            display: "flex",
            gap: 16,
            alignItems: "center",
            boxShadow: "0 2px 4px rgba(0,0,0,0.03)",
            height: 56, // set a fixed height
          
          }}
        >
          {/* 👈 Left group of buttons */}
          <div style={{ display: "flex", gap: 16 }}>
            <button className="header-button" onClick={() => setMode("2D")}>2D Mode</button>
            {/* <button className="header-button" onClick={() => setMode("3D")}>3D Mode</button> */}
            {/* <button className="header-button" onClick={() => setShowUpload(true)}>Upload File</button> */}
            <button className="header-button" onClick={() => setShowPolygonPane(true)}>Create Hazard Polygon</button>
            {/* <button className="header-button" onClick={() => setShowConversionTools(true)}>Conversion Tools</button> */}
            <button className="header-button" onClick={() => setEditMode((prev) => !prev)} style={{ backgroundColor: editMode ? "#4CAF50" : undefined }}>{editMode ? "Exit Edit Mode" : "Edit Polygon"} </button>
          </div>
          {/* 👉 Save Session button on far right */}
          <div style={{ marginLeft: "auto", marginRight: 40 }}>
            <button onClick={handleSaveSession} style={{backgroundColor: "#2196F3", color: "white", padding: "8px 16px", border: "none", borderRadius: 4, cursor: "pointer",}}> 💾 Save Session </button>
          </div>
        </header>
        
        <>
          {showPolygonPane && (
            <PolygonPane onDraw={handleStartDrawing} onClose={() => setShowPolygonPane(false)} />
          )}

          {mode === "2D" ? (
          <Map2D
            onMapReady={() => setMapReady(true)}
            onPolygonCreated={handlePolygonCreated}
            uploadedLayer={uploadedLayer}
            showUploadedLayer={showUploadedLayer}
            layers={layers} // ✅ pass all layers
            orderedHazards={orderedHazards}
          />
          ) : (
            <Map3D />
          )}

          

        </>
        <div
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            display: "flex",
            gap: 20,
            zIndex: 1000,
            maxWidth: 380,
          }}
        >
          <AbbreviationLegend layers={layers} />
          <SeverityLegend />
        </div>
        
        

      {/* 
        {showPolygonPane && (
          <PolygonPane
            onClose={() => setShowPolygonPane(false)}
            onDraw={(formData) => {
              console.log("✅ Begin drawing polygon with metadata:", formData);
              pendingMetaRef.current = formData; // ✅ Use the correct reference

              // ✅ Trigger Leaflet draw mode manually
              if (window.leafletMap && window.L) {
                const draw = new window.L.Draw.Polygon(window.leafletMap, {
                  showArea: true,
                  allowIntersection: false,
                  repeatMode: false,
                  shapeOptions: {
                    color: formData.color || "#ff0000",
                  },
                });
                draw.enable();
              }
            }}
          />
        )}
          */}
        
        {showConversionTools && (
          <ConversionTools onClose={() => setShowConversionTools(false)} />
        )}

        {editPaneVisible && selectedPolygon && (
          console.log("✅ Rendering PolygonEditPopup", selectedPolygon),
          <PolygonEditPopup
            polygon={selectedPolygon}
            onChange={(key, value) => {
              setSelectedPolygon((prev) => {
                if (!prev) return null;

                return {
                  ...prev,
                  properties: {
                    ...prev.properties,
                    [key]: value,
                    isChanged: true, // 🔥 Add this!
                  },
                };
              });
            }}
            onSave={onSaveEdit}
            onCancel={cancelEdit}
            onDelete={handlePolygonDelete}
          />
        )}

        {showUpload && (
          <FileUploadModal
            onClose={() => setShowUpload(false)}
            onParsed={(geojson) => {
              handleUploadParsed(geojson);        // ✅ stores the uploaded layer
              handleParsedData(geojson);          // ✅ renders it like the others
            }}
          />
        )}
      </div>
      <div>
        <SearchComponent onResults={setSearchResults} />

        {/* Output for now */}
        <pre>{JSON.stringify(searchResults, null, 2)}</pre>
      </div>
    </>
  );
}

export default App; 