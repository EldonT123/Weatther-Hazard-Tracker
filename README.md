# Weather Hazard Tracking Tool

A full-stack geospatial web application built for Environment Canada's Pacific Storm Prediction Center. The tool allows forecasters to log, visualize, and query historic extreme weather events by drawing hazard polygons on an interactive map, replacing a previously manual Excel-based workflow.

## Overview

The application provides forecasters with a centralized system to document weather hazards with rich metadata, enabling teams to assess compounding risks from previous climate events across western Canada. Users can create, edit, search, and filter hazard polygons directly on an interactive 2D map powered by Leaflet.js.

## Features

- **Interactive Hazard Mapping** — Draw custom polygons on a Leaflet-based 2D map to represent weather hazard zones
- **Rich Metadata Support** — Attach contributor name, hazard type, severity, vulnerability, evidence, and timestamps to each polygon
- **Search & Filtering** — Query stored hazards by type, contributor, date range, and vulnerability keyword
- **Layer Management** — Toggle layer visibility, reorder hazard groups via drag-and-drop, and organize by hazard type and date
- **Session Persistence** — Save polygon sessions to a structured file system organized by hazard type, year, month, and day
- **Custom Hazard Types** — Define entirely new hazard categories with custom names and abbreviations
- **Dynamic Legends** — Severity color scale and abbreviation legend update automatically based on visible layers
- **Data Upload Support** — Import external spatial datasets in GeoJSON, KML, CSV, and Shapefile formats

## Tech Stack

- **Frontend** — React.js, Leaflet.js, Leaflet Draw
- **Backend** — Node.js, Express.js
- **Data Storage** — File system (structured JSON/GeoJSON)
- **Build & Packaging** — Electron (desktop executable), npm

## Project Structure

```
hazard-app/
├── public/
│   └── server/
│       └── index.js        # Express server — API routes, polygon storage, search logic
├── src/
│   ├── App.js              # Primary frontend component — map logic, state management
│   ├── components/
│   │   ├── Map2D/          # Leaflet map rendering, polygon drawing and editing
│   │   ├── polygonPane/    # Polygon creation form
│   │   ├── polygonEditing/ # Polygon editing popup
│   │   ├── layerFiles/     # Filter panel and layer list
│   │   ├── LayerPane/      # Sidebar layer management with drag-and-drop
│   │   ├── Legends/        # Severity and abbreviation legends
│   │   └── uploadFiles/    # File upload modal
│   └── common/utils/       # Shared helpers (search, abbreviation fetch, file parsing)
└── libs/
    └── Leaflet/            # Leaflet.js library
```

## How It Works

### Creating a Hazard Polygon
1. Click **Create Polygon** in the toolbar and fill in the metadata form
2. The map enters drawing mode — click to place points and close the shape by clicking the first point
3. The polygon is saved to the backend under `data/hazards/{type}/{year}/{month}/{day}/`

### Editing a Polygon
1. Enable **Edit Mode** from the toolbar and click any polygon on the map
2. Drag the white handles to reshape the geometry
3. Update metadata fields in the edit pane and click Save

### Searching Hazards
Use the filter panel in the left sidebar to query by hazard type, contributor, vulnerability keyword, or date range. Results are rendered as a separate layer on the map.

## Running Locally

```bash
# Install dependencies
npm install

# Start the backend server
cd public/server
node index.js

# In a separate terminal, start the frontend
cd ../..
npm run start
```

The app will be available at `http://localhost:3000` with the backend running on port `5000`.

## Notes

- The 3D map view (powered by CesiumJS) was prototyped but is not active in the current build
- The desktop executable version (`.exe`) is built using `npm run dist` and packages the full app via Electron
- A static website build can be generated with `npm run build` for server deployment
