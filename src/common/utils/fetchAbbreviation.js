const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";


export async function fetchAbbreviationForHazard(hazardType) {
  try {
    const response = await fetch(`${BASE_URL}/api/abbreviation/${encodeURIComponent(hazardType)}`);
    if (!response.ok) throw new Error("No abbreviation found");
    const data = await response.json();
    return data.abbreviation;
  } catch (err) {
    console.warn(`⚠️ Could not fetch abbreviation for ${hazardType}:`, err.message);
    return null;
  }
}
