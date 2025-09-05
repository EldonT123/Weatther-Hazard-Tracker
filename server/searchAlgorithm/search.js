const fs = require("fs");
const path = require("path");

const hazardDataDir = path.join(__dirname, "..", "public", "data", "hazards");

const hazardTypes = fs.existsSync(hazardDataDir)
  ? fs.readdirSync(hazardDataDir).filter(f => fs.statSync(path.join(hazardDataDir, f)).isDirectory())
  : [];

function searchHazardFiles({ hazardType, contributor, dateFrom, dateTo }) {
  const results = {};

  hazardTypes.forEach(type => {
    const dir = path.join(hazardDataDir, type);
    const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));

    results[type] = files
      .map(f => {
        const fullPath = path.join(dir, f);
        const obj = JSON.parse(fs.readFileSync(fullPath));
        return { ...obj.properties, file: f, hazardType: type };
      })
      .filter(item => {
        if (hazardType && item.hazardType !== hazardType) return false;
        if (contributor && !item.contributor.toLowerCase().includes(contributor.toLowerCase())) return false;

        const date = new Date(item.date);
        if (dateFrom && date < new Date(dateFrom)) return false;
        if (dateTo && date > new Date(dateTo)) return false;

        return true;
      });
  });

  return results;
}

module.exports = searchHazardFiles;