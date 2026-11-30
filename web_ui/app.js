import { AfrifootDatabase } from "../database/AfrifootDatabase.js";
import { PlayerCatalog } from "../player_catalog/PlayerCatalog.js";
import { Player, PlayerProfile } from "../player_profile/PlayerProfile.js";
import { PlayerRecords } from "../player_records/PlayerRecords.js";
import { StatisticsReview } from "../statistics_review/StatisticsReview.js";

const catalog = new PlayerCatalog(AfrifootDatabase);
const records = new PlayerRecords(AfrifootDatabase);
const profile = new PlayerProfile(AfrifootDatabase, records);
const review = new StatisticsReview(AfrifootDatabase);

const grid = document.getElementById("playerGrid");
const searchInput = document.getElementById("searchInput");
const clearSearch = document.getElementById("clearSearch");
const filterPills = document.getElementById("filterPills");
const sortSelect = document.getElementById("sortSelect");
const emptyState = document.getElementById("emptyState");
const resultsLine = document.getElementById("resultsLine");
let activePosition = "All";
let externalPlayers = [];
let searchError = "";
let searchTimer;
let searchRequest = 0;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function playerImage(player) {
  const photo = player.photo || "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=900&q=85";
  try {
    return new URL(photo, window.location.href).protocol === "https:" ? photo : "";
  } catch {
    return "";
  }
}

function profileSource(player) {
  const sportsDb = player.thesportsdbPlayerId ? "TheSportsDB" : "Supabase";
  if (!player.wikipediaUrl) return escapeHtml(sportsDb);

  try {
    const url = new URL(player.wikipediaUrl);
    if (url.protocol !== "https:" || url.hostname !== "en.wikipedia.org") {
      return escapeHtml(sportsDb);
    }
    return `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">Wikipedia</a> · ${escapeHtml(sportsDb)}`;
  } catch {
    return escapeHtml(sportsDb);
  }
}

function renderPlayers() {
  const visible = catalog.searchPlayers(searchInput.value, activePosition, sortSelect.value, externalPlayers);

  grid.innerHTML = visible.map(player => `
    <button class="player-card" data-id="${escapeHtml(player.id)}" aria-label="View ${escapeHtml(player.name)} profile">
      <div class="card-photo">
        <img src="${escapeHtml(playerImage(player))}" alt="${escapeHtml(player.name)}" loading="lazy">
        <span class="country-tag">${escapeHtml(player.flag)}</span>
        <span class="position-tag">${escapeHtml(player.position)}</span>
      </div>
      <div class="card-body">
        <div class="card-name-row">
          <div class="card-name">${escapeHtml(player.name)}</div>
          <span class="rating">${escapeHtml(player.rating ?? "—")} Rating</span>
        </div>
        <div class="card-meta"><span>${escapeHtml(player.country)}</span><span>•</span><span>${escapeHtml(player.club)}</span></div>
        <div class="card-stats">
          <div class="card-stat"><strong>${escapeHtml(player.apps ?? "—")}</strong><span>Appearances</span></div>
          <div class="card-stat"><strong>${escapeHtml(player.goals ?? "—")}</strong><span>Goals</span></div>
          <div class="card-stat"><strong>${escapeHtml(player.assists ?? "—")}</strong><span>Assists</span></div>
        </div>
      </div>
    </button>
  `).join("");

  grid.hidden = visible.length === 0;
  emptyState.hidden = visible.length !== 0;
  const term = searchInput.value.trim();
  const hasQuery = term.length > 0;
  document.getElementById("playerCount").textContent = String(
    hasQuery ? visible.length : AfrifootDatabase.players.length
  );
  emptyState.querySelector("h3").textContent = hasQuery
    ? "No players found"
    : AfrifootDatabase.players.length
      ? "No players match this filter"
      : "Search for players";
  emptyState.querySelector("p").textContent = hasQuery
    ? "Try another player name."
    : AfrifootDatabase.players.length
      ? "Choose another position filter."
      : "Search an African player’s name to load live profile information.";
  document.getElementById("resetSearch").hidden = !hasQuery;
  resultsLine.textContent = searchError
    ? `${searchError}${term ? ` · Showing saved player records for “${term}”` : ""}`
    : term
    ? `${visible.length} result${visible.length === 1 ? "" : "s"} for “${term}”`
    : activePosition === "All"
      ? AfrifootDatabase.players.length
        ? "Players saved in Supabase"
        : "Search by name to find African players"
      : `${activePosition} players`;
  clearSearch.classList.toggle("visible", term.length > 0);

  document.querySelectorAll(".player-card").forEach(card =>
    card.addEventListener("click", () => openProfile(card.dataset.id))
  );
}

function updateSearch() {
  const request = ++searchRequest;
  clearTimeout(searchTimer);
  externalPlayers = [];
  searchError = "";
  renderPlayers();

  const term = searchInput.value.trim();
  if (term.length < 2) return;

  searchTimer = setTimeout(async () => {
    try {
      const results = await catalog.searchTheSportsDB(term);
      if (request !== searchRequest) return;
      externalPlayers = results;
    } catch (error) {
      if (request !== searchRequest) return;
      searchError = error.message;
      if (error.retryAfterSeconds) {
        searchError += ` (try again in ${error.retryAfterSeconds} seconds)`;
      }
    }
    renderPlayers();
  }, 700);
}

function openProfile(playerId) {
  const searchResult = externalPlayers.find(item => String(item.id) === String(playerId));
  const player = searchResult
    ? new Player(searchResult, records)
    : profile.getProfile(playerId);
  if (!player) return;

  const playerProfile = player.getProfile();
  const statistics = player.getStatistics()[0] || {
    appearances: null,
    goals: null,
    assists: null,
    getSummary: () => "Performance statistics are not available."
  };
  const recentMatches = player.getRecentMatches(5);
  const achievements = player.getAchievements();

  document.getElementById("profileContent").innerHTML = `
    <div class="profile-hero">
      <img src="${escapeHtml(playerImage(player))}" alt="${escapeHtml(player.name)}">
      <div class="profile-identity">
        <div>
          <span class="eyebrow">${escapeHtml(player.flag)} ${escapeHtml(playerProfile.nationality.toUpperCase())}</span>
          <h2 id="profileName">${escapeHtml(playerProfile.name)}</h2>
          <p>${escapeHtml(player.position)} · ${escapeHtml(player.club)}</p>
        </div>
        <div class="profile-rating">${escapeHtml(player.rating ?? "—")}</div>
      </div>
    </div>
    <div class="profile-body">
      <div class="profile-summary">
        <div><strong>${escapeHtml(player.age ?? "—")}</strong><span>Age</span></div>
        <div><strong>${escapeHtml(statistics.appearances ?? "—")}</strong><span>Appearances</span></div>
        <div><strong>${escapeHtml(statistics.goals ?? "—")}</strong><span>Goals</span></div>
        <div><strong>${escapeHtml(statistics.assists ?? "—")}</strong><span>Assists</span></div>
      </div>
      <div class="profile-tabs" role="tablist">
        <button class="profile-tab active" data-tab="overview">Overview</button>
        <button class="profile-tab" data-tab="stats">Statistics</button>
        <button class="profile-tab" data-tab="matches">Recent matches</button>
        <button class="profile-tab" data-tab="achievements">Achievements</button>
      </div>
      <div class="tab-panel" id="overview">
        <div class="info-grid">
          <div class="info-item"><span>Nationality</span><strong>${escapeHtml(playerProfile.nationality)}</strong></div>
          <div class="info-item"><span>Club</span><strong>${escapeHtml(player.club)}</strong></div>
          <div class="info-item"><span>Position</span><strong>${escapeHtml(playerProfile.position)}</strong></div>
          <div class="info-item"><span>Profile source</span><strong>${profileSource(player)}</strong></div>
        </div>
        <p style="color:var(--muted);line-height:1.6">${escapeHtml(playerProfile.biography)}</p>
      </div>
      <div class="tab-panel hidden" id="stats">
        <div class="profile-summary">
          <div><strong>${escapeHtml(statistics.goals ?? "—")}</strong><span>Goals</span></div>
          <div><strong>${escapeHtml(statistics.assists ?? "—")}</strong><span>Assists</span></div>
          <div><strong>${escapeHtml(statistics.appearances ?? "—")}</strong><span>Appearances</span></div>
          <div><strong>${statistics.appearances ? escapeHtml((statistics.goals / statistics.appearances).toFixed(2)) : "—"}</strong><span>Goals / app</span></div>
        </div>
        <p style="color:var(--muted);line-height:1.6">${escapeHtml(statistics.getSummary())}</p>
      </div>
      <div class="tab-panel hidden" id="matches">
        <div class="record-list">${recentMatches.map(match => `
          <div class="record-row">
            <div><strong>${escapeHtml(match.getDetails())}</strong><small>Recent match</small></div>
          </div>`).join("")}</div>
      </div>
      <div class="tab-panel hidden" id="achievements">
        ${achievements.map((achievement, index) => `
          <div class="achievement">
            <span class="achievement-badge">${index % 2 ? "★" : "♛"}</span>
            <div><strong>${escapeHtml(achievement.getDetails())}</strong></div>
          </div>`).join("")}
      </div>
    </div>`;

  const drawer = document.getElementById("profileDrawer");
  drawer.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  document.querySelectorAll(".profile-tab").forEach(tab => tab.addEventListener("click", () => {
    document.querySelectorAll(".profile-tab").forEach(item => item.classList.remove("active"));
    tab.classList.add("active");
    document.querySelectorAll(".tab-panel").forEach(panel => panel.classList.add("hidden"));
    document.getElementById(tab.dataset.tab).classList.remove("hidden");
  }));
}

function closeProfile() {
  document.getElementById("profileDrawer").classList.remove("open");
  document.getElementById("profileDrawer").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

searchInput.addEventListener("input", updateSearch);
clearSearch.addEventListener("click", () => {
  searchInput.value = "";
  updateSearch();
  searchInput.focus();
});

document.getElementById("resetSearch").addEventListener("click", () => {
  activePosition = "All";
  searchInput.value = "";
  document.querySelectorAll(".filter-pill").forEach(pill =>
    pill.classList.toggle("active", pill.dataset.position === "All")
  );
  updateSearch();
});

filterPills.addEventListener("click", event => {
  const pill = event.target.closest(".filter-pill");
  if (!pill) return;
  activePosition = pill.dataset.position;
  document.querySelectorAll(".filter-pill").forEach(item =>
    item.classList.toggle("active", item === pill)
  );
  renderPlayers();
});

sortSelect.addEventListener("change", renderPlayers);
document.getElementById("closeDrawer").addEventListener("click", closeProfile);
document.getElementById("drawerBackdrop").addEventListener("click", closeProfile);

const submitModal = document.getElementById("submitModal");
function openSubmit() {
  submitModal.classList.add("open");
  submitModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closeSubmit() {
  submitModal.classList.remove("open");
  submitModal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

document.getElementById("openSubmit").addEventListener("click", openSubmit);
document.getElementById("closeModal").addEventListener("click", closeSubmit);
document.getElementById("modalBackdrop").addEventListener("click", closeSubmit);
document.getElementById("playerNames").innerHTML =
  AfrifootDatabase.players.map(player => `<option value="${player.name}"></option>`).join("");

document.getElementById("submissionForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(event.target);
  try {
    await review.submit({
      player: form.get("player"),
      opponent: form.get("opponent"),
      matchDate: form.get("date"),
      competition: form.get("competition"),
      goals: Number(form.get("goals")),
      assists: Number(form.get("assists")),
      evidenceUrl: form.get("evidence")
    });
    closeSubmit();
    event.target.reset();
    const toast = document.getElementById("toast");
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 4200);
  } catch (error) {
    console.error("Submission failed", error);
    alert("Submission could not be saved. Check the Supabase table and row policies.");
  }
});

document.getElementById("themeToggle").addEventListener("click", () =>
  document.body.classList.toggle("dark")
);
document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => {
  document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
  link.classList.add("active");
  if (link.dataset.view === "players") document.getElementById("playersSection").scrollIntoView();
  if (link.dataset.view === "discover") window.scrollTo({ top: 0, behavior: "smooth" });
  if (link.dataset.view === "leagues") document.getElementById("searchInput").focus();
}));
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeProfile();
    closeSubmit();
  }
});

document.getElementById("playerNames").innerHTML =
  AfrifootDatabase.players.map(player => `<option value="${player.name}"></option>`).join("");
renderPlayers();

AfrifootDatabase.initialize().then(() => {
  document.getElementById("playerNames").innerHTML =
    AfrifootDatabase.players.map(player => `<option value="${player.name}"></option>`).join("");
  document.getElementById("playerCount").textContent = AfrifootDatabase.players.length;
  renderPlayers();
});
