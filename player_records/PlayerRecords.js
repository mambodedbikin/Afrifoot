export class PerformanceStatistic {
  constructor(statistic = {}) {
    this.statisticId = statistic.statisticId || statistic.id || null;
    this.appearances = statistic.appearances ?? null;
    this.goals = statistic.goals ?? null;
    this.assists = statistic.assists ?? null;
    this.sourceName = statistic.sourceName || "";
    this.lastUpdated = statistic.lastUpdated || null;
  }

  getSummary() {
    if (this.appearances === null && this.goals === null && this.assists === null) {
      return "No performance statistics are available.";
    }
    return `${this.appearances ?? "—"} appearances, ${this.goals ?? "—"} goals, ${this.assists ?? "—"} assists`;
  }

  updateValues(appearances, goals, assists) {
    const values = [appearances, goals, assists];
    if (values.some(value => !Number.isInteger(value) || value < 0)) return false;
    this.appearances = appearances;
    this.goals = goals;
    this.assists = assists;
    this.lastUpdated = new Date().toISOString();
    return true;
  }
}

export class Match {
  constructor(match = []) {
    if (Array.isArray(match)) {
      [this.homeTeam, this.awayTeam, this.matchDate, this.score] = match;
    } else {
      this.matchId = match.matchId || match.id || null;
      this.homeTeam = match.homeTeam || "";
      this.awayTeam = match.awayTeam || "";
      this.matchDate = match.matchDate || match.date || "";
      this.score = match.score || "";
      this.competition = match.competition || "";
    }
  }

  getDetails() {
    const teams = [this.homeTeam, this.awayTeam].filter(Boolean).join(" · ");
    const result = [this.matchDate, this.score].filter(Boolean).join(" · ");
    return [teams, result].filter(Boolean).join(" — ");
  }
}

export class Achievement {
  constructor(achievement = []) {
    if (Array.isArray(achievement)) {
      [this.title, this.dateAwarded] = achievement;
    } else {
      this.achievementId = achievement.achievementId || achievement.id || null;
      this.title = achievement.title || "";
      this.dateAwarded = achievement.dateAwarded || achievement.date || "";
      this.description = achievement.description || "";
    }
  }

  getDetails() {
    return [this.title, this.dateAwarded].filter(Boolean).join(" · ");
  }
}

export class PlayerRecords {
  constructor(database) {
    this.database = database;
  }

  getStatistics(playerId) {
    const player = this.database.players.find(item => String(item.id) === String(playerId));
    if (!player || [player.apps, player.goals, player.assists].every(value => value == null)) return [];
    return [new PerformanceStatistic({
      statisticId: player.statisticId,
      appearances: player.apps,
      goals: player.goals,
      assists: player.assists,
      sourceName: player.statisticSource,
      lastUpdated: player.statisticsUpdatedAt
    })];
  }

  getRecentMatches(playerId, limit = 5) {
    const player = this.database.players.find(item => String(item.id) === String(playerId));
    return player ? (player.matches || []).slice(0, limit).map(match => new Match(match)) : [];
  }

  getAchievements(playerId) {
    const player = this.database.players.find(item => String(item.id) === String(playerId));
    return player ? (player.achievements || []).map(achievement => new Achievement(achievement)) : [];
  }
}
