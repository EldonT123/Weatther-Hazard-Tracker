const fs = require("fs");
const path = require("path");

function matchesFilter(data, filter) {
  const { hazardType, contributor, dateFrom, dateTo, vulnerability } = filter;

  // Normalize filter inputs (trim + lowercase)
  const filterHazardType = hazardType?.trim().toLowerCase();
  const filterContributor = contributor?.trim().toLowerCase();
  const filterVulnerability = vulnerability?.trim().toLowerCase();

  // Check hazardType match
  if (filterHazardType) {
    if (!data.hazardType || data.hazardType.toLowerCase() !== filterHazardType) {
      return false;
    }
  }

  // Check contributor match (substring)
  if (filterContributor) {
    if (!data.contributor || !data.contributor.toLowerCase().includes(filterContributor)) {
      return false;
    }
  }

  // Check date validity and range
  if (dateFrom || dateTo) {
    const dataDate = new Date(data.date);
    if (isNaN(dataDate.getTime())) {
      console.log(`Skipping due to invalid date: ${data.date}`);
      return false;
    }
    if (dateFrom && dataDate < new Date(dateFrom)) return false;
    if (dateTo && dataDate > new Date(dateTo)) return false;
  }

  // Check vulnerability (handle array or string)
  if (filterVulnerability) {
    const vuln = data.vulnerability;
    if (Array.isArray(vuln)) {
      if (!vuln.some(v => v.toLowerCase().includes(filterVulnerability))) return false;
    } else if (typeof vuln === "string") {
      if (!vuln.toLowerCase().includes(filterVulnerability)) return false;
    } else {
      return false;
    }
  }

  return true;
}

// Recursively walk subdirectories and return all .json files except metadata files
function getAllJsonFiles(dirPath) {
  let results = [];

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      results = results.concat(getAllJsonFiles(fullPath));
    } else if (entry.isFile() && fullPath.endsWith(".json")) {
      // Skip metadata files
      if (fullPath.endsWith("_metadata.json") || fullPath.endsWith(".meta.json")) {
        //console.log(`Skipping metadata file: ${fullPath}`);
        continue;
      }
      results.push(fullPath);
    }
  }

  return results;
}

function searchHazardFiles(filter) {
  const baseDir = path.join(__dirname, "..", "..", "public", "data", "hazards");
  console.log("searching hazard files in:", baseDir);
  console.log("using filter:", filter);

  const results = [];

  const hazardFolders = fs.readdirSync(baseDir, { withFileTypes: true }).filter(dirent => dirent.isDirectory());

  console.log("hazard folders found:", hazardFolders.map(f => f.name));

  hazardFolders.forEach(folder => {
    const hazardType = folder.name;
    const folderPath = path.join(baseDir, hazardType);

    const jsonFiles = getAllJsonFiles(folderPath);
    console.log(`Found ${jsonFiles.length} JSON files in ${hazardType}`);

    jsonFiles.forEach(filePath => {
      try {
        const raw = fs.readFileSync(filePath);
        const geojson = JSON.parse(raw);
        const meta = geojson.properties || {};

        meta.hazardType = hazardType; // ensure hazardType is set

        // Log the key metadata fields for diagnosis
        console.log(`Checking file: ${filePath}`);
        console.log(`  Date: ${meta.date}`);
        console.log(`  Contributor: ${meta.contributor}`);
        console.log(`  HazardType: ${meta.hazardType}`);

        if (matchesFilter(meta, filter)) {
          results.push({
            ...meta,
            geometry: geojson.geometry,
            id: meta.id,
            visible: true,
            color: meta.color || "#888"
          });
          
          console.log("  -> Matched filter, added to results");
        } else {
          console.log("  -> Did NOT match filter");
        }
      } catch (err) {
        console.error("❌ Error reading or parsing file:", filePath, err);
      }
    });
  });

  console.log(`Total results found: ${results.length}`);

  return results;
}

module.exports = searchHazardFiles;
