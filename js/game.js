import { EVENT, TEAM_NAMES } from "./config.js";
import { CHARACTERS, ROUNDS, TOTAL_ROUNDS } from "./content.js";

export const LETTERS = ["A", "B", "C", "D", "E"];
const TAG_ORDER = ["M", "J", "S", "K"];

export const rk = (round) => `r${round}`;
export const roundDef = (round) => ROUNDS[round - 1];

// Same shuffled option order on every phone for a given round (so the best answer isn't always "A").
export function optionOrder(round) {
  const n = roundDef(round).options.length;
  const order = [...Array(n).keys()];
  let seed = round * 9301 + 49297;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function phaseMsFor(round) {
  return (roundDef(round).type === "collaboration" ? EVENT.collaborationSeconds : EVENT.decisionSeconds) * 1000;
}

export function phaseRemainingMs(game, now = Date.now()) {
  if (game.paused) return game.pausedRemainingMs || 0;
  return Math.max(0, (game.phaseStartedAt || 0) + (game.phaseMs || 0) - now);
}

export function members(team) {
  return Object.entries(team?.members || {})
    .map(([uid, m]) => ({ uid, ...m }))
    .sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99) || (a.joinedAt || 0) - (b.joinedAt || 0));
}

export function roundVotes(team, round) {
  const votes = team?.votes?.[rk(round)] || {};
  const uids = Object.keys(team?.members || {});
  return Object.fromEntries(uids.filter((u) => votes[u]?.o != null).map((u) => [u, votes[u]]));
}

export function teamFullyVoted(team, round) {
  const n = Object.keys(team?.members || {}).length;
  return n > 0 && Object.keys(roundVotes(team, round)).length === n;
}

// Majority vote; ties broken at random. idx = -1 when nobody voted.
export function tally(team, round) {
  const votes = roundVotes(team, round);
  const total = Object.keys(team?.members || {}).length;
  const counts = {};
  let lastT = 0;
  for (const v of Object.values(votes)) {
    counts[v.o] = (counts[v.o] || 0) + 1;
    lastT = Math.max(lastT, v.t || 0);
  }
  const entries = Object.entries(counts);
  const voted = Object.keys(votes).length;
  if (!entries.length) return { idx: -1, voted, total, counts, lastT, tie: false, unanimous: false };
  const max = Math.max(...entries.map(([, c]) => c));
  const tied = entries.filter(([, c]) => c === max).map(([i]) => Number(i));
  const idx = tied[Math.floor(Math.random() * tied.length)];
  return { idx, voted, total, counts, lastT, tie: tied.length > 1, unanimous: voted === total && entries.length === 1, chosenVotes: max };
}

// Scores one team for one round. `game` supplies phaseStartedAt/phaseMs for the speed bonus.
export function scoreRound(team, round, game) {
  const def = roundDef(round);
  const t = tally(team, round);
  const gift = team.giftRound === round;
  let base = 0;
  let unity = 0;
  let speed = 0;
  let correct = null;
  if (def.type === "collaboration") {
    correct = t.idx === def.answer;
    base = correct ? def.m : 0;
    if (correct && t.voted === t.total && t.lastT) {
      const frac = 1 - (t.lastT - game.phaseStartedAt) / game.phaseMs;
      speed = Math.max(0, Math.min(EVENT.speedBonusMax, Math.round(EVENT.speedBonusMax * frac)));
    }
  } else {
    base = t.idx >= 0 ? def.options[t.idx].m : 0;
    unity = t.unanimous ? EVENT.unityBonus : 0;
  }
  const giftBonus = gift && base > 0 ? base : 0;
  return {
    idx: t.idx,
    voted: t.voted,
    total: t.total,
    chosenVotes: t.chosenVotes || 0,
    tie: t.tie,
    unanimous: t.unanimous,
    correct,
    base,
    giftBonus,
    unity,
    speed,
    gained: base + giftBonus + unity + speed,
  };
}

// Random teams of up to maxTeamSize (sizes differ by at most one).
export function formTeams(players) {
  const shuffled = [...players];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const nTeams = Math.max(1, Math.ceil(shuffled.length / EVENT.maxTeamSize));
  const names = [...TEAM_NAMES].sort(() => Math.random() - 0.5);
  const teams = Array.from({ length: nTeams }, (_, i) => ({
    id: `team${i + 1}`,
    name: `Team ${names[i] || i + 1}`,
    colorIdx: i,
    members: {},
  }));
  shuffled.forEach((p, i) => {
    const t = teams[i % nTeams];
    t.members[p.id] = { name: p.name, company: p.company || "", slot: Object.keys(t.members).length, ready: false, joinedAt: Date.now() };
  });
  return teams;
}

function pickCharacter(counts) {
  const max = Math.max(...Object.values(counts));
  if (max === 0) return null;
  return TAG_ORDER.find((t) => counts[t] === max);
}

export function teamCharacterKey(team) {
  const counts = { M: 0, J: 0, S: 0, K: 0 };
  for (let r = 1; r <= TOTAL_ROUNDS; r++) {
    const res = team.results?.[rk(r)];
    const tag = res && res.idx >= 0 ? roundDef(r).options[res.idx]?.tag : null;
    if (tag) counts[tag]++;
  }
  return pickCharacter(counts);
}

export function personalCharacterKey(team, uid) {
  const counts = { M: 0, J: 0, S: 0, K: 0 };
  for (let r = 1; r <= TOTAL_ROUNDS; r++) {
    const v = team.votes?.[rk(r)]?.[uid];
    const tag = v ? roundDef(r).options[v.o]?.tag : null;
    if (tag) counts[tag]++;
  }
  return pickCharacter(counts);
}

export const characterInfo = (key) => (key ? { key, ...CHARACTERS[key] } : null);

export function rankTeams(teams) {
  return [...teams].sort((a, b) => (b.distance || 0) - (a.distance || 0) || String(a.name).localeCompare(String(b.name)));
}

export const progressPct = (distance) => Math.max(0, Math.min(100, Math.round(((distance || 0) / EVENT.journeyLength) * 100)));

const TEAM_COLORS = ["#f4c430", "#e07a5f", "#81b29a", "#9b8ec4", "#5fa8d3", "#f2a541", "#d16ba5", "#7bc950", "#e9c46a", "#4ecdc4"];
export const teamColor = (idx) => TEAM_COLORS[(idx || 0) % TEAM_COLORS.length];

// Stable per-person look for the walking characters.
const TUNICS = ["#b5543c", "#4f8a8b", "#b8963e", "#7b6aa8", "#6f9a54", "#c06c84", "#3d6fa8"];
const SKINS = ["#e8b48a", "#c68b59", "#8d5a3b", "#f1c9a5", "#a86b42"];
const HAIRS = ["#3b2a20", "#1f1a17", "#6b4423", "#2d2d2d", "#8a5a2b"];
export function appearance(uid, slot = 0) {
  let h = 0;
  for (const ch of String(uid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { tunic: TUNICS[slot % TUNICS.length], skin: SKINS[h % SKINS.length], hair: HAIRS[(h >> 3) % HAIRS.length], long: (h >> 5) % 3 === 0 };
}

export function formatDuration(ms) {
  if (ms == null || !isFinite(ms) || ms < 0) return "–";
  const s = Math.ceil(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}s`;
}

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
