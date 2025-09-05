const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const conversionRoutes = require("./routes/conversion");
const searchHazardFiles = require("./searchAlgorithm/searchHandler");
const { findAbbreviationForHazard }  = require("./utils/getAbbreviation");
const appFolder = path.dirname(process.execPath); // works for .exe and node
const dataFolder = path.join(appFolder, "server", "data");
// const isDev = process.env.NODE_ENV === "development";
// const appFolder = isDev ? path.resolve(__dirname, "..") : path.dirname(process.execPath);
// const dataFolder = path.join(appFolder, "server", "data");


const app = express();
const PORT = 5000;

// === Middleware ===
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));
app.use("/", conversionRoutes);

// === Setup Data Folders ===
// const dataFolder = path.join(__dirname, "..", "public", "data");
// if (!fs.existsSync(dataFolder)) fs.mkdirSync(dataFolder, { recursive: true });
if (!fs.existsSync(dataFolder)) {
  fs.mkdirSync(dataFolder, { recursive: true });
}

let hazardTypes = [];
const hazardDataDir = path.join(dataFolder, "hazards");
if (!fs.existsSync(hazardDataDir)) fs.mkdirSync(hazardDataDir);


hazardTypes.forEach((type) => {
  const dir = path.join(hazardDataDir, type);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// === File Upload Setup ===
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, dataFolder),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage });

// === Routes ===

// Just to show that the server is up
console.log("🔥 Running the CORRECT index.js server file");

app.get("/api/upload", (req, res) => {
  console.log("GET /api/upload hit");
  res.status(405).send("Upload route only accepts POST.");
});

// === Upload route ===
app.post("/api/upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file was uploaded." });
  }

  // Use the display name as the folder name
  const datasetName = req.body.name || "unnamed_dataset";
  const safeDatasetName = datasetName.replace(/[^a-zA-Z0-9_\-]/g, "_");
  const datasetFolder = path.join(dataFolder, safeDatasetName);

  // Ensure dataset folder exists
  if (!fs.existsSync(datasetFolder)) fs.mkdirSync(datasetFolder, { recursive: true });

  // Move the uploaded file to the dataset folder
  const oldPath = req.file.path;
  const originalFilename = req.file.originalname;
  const newPath = path.join(datasetFolder, originalFilename);
  fs.renameSync(oldPath, newPath);

  // Save metadata JSON in the same folder
  const meta = {
    uploader: req.body.uploader,
    name: req.body.name,
    description: req.body.metadata,
    originalFilename: req.file.originalname,
    savedFilename: originalFilename,
    uploadedAt: new Date().toISOString(),
    datasetFolder: safeDatasetName,
  };

  fs.writeFileSync(
    path.join(datasetFolder, `${path.parse(originalFilename).name}_metadata.json`),
    JSON.stringify(meta, null, 2)
  );

  res.status(200).json({ message: "Upload successful", meta });
});

const getAllHazardTypes = () => {
  const hazardBase = path.join(dataFolder, "hazards");
  console.log("🔍 Checking hazard base folder at:", hazardBase);
  if (!fs.existsSync(hazardBase)) {
    console.warn("⚠️ Hazard base folder does not exist:", hazardBase);
    return [];
  }

  return fs
    .readdirSync(hazardBase, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
};

app.get("/api/hazardTypes", (req, res) => {
  console.log("GET /api/hazardTypes called");
  try {
    const hazardTypes = getAllHazardTypes();
    console.log("Sending hazardTypes response:", hazardTypes);
    res.json(hazardTypes);
  } catch (err) {
    console.error("❌ Failed to load hazard types:", err);
    res.status(500).json({ error: "Unable to load hazard types" });
  }
});

app.get("/api/abbreviation/:hazardType", (req, res) => {
  const hazardType = req.params.hazardType;
  const folder = path.join(hazardDataDir, hazardType);

  if (!fs.existsSync(folder)) {
    return res.status(404).json({ error: "Hazard type folder not found" });
  }

  const abbrev = findAbbreviationForHazard(folder);
  if (abbrev) {
    res.json({ abbreviation: abbrev });
  } else {
    res.status(404).json({ error: "No abbreviation found" });
  }
});


// === Get vulnerabilities ===
app.get("/api/vulnerabilities", (req, res) => {
  const vulnerabilities = new Set();

  const walk = (dir) => {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        walk(fullPath);
      } else if (file.endsWith(".json")) {
        try {
          const content = fs.readFileSync(fullPath, "utf-8");
          const json = JSON.parse(content);
          const v = json?.properties?.vulnerability;
          if (v) vulnerabilities.add(v.toLowerCase());
        } catch (err) {
          console.warn(`⚠️ Failed to parse ${fullPath}: ${err.message}`);
        }
      }
    }
  };

  try {
    walk(hazardDataDir);
    res.json(Array.from(vulnerabilities).sort());
  } catch (err) {
    console.error("❌ Failed to scan vulnerabilities:", err);
    res.status(500).json({ error: "Failed to scan vulnerabilities" });
  }
});


// === Save Polygon Route ===
app.post("/api/savePolygon", async (req, res) => {
  const { hazardType, polygonData, originalDate, originalHazardType } = req.body;

  // Override hazardType if polygonData.properties.customHazardName exists
  if (polygonData?.properties?.hazardType === "custom" && polygonData.properties?.customHazardName) {
    polygonData.properties.hazardType = polygonData.properties.customHazardName.trim().toLowerCase().replace(/\s+/g, "_");
  }

  // // If 'custom' is selected, normalize it
  // if (polygonData?.properties?.vulnerability?.includes("custom") && polygonData.properties?.customVulnerability) {
  //   const cleaned = polygonData.properties.customVulnerability.trim().toLowerCase().replace(/\s+/g, "_");

  //   polygonData.properties.vulnerability = [
  //     ...(polygonData.properties.vulnerability || []).filter((v) => v !== "custom"),
  //     cleaned,
  //   ];
  // }

  console.log("📥 Received polygon for saving:");
  console.log("   • Hazard Type:", hazardType);
  console.log("   • Date Field:", polygonData?.properties?.date);
  console.log("   • Full Payload:", JSON.stringify(polygonData, null, 2));

  // 🔍 Validate required fields
  if (!hazardType || !polygonData || !polygonData.properties?.date) {
    console.error("❌ Missing hazardType or polygonData.properties.date");
    return res.status(400).json({ error: "Missing hazardType or polygonData.properties.date" });
  }

  // 📅 Parse new date safely
  let date;
  try {
    date = new Date(polygonData.properties.date);
    if (isNaN(date.getTime())) throw new Error("Invalid Date");
  } catch (err) {
    console.error("❌ Failed to parse date:", polygonData.properties.date);
    return res.status(400).json({ error: "Invalid date format" });
  }

  // 📁 Build new save directory
  const year = date.getFullYear();
  const month = date.toLocaleString("en-US", { month: "long" });
  const day = date.getDate();
  const daySuffix = getDaySuffix(day);

  // 🔁 Dynamically add new hazard types if needed
  if (!hazardTypes.includes(hazardType)) {
    hazardTypes.push(hazardType); // Track it in memory
    const customDir = path.join(hazardDataDir, hazardType);
    if (!fs.existsSync(customDir)) fs.mkdirSync(customDir, { recursive: true });
    console.log("🆕 Registered new hazardType:", hazardType);
  }

  const targetDir = path.join(hazardDataDir, hazardType, `${year}`, month, daySuffix);

  // 🧱 Ensure folder exists
  try {
    fs.mkdirSync(targetDir, { recursive: true });
    console.log("✅ Directory created or already exists:", targetDir);
  } catch (err) {
    console.error("❌ Failed to create target directory:", err);
    return res.status(500).json({ error: "Failed to create target folder" });
  }

  // 🆔 Ensure polygon ID exists
  const { id } = polygonData.properties || {};
  const polygonId = id || require("uuid").v4();
  polygonData.properties.id = polygonId;

  console.log("Available polygon properties:", polygonData.properties);

  // Get the custom hazard name from properties
  const rawHazardName = polygonData.properties.name || "unknown_hazard";
  // Clean it up for filename safety
  const safeHazardName = rawHazardName.trim().toLowerCase().replace(/[^a-z0-9\-_\s]/g, '').replace(/\s+/g, "_");
  
  // Compose filename
  const shortId = polygonId.slice(0, 4);
  const fileName = `${safeHazardName}-${shortId}.json`;
  const filePath = path.join(targetDir, fileName);

  // 🗑️ Delete old file if hazard type or date has changed
  const typeChanged = originalHazardType && originalHazardType !== hazardType;
  const dateChanged = originalDate && originalDate !== polygonData.properties.date;

  if ((typeChanged || dateChanged) && polygonId) {
    try {
      const deletePolygonById = require("./deletePolygonById"); // helper function
      await deletePolygonById(polygonId);
      console.log("🗑️ Old polygon deleted using ID-based fallback.");
    } catch (err) {
      console.warn("⚠️ Could not delete old polygon by ID:", err.message);
    }
  }

  // 💾 Save new file
  try {
    fs.writeFileSync(filePath, JSON.stringify(polygonData, null, 2));
    console.log(`✅ Polygon successfully saved: ${filePath}`);
    res.json({ message: "Polygon saved", file: filePath });
  } catch (err) {
    console.error("❌ Failed to write polygon JSON to disk:", err);
    res.status(500).json({ error: "Failed to save polygon" });
  }
});

// === Delete Polygon by ID ===
app.delete("/api/deletePolygon/:id", (req, res) => {
  const polygonId = req.params.id;
  const shortID = polygonId.slice(0, 4); // Use first 4 chars for matching

  let found = false;

  const deleteRecursive = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        const deleted = deleteRecursive(fullPath);
        if (deleted) return true; // ✅ Exit early
      } else if (entry.isFile() && entry.name.includes(shortID)) {
        try {
          fs.unlinkSync(fullPath);
          console.log("🗑️ Deleted polygon:", fullPath);
          return true;
        } catch (err) {
          console.error("❌ Error deleting file:", fullPath, err);
        }
      }
    }

    return false;
  };

  const success = deleteRecursive(hazardDataDir);

  if (success) {
    res.json({ message: `Polygon ${polygonId} deleted.` });
  } else {
    console.warn(`⚠️ Polygon ${polygonId} was deleted but not reported.`);
    res.status(404).json({ error: `Polygon ${polygonId} not found.` });
  }
});

// 🧠 Helper function to format day as "1st", "2nd", "3rd", "4th", etc.
function getDaySuffix(day) {
  if (day >= 11 && day <= 13) return `${day}th`;
  const lastDigit = day % 10;
  return (
    day +
    (lastDigit === 1 ? "st" :
     lastDigit === 2 ? "nd" :
     lastDigit === 3 ? "rd" : "th")
  );
}

// === Load All Polygon Files ===
// 🔁 Recursively load all .json files in a directory
function loadPolygonsRecursive(dirPath) {
  const result = [];

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      console.log("📁 Descending into:", fullPath);
      // Recurse into subfolder
      result.push(...loadPolygonsRecursive(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      console.log("📄 Reading polygon file:", fullPath);
      try {
        const data = fs.readFileSync(fullPath, "utf-8");
        const polygon = JSON.parse(data);

        



        result.push(polygon);
      } catch (err) {
        console.warn("⚠️ Failed to parse polygon JSON:", fullPath);
      }
    }
  }

  return result;
}


// ✅ Load polygons from ALL folders (fire/2025/July/14th/etc.)
// 📁 Route to load all polygons
app.get("/api/loadPolygons", (req, res) => {
  const result = {};

  const typeDirs = fs.readdirSync(hazardDataDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

  typeDirs.forEach((type) => {
    const baseDir = path.join(hazardDataDir, type);

    if (!fs.existsSync(baseDir)) {
      result[type] = [];
      return;
    }

    // Use your recursive function here:
    try {
      result[type] = loadPolygonsRecursive(baseDir);
      console.log(`📄 Loaded polygons for hazard type: ${type}`);
    } catch (err) {
      console.error(`❌ Failed to load polygons for ${type}:`, err);
      result[type] = [];
    }
  });

  res.json(result);
});
// === Get Dataset Metadata ===
const getAllDatasets = (baseDir) => {
  const datasets = [];
  const folders = fs.readdirSync(baseDir, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name);

  for (const folder of folders) {
    const folderPath = path.join(baseDir, folder);
    const files = fs.readdirSync(folderPath);
    const dataFile = files.find(f => !f.endsWith('.meta.json'));
    const metaFile = files.find(f => f.endsWith('.meta.json'));
    if (dataFile && metaFile) {
      datasets.push({
        name: folder,
        dataFile: `/data/${folder}/${dataFile}`,
        metaFile: `/data/${folder}/${metaFile}`,
      });
    }
  }
  return datasets;
};

app.get("/api/datasets", (req, res) => {
  const datasets = getAllDatasets(dataFolder);
  res.json(datasets);
});



// === Search Established files ===
app.post("/api/search", (req, res) => {
  const filter = req.body;
  console.log("🔍 Backend received search filter:", filter);

  try {
    const results = searchHazardFiles(filter); // Should return array of matching geojsons
    res.json(results);
  } catch (error) {
    console.error("❌ Error in search:", error);
    res.status(500).json({ error: "Search failed" });
  }
});

// === Server Start ===
app.listen(PORT, () => console.log(`✅ Server running on ${process.env.REACT_APP_API_URL}${PORT}`));
