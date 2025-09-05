const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const router = express.Router();

const upload = multer({ dest: "temp_uploads/" });

router.post("/convert", upload.single("file"), (req, res) => {
  const { conversionType, outputName } = req.body;
  const inputFilePath = req.file.path;

  let newFileName = outputName.endsWith(".geojson")
    ? outputName
    : `${outputName}.geojson`;

  const outputPath = path.join(__dirname, "../data", newFileName);

  if (conversionType === "js-to-geojson") {
    try {
      const jsContent = fs.readFileSync(inputFilePath, "utf-8");

      // Try to extract JSON object from variable assignment
      const jsonStr = jsContent.substring(jsContent.indexOf("=") + 1).trim().replace(/;$/, "");
      const geoJson = JSON.parse(jsonStr);

      fs.writeFileSync(outputPath, JSON.stringify(geoJson, null, 2));
      fs.unlinkSync(inputFilePath);

      res.json({ newFileName });
    } catch (err) {
      console.error(err);
      res.status(500).send("Failed to convert .js to GeoJSON");
    }
  } else {
    res.status(400).send("Unsupported conversion type");
  }
});

module.exports = router;
