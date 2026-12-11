[out:json][timeout:60];
area["name"="Wien"]["boundary"="administrative"]["admin_level"~"4|8"]->.wien;
(
  // Sehenswürdigkeiten & historische Orte
  nwr["tourism"~"^(attraction|museum|viewpoint)$"](area.wien);
  nwr["historic"~"^(monument|castle|palace|ruins|archaeological_site)$"](area.wien);

  node["railway"~"^(station)$"](area.wien);
);
out center;
