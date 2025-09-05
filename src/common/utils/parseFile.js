import Papa from 'papaparse';
import { kml } from '@tmcw/togeojson';
import shp from 'shpjs';
import parseGeoraster from 'georaster';

// Helper for KML XML parsing in browser
function parseXML(text) {
  return new DOMParser().parseFromString(text, 'text/xml');
}

export async function parseFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();

  switch (ext) {
    case 'geojson':
    case 'json':
      return parseGeoJSON(file);
    case 'js': {
      try {
        const text = await file.text();
        console.log("[parseFile.js] JS file text loaded:", text.slice(0, 200)); // Show first 200 chars

        // Create a Proxy to capture all variable assignments in the sandbox
        const sandbox = {};
        const handler = {
          has: () => true,
          get: (target, key) => target[key],
          set: (target, key, value) => {
            target[key] = value;
            return true;
          }
        };
        const proxy = new Proxy(sandbox, handler);

        // Wrap the code to run in the context of the proxy
        const wrappedCode = `
          with (sandbox) {
            ${text}
          }
          return sandbox;
        `;

        // Execute the code, capturing all variables in the sandbox
        let extracted;
        try {
          extracted = new Function("sandbox", wrappedCode)(proxy);
          console.log("[parseFile.js] Extracted sandbox keys:", Object.keys(extracted));
        } catch (execErr) {
          console.error("[parseFile.js] Error executing JS file:", execErr);
          throw new Error("Error executing uploaded JS file: " + execErr.message);
        }

        // Search for any GeoJSON-like object in sandbox
        const candidate = Object.values(extracted).find(obj =>
          obj &&
          typeof obj === "object" &&
          obj.type === "FeatureCollection" &&
          Array.isArray(obj.features)
        );

        if (!candidate) {
          console.error("[parseFile.js] No valid GeoJSON object found. Sandbox contents:", extracted);
          throw new Error("No valid GeoJSON object found in the .js file.");
        }

        console.log("[parseFile.js] Found GeoJSON candidate:", candidate);
        return candidate;
      } catch (err) {
        console.error("[parseFile.js] Final error:", err);
        throw new Error("Invalid .js GeoJSON file. Could not extract valid GeoJSON object.");
      }
    }
    case 'kml':
      return parseKML(file);
    case 'csv':
      return parseCSV(file);
    case 'zip':
      return parseShapefile(file);
    case 'tif':
    case 'tiff':
    case 'asc':
      return parseRaster(file);
    case 'gpkg':
      throw new Error('GPKG parsing not yet implemented.');
    default:
      throw new Error(`Unsupported file type: ${ext}`);
  }
}

async function parseGeoJSON(file) {
  const text = await file.text();
  return JSON.parse(text);
}

async function parseKML(file) {
  const text = await file.text();
  const dom = parseXML(text);
  return kml(dom);
}

function parseCSV(file) {
  return new Promise((resolve) => {
    Papa.parse(file, {
      header: true,
      complete: (result) => {
        const geojson = {
          type: 'FeatureCollection',
          features: result.data
            .filter(r => r.latitude && r.longitude)
            .map(r => ({
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [parseFloat(r.longitude), parseFloat(r.latitude)],
              },
              properties: r,
            })),
        };
        resolve(geojson);
      },
    });
  });
}

async function parseShapefile(file) {
  // shpjs can accept a File or ArrayBuffer from a zipped shapefile
  return shp(file);
}

async function parseRaster(file) {
  const arrayBuffer = await file.arrayBuffer();
  return parseGeoraster(arrayBuffer);
}
