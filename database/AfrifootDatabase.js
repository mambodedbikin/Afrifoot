import { isAfricanPlayer } from "../player_catalog/africanCountries.js";

export const players = [];

export const AfrifootDatabase = {
  players,
  submissions: [],
  supabase: null,

  async initialize() {
    try {
      const configResponse = await fetch("/api/config");
      if (!configResponse.ok) return this;
      const config = await configResponse.json();
      if (!config.supabaseUrl || !config.supabaseKey) return this;

      const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
      this.supabase = createClient(config.supabaseUrl, config.supabaseKey);
      const { data, error } = await this.supabase
        .from("players")
        .select("*")
        .order("name");

      if (!error && data) {
        this.players = data.map((row) => ({
          id: row.id,
          thesportsdbPlayerId: row.thesportsdb_player_id,
          name: row.name,
          country: row.country,
          flag: row.flag,
          position: row.position,
          club: row.club,
          age: row.age,
          nationality: row.nationality,
          rating: row.rating,
          apps: row.appearances,
          goals: row.goals,
          assists: row.assists,
          bio: row.bio,
          photo: row.photo_url,
          matches: row.recent_matches || [],
          achievements: row.achievements || []
        })).filter(isAfricanPlayer);
      }
    } catch (error) {
      console.warn("Supabase unavailable; player directory will use live searches only.", error);
    }
    return this;
  },

  async createSubmission(submission) {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from("stat_submissions")
        .insert({
          player_name: submission.player,
          opponent: submission.opponent,
          match_date: submission.matchDate,
          competition: submission.competition,
          goals: submission.goals,
          assists: submission.assists,
          evidence_url: submission.evidenceUrl,
          status: "Pending"
        })
        .select()
        .single();

      if (error) throw error;
      this.submissions.push(data);
      return data;
    }

    const record = {
      submissionId: this.submissions.length + 1,
      status: "Pending",
      submittedAt: new Date().toISOString(),
      ...submission
    };
    this.submissions.push(record);
    return record;
  }
};
