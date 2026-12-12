[out:json][timeout:180];
area["ISO3166-2"="AT-9"]["boundary"="administrative"]->.wien;
(
  // Sehenswürdigkeiten
  nwr["tourism"~"^(attraction|museum|viewpoint)$"]["name"](area.wien);

  // Historische Orte
  nwr["historic"~"^(monument|castle|palace|ruins|archaeological_site)$"]["name"](area.wien);

  // Gastronomie
  nwr["amenity"~"^(restaurant|fast_food|cafe|bar|pub|biergarten|food_court|ice_cream)$"]["name"](area.wien);

  // Schulen
  nwr["amenity"="school"]["name"](area.wien);
);
out center;
