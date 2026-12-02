import { EVENT } from "./config.js";
import { TOTAL_ROUNDS } from "./content.js";
import {
  LETTERS,
  characterInfo,
  escapeHtml as esc,
  formTeams,
  members,
  optionOrder,
  phaseMsFor,
  phaseRemainingMs,
  rankTeams,
  rk,
  roundDef,
  scoreRound,
  teamCharacterKey,
  teamColor,
  teamFullyVoted,
} from "./game.js";
import { DELETE, SERVER_TIME, createStore } from "./store.js";

const $ = (id) => document.getElementById(id);
const PRESETS = ["👥 Find your teammates and stand together!", "🗣️ Discuss before you vote!", "🔍 Collaboration round: who has a clue?", "⭐ Look at the big screen!"];

let game = null;
let teams = [];
let players = [];
let contacts = {};
let unsubs = [];
let busy = false;
let lastControls = "";
let lastRoundCard = "";

const store = await createStore();
$("modeNote").innerHTML =
  store.mode === "local"
    ? "⚠️ <b>Local demo mode</b>: Firebase isn't configured, so data lives only in this browser. Open the player app in other tabs to simulate phones."
    : "Connected to Firebase.";

function startSync(user) {
  unsubs.forEach((u) => u());
  unsubs = [];
  $("login").classList.toggle("hidden", !!user);
  $("panel").classList.toggle("hidden", !user);
  if (!user) return;
  unsubs.push(
    store.onDoc("game/state", (g) => {
      if (!g) store.set("game/state", { status: "lobby", round: 0, phase: null, paused: false, message: null });
      game = g || { status: "lobby", round: 0 };
      render();
    })
  );
  unsubs.push(store.onCollection("teams", (t) => ((teams = t), render())));
  unsubs.push(store.onCollection("players", (p) => ((players = p), render())));
  unsubs.push(store.onCollection("contacts", (c) => ((contacts = Object.fromEntries(c.map((x) => [x.id, x]))), render())));
}

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErr").textContent = "";
  try {
    await store.adminSignIn($("email").value, $("pw").value);
  } catch (ex) {
    $("loginErr").textContent = "Sign-in failed: " + ex.message;
  }
});
$("signout").onclick = () => store.adminSignOut();

const guarded = (fn) => async () => {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (ex) {
    console.error(ex);
    alert("Action failed: " + ex.message);
  } finally {
    busy = false;
  }
};

/* ---------------- Game flow ---------------- */

async function doFormTeams() {
  const ps = await store.getCollection("players");
  if (!ps.length) return alert("No one has registered yet.");
  const planned = formTeams(ps);
  const keep = new Set(planned.map((t) => t.id));
  const ops = [];
  for (const t of await store.getCollection("teams")) if (!keep.has(t.id)) ops.push({ op: "delete", path: `teams/${t.id}` });
  for (const t of planned) {
    ops.push({
      op: "set",
      path: `teams/${t.id}`,
      data: { name: t.name, colorIdx: t.colorIdx, members: t.members, distance: 0, results: {}, votes: {}, giftRound: null, rank: null, teamCount: planned.length, lastGained: null },
    });
    for (const uid of Object.keys(t.members)) ops.push({ op: "update", path: `players/${uid}`, data: { teamId: t.id } });
  }
  await store.batch(ops);
  await store.set("game/state", { status: "teams", round: 0, phase: null, paused: false }, true);
}

async function openRound(round) {
  const def = roundDef(round);
  if (def.type === "collaboration") {
    const ops = [];
    for (const t of await store.getCollection("teams")) {
      const uids = Object.keys(t.members || {}).sort(() => Math.random() - 0.5);
      if (!uids.length) continue;
      const holders = uids.length === 1 ? [uids[0]] : uids.slice(0, 2);
      const texts = holders.length === 1 ? [def.clues.join("\n")] : def.clues;
      holders.forEach((uid, i) => ops.push({ op: "set", path: `secrets/${uid}`, data: { clue: { round, text: texts[i] } } }));
    }
    await store.batch(ops);
  }
  await store.set("game/state", { status: "playing", round, phase: "question", phaseStartedAt: SERVER_TIME, phaseMs: phaseMsFor(round), paused: false }, true);
}

async function closeQuestion() {
  const round = game.round;
  const timing = { phaseStartedAt: game.phaseStartedAt, phaseMs: game.phaseMs };
  const patch = await store.transact("game/state", (g) =>
    g && g.status === "playing" && g.round === round && g.phase === "question"
      ? { phase: "reveal", phaseStartedAt: SERVER_TIME, phaseMs: EVENT.revealSeconds * 1000, paused: false }
      : null
  );
  if (!patch) return;
  const fresh = await store.getCollection("teams");
  const scored = fresh.map((t) => {
    const res = scoreRound(t, round, timing);
    const results = { ...(t.results || {}), [rk(round)]: res };
    const distance = Math.max(0, Object.values(results).reduce((s, r) => s + (r.gained || 0), 0));
    return { t, res, distance };
  });
  const ranked = rankTeams(scored.map((s) => ({ id: s.t.id, name: s.t.name, distance: s.distance })));
  const rankOf = Object.fromEntries(ranked.map((t, i) => [t.id, i + 1]));
  await store.batch(
    scored.map((s) => ({
      op: "update",
      path: `teams/${s.t.id}`,
      data: { [`results.${rk(round)}`]: s.res, distance: s.distance, lastGained: s.res.gained, rank: rankOf[s.t.id], teamCount: scored.length },
    }))
  );
}

async function nextRound() {
  const round = game.round;
  if (round >= TOTAL_ROUNDS) {
    await store.set("game/state", { status: "finale", phase: null, paused: false, finaleAt: SERVER_TIME }, true);
  } else {
    await openRound(round + 1);
  }
}

async function advance() {
  if (game.status === "teams") return openRound(1);
  if (game.status !== "playing") return;
  if (game.phase === "question") return closeQuestion();
  return nextRound();
}

async function togglePause() {
  if (game.paused) await store.set("game/state", { paused: false, phaseStartedAt: SERVER_TIME, phaseMs: game.pausedRemainingMs || 5000 }, true);
  else await store.set("game/state", { paused: true, pausedRemainingMs: phaseRemainingMs(game) }, true);
}

async function resetGame(all) {
  const ops = [];
  for (const t of await store.getCollection("teams")) ops.push({ op: "delete", path: `teams/${t.id}` });
  for (const s of await store.getCollection("secrets")) ops.push({ op: "delete", path: `secrets/${s.id}` });
  for (const p of await store.getCollection("players")) ops.push(all ? { op: "delete", path: `players/${p.id}` } : { op: "update", path: `players/${p.id}`, data: { teamId: null } });
  if (all) for (const c of await store.getCollection("contacts")) ops.push({ op: "delete", path: `contacts/${c.id}` });
  await store.batch(ops);
  await store.set("game/state", { status: "lobby", round: 0, phase: null, paused: false, message: null });
}

// The game clock: closes voting when time is up (or every team has voted) and moves between rounds.
setInterval(() => {
  if (!game || game.status !== "playing" || game.paused || busy || !$("auto").checked) return;
  const left = phaseRemainingMs(game);
  const allVoted = game.phase === "question" && teams.length && teams.every((t) => teamFullyVoted(t, game.round));
  const elapsed = (game.phaseMs || 0) - left;
  if (left <= 0 || (allVoted && elapsed > 3000)) guarded(advance)();
}, 400);
setInterval(updateTimer, 250);

/* ---------------- Rendering ---------------- */

const send = (text) => store.set("game/state", { message: text ? { text, at: Date.now() } : null }, true);
$("sendMsg").onclick = guarded(() => send($("msg").value.trim()));
$("clearMsg").onclick = guarded(() => send(null));
$("presets").innerHTML = PRESETS.map((p, i) => `<button class="small" data-p="${i}">${esc(p)}</button>`).join("");
$("presets").querySelectorAll("button").forEach((b) => (b.onclick = guarded(() => send(PRESETS[b.dataset.p]))));
$("resetGame").onclick = guarded(async () => {
  if (confirm("Reset the game? Teams and scores are deleted; registrations are kept.")) await resetGame(false);
});
$("resetAll").onclick = guarded(async () => {
  if (confirm("Delete EVERYTHING including registrations?")) await resetGame(true);
});
$("teams").addEventListener(
  "click",
  guarded(async (e) => {
    const b = e.target.closest("button[data-uid]");
    if (!b || !confirm("Remove this member from the team?")) return;
    await store.update(`teams/${b.dataset.team}`, { [`members.${b.dataset.uid}`]: DELETE });
  })
);

function controlButtons() {
  const s = game.status;
  const btn = (id, label, cls = "") => `<button id="${id}" class="${cls}">${label}</button>`;
  if (s === "lobby") return btn("form", `🎲 Form random teams (${players.length} registered)`, "primary");
  if (s === "teams") return btn("start", "▶ Start Round 1", "primary") + btn("form", "🔀 Re-shuffle teams");
  if (s === "playing")
    return (
      btn("next", game.phase === "question" ? "⏭ Close voting now" : game.round >= TOTAL_ROUNDS ? "⏭ Go to finale" : `⏭ Open round ${game.round + 1}`, "primary") +
      btn("pause", game.paused ? "▶ Resume" : "⏸ Pause") +
      btn("finale", "🏁 Jump to finale")
    );
  return btn("lobby", "↩ Back to lobby (keeps everything)");
}

function render() {
  if (!game) return;
  const s = game.status;
  $("status").textContent =
    s === "lobby"
      ? `📜 Registration open · ${players.length} registered`
      : s === "teams"
        ? `👥 Teams formed · ${teams.length} teams — players are finding each other`
        : s === "playing"
          ? `Round ${game.round}/${TOTAL_ROUNDS} · ${game.phase === "question" ? "🗳️ Voting" : "✨ Reveal"}${game.paused ? " · ⏸ Paused" : ""}`
          : "🌟 Finale — the Nativity";
  setControls();
  renderRoundCard();
  $("teamCount").textContent = teams.length;
  $("playerCount").textContent = players.length;
  $("teams").innerHTML = rankTeams(teams)
    .map((t, i) => {
      const ch = characterInfo(teamCharacterKey(t));
      const ms = members(t)
        .map((m) => `<span class="mchip">${esc(m.name)}${m.ready ? " ✅" : ""}<button data-team="${t.id}" data-uid="${esc(m.uid)}" title="Remove">×</button></span>`)
        .join("");
      const voted = s === "playing" && game.phase === "question" ? ` <span class="muted">(${Object.keys(t.votes?.[rk(game.round)] || {}).length}/${members(t).length} voted)</span>` : "";
      return `<tr>
        <td>${i + 1}</td>
        <td><span class="dot" style="background:${teamColor(t.colorIdx)}"></span> <b>${esc(t.name)}</b>${voted}</td>
        <td>${ms}</td>
        <td><b>${t.distance || 0} m</b></td>
        <td>${t.lastGained == null ? "–" : `${t.lastGained >= 0 ? "+" : ""}${t.lastGained} m`}</td>
        <td>${t.giftRound ? `R${t.giftRound}` : "–"}</td>
        <td>${ch ? `${ch.emoji} ${esc(ch.name)}` : "–"}</td>
      </tr>`;
    })
    .join("");
  const teamName = Object.fromEntries(teams.map((t) => [t.id, t.name]));
  $("players").innerHTML = [...players]
    .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
    .map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.company)}</td><td>${esc(contacts[p.id]?.phone || "")}</td><td>${esc(teamName[p.teamId] || "–")}</td></tr>`)
    .join("");
}

function setControls() {
  const html = controlButtons();
  if (html === lastControls) return;
  lastControls = html;
  $("controls").innerHTML = html;
  const on = (id, fn) => $(id) && ($(id).onclick = guarded(fn));
  on("form", async () => {
    if (game.status !== "teams" || confirm("Re-shuffle all teams?")) await doFormTeams();
  });
  on("start", () => openRound(1));
  on("next", advance);
  on("pause", togglePause);
  on("finale", async () => {
    if (confirm("Skip the remaining rounds and go to the finale?")) await store.set("game/state", { status: "finale", phase: null, paused: false }, true);
  });
  on("lobby", () => store.set("game/state", { status: "lobby", phase: null }, true));
}

function renderRoundCard() {
  const card = $("roundCard");
  if (game.status !== "playing") {
    card.classList.add("hidden");
    lastRoundCard = "";
    return;
  }
  const def = roundDef(game.round);
  const order = optionOrder(game.round);
  const fully = teams.filter((t) => teamFullyVoted(t, game.round)).length;
  const html = `
    <h3>Round ${game.round}: ${esc(def.title)} ${def.type === "collaboration" ? "· 🤝 Collaboration" : ""}</h3>
    <p style="font-size:1.1rem">${esc(def.prompt)}</p>
    <table><tbody>${order
      .map((o, pos) => {
        const opt = def.options[o];
        const pts = def.type === "collaboration" ? (o === def.answer ? `✅ +${def.m} m + speed` : "0 m") : `${opt.m} m`;
        return `<tr><td class="gold"><b>${LETTERS[pos]}</b></td><td>${esc(opt.text)}</td><td>${pts}</td></tr>`;
      })
      .join("")}</tbody></table>
    ${def.type === "collaboration" ? `<p class="muted">Clues: ${def.clues.map(esc).join(" · ")}</p>` : ""}
    <p class="muted">Teams fully voted: ${fully}/${teams.length}</p>
    <div class="reflection">${esc(def.reflection)}</div>`;
  if (html !== lastRoundCard) {
    card.innerHTML = html;
    lastRoundCard = html;
  }
  card.classList.remove("hidden");
}

function updateTimer() {
  const t = $("timer");
  if (!game || game.status !== "playing") return (t.textContent = "–");
  t.textContent = game.paused ? "⏸" : `${Math.ceil(phaseRemainingMs(game) / 1000)}s`;
}

store.onAuth(startSync);
