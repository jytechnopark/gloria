import { EVENT } from "./config.js";
import { CHARACTERS, TOTAL_ROUNDS } from "./content.js";
import {
  LETTERS,
  escapeHtml as esc,
  members,
  optionOrder,
  phaseRemainingMs,
  progressPct,
  rankTeams,
  roundDef,
  teamCharacterKey,
  teamColor,
  teamFullyVoted,
} from "./game.js";
import { createScene } from "./scene.js";
import { createStore } from "./store.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
let game = null;
let teams = [];
let players = [];
let view = null;
let finaleScene = null;
const joinUrl = new URL("index.html", location.href).href;

const store = await createStore();
store.onDoc("game/state", (g) => ((game = g || { status: "lobby" }), render()));
store.onCollection("teams", (t) => ((teams = t), render()));
store.onCollection("players", (p) => ((players = p), render()));
setInterval(updateTimer, 250);

function qrSvg() {
  if (!window.qrcode) return "";
  const qr = window.qrcode(0, "M");
  qr.addData(joinUrl);
  qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
}

function setView(name, html, after) {
  if (view !== name) {
    view = name;
    stage.innerHTML = html;
    after?.();
  }
}

function render() {
  if (!game) return;
  const s = game.status;
  const banner = $("banner");
  banner.classList.toggle("hidden", !game.message?.text);
  banner.textContent = game.message?.text ? `📣 ${game.message.text}` : "";
  $("statusLbl").textContent =
    s === "lobby" ? "Registration open" : s === "teams" ? "Find your team!" : s === "playing" ? `Round ${game.round}/${TOTAL_ROUNDS} · ${game.phase === "question" ? (roundDef(game.round).type === "collaboration" ? "🤝 Collaboration" : "🗳️ Discussion") : "✨ Reveal"}` : "✨ The Nativity";
  if (s === "lobby") renderLobby();
  else if (s === "teams") renderTeams();
  else if (s === "playing") renderPlaying();
  else renderFinale();
  updateTimer();
}

function renderLobby() {
  setView(
    "lobby",
    `<div class="proj-card lobby-grid" style="align-self:center">
      <div class="qr">${qrSvg()}</div>
      <div>
        <h2 style="font-size:2.4rem">📱 Scan to join the journey</h2>
        <p style="font-size:1.3rem;color:#cfd6e4">Register with your name and company. You'll be placed at random in a team of ${EVENT.maxTeamSize - 1}–${EVENT.maxTeamSize}.</p>
        <p class="muted" style="font-family:monospace;font-size:1.05rem">${esc(joinUrl)}</p>
        <h3 class="gold" style="font-size:1.6rem;margin-top:1.4rem" id="regCount"></h3>
        <div class="chips" id="recent"></div>
      </div>
    </div>`
  );
  $("regCount").textContent = `${players.length} traveller${players.length === 1 ? "" : "s"} registered`;
  $("recent").innerHTML = [...players]
    .sort((a, b) => (b.joinedAt || 0) - (a.joinedAt || 0))
    .slice(0, 40)
    .map((p) => `<span class="chip">${esc(p.name)} <span class="muted">· ${esc(p.company)}</span></span>`)
    .join("");
}

function renderTeams() {
  setView("teams", `<div class="team-grid" id="grid"></div>`);
  $("grid").innerHTML = [...teams]
    .sort((a, b) => (a.colorIdx || 0) - (b.colorIdx || 0))
    .map((t) => {
      const ms = members(t);
      const ready = ms.filter((m) => m.ready).length;
      return `<div class="team-card" style="border-top-color:${teamColor(t.colorIdx)}">
        <h4>${esc(t.name)} <span class="muted" style="font-weight:500;font-size:.85rem">${ready}/${ms.length} together</span></h4>
        <div>${ms.map((m) => `${m.ready ? "✅" : "•"} ${esc(m.name)} <span class="muted">· ${esc(m.company || "")}</span>`).join("<br/>")}</div>
      </div>`;
    })
    .join("");
}

function renderPlaying() {
  setView(
    "playing",
    `<div class="proj-body">
      <div class="proj-card race">
        <h3>🐪 The road to Bethlehem · ${EVENT.journeyLength} m</h3>
        <div class="race-lanes" id="lanes"></div>
        <div class="race-goal"><div class="goal-star">✦</div>🛖<small>Bethlehem</small></div>
      </div>
      <div class="side">
        <div class="proj-card q-card" id="qcard"></div>
        <div class="proj-card"><h3>🏆 Standings</h3><ol class="rank-list" id="ranks"></ol></div>
      </div>
    </div>`
  );
  const lanes = $("lanes");
  const sorted = [...teams].sort((a, b) => (a.colorIdx || 0) - (b.colorIdx || 0));
  const compact = sorted.length > 18;
  // Reuse lane elements so runners glide instead of jumping.
  const existing = new Map([...lanes.children].map((el) => [el.dataset.id, el]));
  sorted.forEach((t) => {
    let lane = existing.get(t.id);
    if (!lane) {
      lane = document.createElement("div");
      lane.className = "lane";
      lane.dataset.id = t.id;
      lane.innerHTML = `<div class="runner" style="left:0%"><svg class="mini" viewBox="0 0 24 32"><circle cx="12" cy="6" r="4.5" fill="#e8b48a"/><rect x="6.5" y="11" width="11" height="12" rx="3.5"/><rect class="ml" x="8" y="21" width="3.2" height="10" rx="1.4"/><rect class="mr" x="12.8" y="21" width="3.2" height="10" rx="1.4"/></svg><span class="flag"></span><span class="dist"></span></div>`;
      lanes.appendChild(lane);
    }
    existing.delete(t.id);
    const pct = progressPct(t.distance);
    const runner = lane.querySelector(".runner");
    if (runner.dataset.pct !== String(pct)) {
      if (runner.dataset.pct !== undefined) {
        lane.classList.add("walking");
        clearTimeout(lane._walk);
        lane._walk = setTimeout(() => lane.classList.remove("walking"), 2500);
      }
      runner.dataset.pct = String(pct);
    }
    runner.style.left = `${pct}%`;
    runner.style.transform = `translateX(-${pct}%)`;
    runner.querySelector(".mini").style.fill = teamColor(t.colorIdx);
    const flag = lane.querySelector(".flag");
    flag.textContent = t.name.replace(/^Team /, "");
    flag.style.background = teamColor(t.colorIdx);
    flag.style.fontSize = compact ? ".72rem" : "";
    const voted = game.phase === "question" && teamFullyVoted(t, game.round) ? " ✓" : "";
    lane.querySelector(".dist").textContent = `${t.distance || 0} m${voted}`;
  });
  existing.forEach((el) => el.remove());

  const def = roundDef(game.round);
  if (game.phase === "question") {
    const order = optionOrder(game.round);
    const done = teams.filter((t) => teamFullyVoted(t, game.round)).length;
    setHTMLIf(
      $("qcard"),
      `<h3>Round ${game.round} · ${esc(def.title)}${def.type === "collaboration" ? " 🤝" : ""}</h3>
       <p class="question">${esc(def.prompt)}</p>
       <div class="options">${order.map((o, pos) => `<div class="option"><span class="letter">${LETTERS[pos]}</span><span class="txt">${esc(def.options[o].text)}</span></div>`).join("")}</div>
       <p class="muted" style="margin-bottom:0">${done} of ${teams.length} teams have voted${def.type === "collaboration" ? " · fast correct answers earn bonus metres" : ""}</p>`
    );
  } else {
    const movers = [...teams].sort((a, b) => (b.lastGained ?? -999) - (a.lastGained ?? -999)).slice(0, 5);
    setHTMLIf(
      $("qcard"),
      `<h3>Round ${game.round} · Top movers</h3>
       <ol class="rank-list">${movers.map((t, i) => `<li><span class="pos">${i + 1}</span><span class="nm">${esc(t.name)}</span><span class="val gold">${t.lastGained == null ? "…" : `${t.lastGained >= 0 ? "+" : ""}${t.lastGained} m`}</span></li>`).join("")}</ol>
       <div class="reflection">${esc(def.reflection)}</div>`
    );
  }
  $("ranks").innerHTML = rankTeams(teams)
    .slice(0, 8)
    .map((t, i) => `<li><span class="pos">${i + 1}</span><span class="dot" style="background:${teamColor(t.colorIdx)}"></span><span class="nm">${esc(t.name)}</span><span class="val">${t.distance || 0} m</span></li>`)
    .join("");
}

function setHTMLIf(el, html) {
  if (el && el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
}

function renderFinale() {
  setView(
    "finale",
    `<div class="finale-stage">
      <div class="scene-wrap"><div id="finaleScene" style="height:100%"></div></div>
      <div>
        <h2 style="font-size:2.2rem">✨ Every team has reached Bethlehem</h2>
        <div class="podium" id="podium"></div>
        <div class="proj-card"><h3>Teams travelled like…</h3><div id="chars" style="display:grid;grid-template-columns:1fr 1fr;gap:.5rem;font-size:1.15rem"></div></div>
        <p class="tagline" style="font-size:1.5rem;text-align:center">One Star. Many Teams. One Destination. 🌟</p>
      </div>
    </div>`,
    () => (finaleScene = createScene($("finaleScene")))
  );
  const ranked = rankTeams(teams);
  const winner = ranked[0];
  finaleScene?.update({ members: winner ? members(winner) : [], me: null, progress: 1, finale: true });
  const p = (t, cls, medal) =>
    t ? `<div class="${cls}" style="border-top:4px solid ${teamColor(t.colorIdx)}"><b>${medal}</b>${esc(t.name)}<div class="gold" style="font-weight:800">${t.distance || 0} m</div></div>` : `<div class="${cls}"></div>`;
  setHTMLIf($("podium"), p(ranked[1], "p2", "🥈") + p(ranked[0], "p1", "🥇") + p(ranked[2], "p3", "🥉"));
  const counts = { M: 0, J: 0, S: 0, K: 0 };
  teams.forEach((t) => {
    const k = teamCharacterKey(t);
    if (k) counts[k]++;
  });
  setHTMLIf($("chars"), Object.entries(CHARACTERS).map(([k, c]) => `<div>${c.emoji} ${esc(c.name.replace(/^the /, ""))} <b class="gold">${counts[k]}</b></div>`).join(""));
}

function updateTimer() {
  const t = $("timer");
  const show = game?.status === "playing";
  t.classList.toggle("hidden", !show);
  if (show) t.textContent = game.paused ? "⏸" : `${Math.ceil(phaseRemainingMs(game) / 1000)}s`;
}
