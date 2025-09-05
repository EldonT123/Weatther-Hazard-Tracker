import { useEffect, useRef } from "react";
import {
  Viewer,
  Ion,
  SceneMode,
  createWorldTerrainAsync
} from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";

// ✅ Set your Cesium Ion access token here
Ion.defaultAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJiNjQ3M2E5YS05NDExLTRkMzgtYjhhYy1mYmJjNWNiZjkyMDQiLCJpZCI6MzE0MTc2LCJpYXQiOjE3NTA0NTI1MTB9.565LpbiyD1M-MLq9hDdVFnBYyc2Pq5kaYz95lAc2V5I";

function Map3D() {
  const containerRef = useRef(null);

  useEffect(() => {
    let viewer;

    async function initCesium() {
      window.CESIUM_BASE_URL = "/Cesium";
      
      const terrainProvider = await createWorldTerrainAsync();
      viewer = new Viewer(containerRef.current, {
        terrainProvider,
        sceneMode: SceneMode.SCENE3D,
        shouldAnimate: true
      });

      window.cesiumViewer = viewer;
    }

    initCesium();

    return () => {
      if (viewer) {
        viewer.destroy();
        delete window.cesiumViewer;
      }
    };
  }, []);

  return <div ref={containerRef} style={{ width: "100%", height: "90vh" }} />;
}

export default Map3D;
