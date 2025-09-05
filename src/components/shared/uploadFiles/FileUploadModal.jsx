import React, { useState } from "react";
import "./FileUploadModal.css";

export default function FileUploadModal({ onClose, onParsed }) {
  const [form, setForm] = useState({
    file: null,
    fileType: "",
    uploader: "",
    name: "",
    metadata: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: files ? files[0] : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(""); // Clear previous errors

    if (!form.file) {
      setError("Please select a file to upload.");
      return;
    }
    if (!form.fileType) {
      setError("Please select a file type.");
      return;
    }
    if (!form.name) {
      setError("Please provide a display name for the dataset.");
      return;
    }

    const formData = new FormData();
    formData.append("file", form.file);
    formData.append("fileType", form.fileType);
    formData.append("uploader", form.uploader);
    formData.append("name", form.name);
    formData.append("metadata", form.metadata);

    try {
      const response = await fetch("http://localhost:5000/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const text = await response.text();
        setError("Failed to upload file. Server response: " + text);
        return;
      }

      const savedData = await response.json();

      // Fetch the actual uploaded file from the server
      const fileUrl = `/data/${savedData.meta.datasetFolder}/${savedData.meta.savedFilename}`;
      const fileRes = await fetch(fileUrl);
      if (!fileRes.ok) {
        setError("Upload succeeded, but failed to fetch the uploaded file for preview.");
        return;
      }
      const fileText = await fileRes.text();
      const varMatch = fileText.match(/var\s+([a-zA-Z0-9_]+)\s*=/);
      const variableName = varMatch ? varMatch[1] : null;

      // Try to parse as JSON (GeoJSON) or JS
      let parsed = null;
      try {
        parsed = JSON.parse(fileText);
      } catch (jsonErr) {
        try {
          const func = new Function(`
            ${fileText}
            for (const key of Object.keys(this)) {
              const obj = this[key];
              if (obj && typeof obj === "object" && obj.type === "FeatureCollection" && Array.isArray(obj.features)) {
                return obj;
              }
            }
            ${variableName ? `if (typeof ${variableName} !== "undefined") return ${variableName};` : ""}
            return null;
          `);
          parsed = func.call({});
        } catch (jsErr) {
          console.error("🚨 JS execution of uploaded file failed:", jsErr);
          setError("Failed to parse JS-based file: " + jsErr.message);
          alert("JS Parsing crash: " + jsErr.message); // <-- Pause refresh
          return;
        }
      }

      if (!parsed) {
        setError("No valid GeoJSON object found in the uploaded file.");
        return;
      }

      onParsed(parsed);
      setSuccess("Uploaded!");
      setTimeout(() => {
        setSuccess("");
        onParsed(parsed)
        onClose();
      }, 2000); } catch (err) {
      setError("Error uploading file: " + (err.message || err));
    }
  };

  return (
    <>
      <div className="modal-backdrop" onClick={onClose}></div>
      <div className="side-drawer">
        {success && (
          <div className="upload-success" style={{ color: "green", marginBottom: "10px", fontWeight: "bold" }}>
            {success}
          </div>
        )}
        <h2>Upload Spatial File</h2>
        <form onSubmit={handleSubmit}>
          <label>
            File:
            <input
              type="file"
              name="file"
              accept=".geojson,.kml,.csv,.zip,.tif,.tiff,.js"
              onChange={handleChange}
            />
          </label>
          <label>
            File Type:
            <select name="fileType" value={form.fileType} onChange={handleChange}>
              <option value="">Select</option>
              <option value="geojson">GeoJSON</option>
              <option value="kml">KML</option>
              <option value="csv">CSV</option>
              <option value="shp">Shapefile (zip)</option>
              <option value="raster">Raster (TIF)</option>
              <option value="JavaScript">JavaScript (js)</option>
            </select>
          </label>
          <label>
            Uploader Name:
            <input type="text" name="uploader" value={form.uploader} onChange={handleChange} />
          </label>
          <label>
            File Display Name:
            <input type="text" name="name" value={form.name} onChange={handleChange} />
          </label>
          <label>
            Description / Metadata:
            <textarea name="metadata" value={form.metadata} onChange={handleChange} />
          </label>
          <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
            <button type="submit">Upload</button>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </>
  );
}