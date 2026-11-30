export class Player {
  constructor(profile, playerRecords = null) {
    Object.assign(this, profile);
    this.playerId = this.id;
    this.playerRecords = playerRecords;
  }

  getProfile() {
    return {
      playerId: this.playerId,
      name: this.name || "Unknown player",
      nationality: this.nationality || this.country || "Not listed",
      position: this.position || "Not listed",
      dateOfBirth: this.dateOfBirth || null,
      biography: this.bio || ""
    };
  }

  getStatistics() {
    return this.playerRecords ? this.playerRecords.getStatistics(this.playerId) : [];
  }

  getRecentMatches(limit = 5) {
    return this.playerRecords
      ? this.playerRecords.getRecentMatches(this.playerId, limit)
      : [];
  }

  getAchievements() {
    return this.playerRecords ? this.playerRecords.getAchievements(this.playerId) : [];
  }

  submitStatistics(matchId, appearances, goals, assists, evidenceReference) {
    throw new Error("Player.submitStatistics is a prototype stub; use the statistics submission form.");
  }
}

export class PlayerProfile {
  constructor(database, playerRecords = null) {
    this.database = database;
    this.playerRecords = playerRecords;
  }

  getProfile(playerId) {
    const player = this.database.players.find(item => String(item.id) === String(playerId));
    return player ? new Player(player, this.playerRecords) : null;
  }
}
