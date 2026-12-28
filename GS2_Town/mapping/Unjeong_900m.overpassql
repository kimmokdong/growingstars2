// GS2 Unjeong Elementary. Public OSM / Overpass QL.
// Download with margin. Clip in projected metres, NOT to this box.
// South,West,North,East. Collect full geometries of boundary-crossing ways.
[out:json][timeout:125][bbox:37.69873,126.74244,37.71711,126.76560];
(
  nwr["building"];
  nwr["building:part"];
  nwr["highway"];
  nwr["crossing"];
  nwr["barrier"];
  nwr["entrance"];
  nwr["footway"];
  nwr["landuse"];
  nwr["leisure"];
  nwr["natural"];
  nwr["waterway"];
  nwr["water"];
  nwr["bridge"];
  nwr["railway"];
  nwr["public_transport"];
  nwr["place"="neighbourhood"];
  nwr["amenity"~"^(school|kindergarten|library|bench|shelter|parking|place_of_worship|community_centre|bicycle_parking|bus_station)$"];
  nwr["sport"];
  nwr["playground"];
  nwr["shop"];
);
out geom;
