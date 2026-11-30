const africanCountries = new Set([
  "algeria",
  "angola",
  "benin",
  "botswana",
  "burkina faso",
  "burundi",
  "cabo verde",
  "cameroon",
  "cape verde",
  "central african republic",
  "chad",
  "comoros",
  "congo",
  "congo republic",
  "cote d'ivoire",
  "democratic republic of the congo",
  "djibouti",
  "dr congo",
  "drc",
  "egypt",
  "equatorial guinea",
  "eritrea",
  "eswatini",
  "ethiopia",
  "gabon",
  "gambia",
  "ghana",
  "guinea",
  "guinea-bissau",
  "ivory coast",
  "kenya",
  "lesotho",
  "liberia",
  "libya",
  "madagascar",
  "malawi",
  "mali",
  "mauritania",
  "mauritius",
  "morocco",
  "mozambique",
  "namibia",
  "niger",
  "nigeria",
  "republic of the congo",
  "rwanda",
  "sao tome and principe",
  "senegal",
  "seychelles",
  "sierra leone",
  "somalia",
  "south africa",
  "south sudan",
  "sudan",
  "swaziland",
  "tanzania",
  "the gambia",
  "togo",
  "tunisia",
  "uganda",
  "united republic of tanzania",
  "zambia",
  "zimbabwe"
]);

export function isAfricanCountry(country) {
  if (typeof country !== "string") return false;
  const normalized = country.trim().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase();
  return africanCountries.has(normalized);
}

export function isAfricanPlayer(player) {
  return isAfricanCountry(player.country) || isAfricanCountry(player.nationality);
}
