import * as Cesium from "cesium";



export async function renderGeoJsonCesium(viewer, geojson) {
  const ds = await Cesium.GeoJsonDataSource.load(geojson);
  viewer.dataSources.add(ds);
  viewer.zoomTo(ds);
}
