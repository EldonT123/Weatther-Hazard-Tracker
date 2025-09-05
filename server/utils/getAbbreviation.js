const fs = require("fs");
const path = require("path");

function findAbbreviationForHazard(hazardDir) {
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const result = walk(fullPath);
        if (result) return result;
      } else if (entry.isFile() && entry.name.endsWith(".json")) {
        try {
          const content = fs.readFileSync(fullPath, "utf-8");
          const parsed = JSON.parse(content);
          const abbrev = parsed?.properties?.abbreviation;
          if (abbrev) return abbrev;
        } catch (err) {
          console.warn("❌ Skipping unreadable JSON:", fullPath);
        }
      }
    }

    return null;
  };

  return walk(hazardDir);
}

module.exports = { findAbbreviationForHazard };