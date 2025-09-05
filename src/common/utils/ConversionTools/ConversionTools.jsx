import React, { useState } from "react";
import "./ConversionTools.css";

function ConversionTools({ onClose }) {
  const [conversionType, setConversionType] = useState("js-to-geojson");
  const [file, setFile] = useState(null);
  const [outputName, setOutputName] = useState("");
  const [outputFolder, setOutputFolder] = useState("");
  const [status, setStatus] = useState("");

  const handleConvert = async () => {
    if (!file || !outputName || !outputFolder) {
      setStatus("Please provide file, output name, and folder.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("conversionType", conversionType);
    formData.append("outputName", outputName);
    formData.append("outputFolder", outputFolder);

    try {
      const res = await fetch("http://localhost:5000/convert", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok) {
        setStatus(`✅ File converted: ${data.newFileName}`);
      } else {
        setStatus(`❌ Error: ${data.error || "Unknown error"}`);
      }
    } catch (err) {
      setStatus(`❌ Conversion failed: ${err.message}`);
    }
  };

  return (
    <>
      <div className="modal-backdrop" onClick={onClose}></div>
      <div className="side-drawer">
        <h2>Conversion Tools</h2>
        <form onSubmit={(e) => { e.preventDefault(); handleConvert(); }}>
          <label>
            Conversion Type:
            <select
              value={conversionType}
              onChange={(e) => setConversionType(e.target.value)}
              name="conversionType"
            >
              <option value="js-to-geojson">.js to GeoJSON</option>
            </select>
          </label>

          <label>
            Upload File:
            <input
              type="file"
              accept=".js"
              onChange={(e) => setFile(e.target.files[0])}
            />
          </label>

          <label>
            Output File Name:
            <input
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              placeholder="output.geojson"
            />
          </label>

          <label>
            Output Folder Name:
            <input
              type="text"
              value={outputFolder}
              onChange={(e) => setOutputFolder(e.target.value)}
              placeholder="folder-to-save-in"
            />
          </label>

          {status && <div style={{ color: "yellow", marginTop: "8px" }}>{status}</div>}

          <div style={{ marginTop: "16px", display: "flex", gap: "10px" }}>
            <button type="submit">Convert</button>
            <button type="button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </>
  );
}

export default ConversionTools;
