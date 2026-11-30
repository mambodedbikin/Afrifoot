import { isAfricanPlayer } from "./africanCountries.js";

function normalizePosition(position) {
  const normalized = (position || "").toLowerCase();
  if (normalized.includes("goalkeeper")) return "Goalkeeper";
  if (normalized.includes("midfield")) return "Midfielder";
  if (normalized.includes("defend") || normalized.includes("back")) return "Defender";
  if (normalized.includes("forward") || normalized.includes("wing") || normalized.includes("striker")) {
    return "Forward";
  }
  return position || "Not listed";
}

export class PlayerCatalog {
  constructor(database) {
    this.database = database;
  }

  searchPlayers(name, position = "All", sort = "featured", externalPlayers = []) {
    const normalized = name.trim().toLowerCase();
    const players = [...this.database.players];
    const knownIds = new Set(players.map(player => String(player.id)));
    externalPlayers.forEach(player => {
      if (!knownIds.has(String(player.id))) players.push(player);
    });

    let matches = players.filter(player =>
      isAfricanPlayer(player) &&
      (position === "All" || player.position === position) &&
      (!normalized || [player.name, player.country, player.position, player.club]
        .join(" ").toLowerCase().includes(normalized))
    );

    if (sort === "name") matches.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "rating") matches.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return matches;
  }

  importLeagueStatistics(data) {
    throw new Error("League statistics imports are not available in this prototype.");
  }

  async searchTheSportsDB(term) {
    const response = await fetch(`/api/players/search?q=${encodeURIComponent(term)}`);
    const payload = await response.json();
    if (!response.ok) {
      const error = new Error(payload.error || "TheSportsDB search failed");
      error.retryAfterSeconds = payload.retryAfterSeconds;
      throw error;
    }

    return (payload.player || []).filter(player =>
      isAfricanPlayer({ country: player.strNationality })
    ).map(player => {
      const wikipedia = player.wikipedia || {};
      const birthDate = player.dateBorn ? new Date(player.dateBorn) : null;
      const age = birthDate && !Number.isNaN(birthDate.getTime())
        ? Math.max(0, Math.floor((Date.now() - birthDate.getTime()) / 31557600000))
        : null;
      const numericId = Number(player.idPlayer);

      return {
        id: Number.isFinite(numericId) ? numericId : `thesportsdb-${player.idPlayer}`,
        thesportsdbPlayerId: player.idPlayer || "",
        name: player.strPlayer || "Unknown player",
        country: player.strNationality || "Not listed",
        flag: "🌍",
        position: normalizePosition(player.strPosition),
        club: player.strTeam || "Not listed",
        age,
        dateOfBirth: player.dateBorn || null,
        nationality: player.strNationality || "Not listed",
        rating: null,
        apps: null,
        goals: null,
        assists: null,
        bio: player.strDescriptionEN || wikipedia.extract || wikipedia.description || "No profile description is available.",
        photo: player.strThumb || wikipedia.thumbnail || "",
        wikipediaUrl: wikipedia.url || "",
        matches: [],
        achievements: []
      };
    });
  }
}
