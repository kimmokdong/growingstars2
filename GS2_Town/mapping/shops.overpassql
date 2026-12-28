// 운정초 900 m 게임용 상점과 공공 편의시설. 상호, 업종, 중심 좌표만 추출한다.
[out:json][timeout:60][bbox:37.69960,126.74356,37.71624,126.76448];
(
  nwr["shop"];
  nwr["amenity"~"^(cafe|bakery|restaurant|pharmacy|ice_cream|fast_food|bank|dentist|doctors|clinic|veterinary|library|post_office|arts_centre|music_school|language_school|school|kindergarten|community_centre|place_of_worship)$"];
  nwr["craft"~"^(bakery|confectionery|tailor|photographer|pottery|carpenter)$"];
  nwr["leisure"~"^(fitness_centre|dance|sports_centre|martial_arts)$"];
  nwr["healthcare"];
);
out body center;
