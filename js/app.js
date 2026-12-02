import { EVENT } from "./config.js";
import { TOTAL_ROUNDS } from "./content.js";
import {
  LETTERS,
  appearance,
  characterInfo,
  escapeHtml as esc,
  members,
  optionOrder,
  personalCharacterKey,
  phaseRemainingMs,
  progressPct,
  rk,
  roundDef,
  roundVotes,
  teamCharacterKey,
} from "./game.js";
import { createScene } from "./scene.js";
import { SERVER_TIME, createStore } from "./store.js";

const $ = (id) => document.getElementById(id);
const panel = $("panel");
const scene = createScene($("scene"));

let store;
let uid;
let game = null;
let player = undefined; // undefined = loading, null = not registered
let team = null;
let secret = null;
let unsubTeam = null;
let watchedTeamId; // undefined until the player doc first loads
let teamLoaded = false;
let renderedKey = null;
let joining = false;

const setHTML = (el, html) => {
  if (el && el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
};
const dot = (m) => `<span class="dot" style="background:${appearance(m.uid, m.slot).tunic};color:#fff" title="${esc(m.name)}">${esc(m.name.slice(0, 1).toUpperCase())}</span>`;
const inTeam = () => !!(team && player?.teamId === team.id && team.members?.[uid]);

init().catch((err) => {
  console.error(err);
  panel.innerHTML = `<h2>Couldn't connect 😕</h2><p class="muted">${esc(err.message)}</p><button class="primary" onclick="location.reload()">Try again</button>`;
});

async function init() {
  store = await createStore({ anonymous: true });
  uid = store.uid;
  store.onDoc("game/state", (g) => {
    game = g || { status: "lobby" };
    render();
  });
  store.onDoc(`players/${uid}`, (p) => {
    player = p;
    watchTeam(p?.teamId || null);
    render();
  });
  store.onDoc(`secrets/${uid}`, (s) => {
    secret = s;
    render();
  });
  setInterval(render, 250);
}

function watchTeam(teamId) {
  if (teamId === watchedTeamId) return;
  unsubTeam?.();
  unsubTeam = null;
  team = null;
  teamLoaded = !teamId;
  watchedTeamId = teamId;
  if (teamId)
    unsubTeam = store.onDoc(`teams/${teamId}`, (t) => {
      team = t;
      teamLoaded = true;
      render();
    });
}

/* ---------------- View selection ---------------- */

function viewKey() {
  if (!game || player === undefined) return "loading";
  if (!player) return "register";
  if (!teamLoaded) return "loading";
  if (!inTeam()) return game.status === "teams" || game.status === "playing" ? "assigning" : "waiting";
  if (game.status === "finale") return "finale";
  if (game.status === "teams" || game.status === "lobby") return "gather";
  if (game.status === "playing") return `${game.phase === "reveal" ? "reveal" : "question"}:${game.round}`;
  return "gather";
}

function render() {
  if (!store) return;
  const key = viewKey();
  if (key === "assigning") maybeJoinSmallestTeam();
  renderHud();
  renderScene(key);
  if (key !== renderedKey) {
    renderedKey = key;
    if (key === "register") renderRegister();
    else if (key === "waiting") renderWaiting();
    else if (key === "assigning") panel.innerHTML = `<p class="center muted">Finding you a team…</p>`;
    else if (key === "gather") renderGather();
    else if (key.startsWith("question")) renderQuestion();
    else if (key.startsWith("reveal")) renderReveal();
    else if (key === "finale") renderFinale();
  }
  updateLive(key);
}

function renderHud() {
  const dist = team?.distance || 0;
  const finale = game?.status === "finale";
  const pct = finale ? 100 : progressPct(dist);
  $("teamName").textContent = inTeam() ? team.name : player ? player.name : "Welcome, traveller";
  $("roundLbl").textContent =
    game?.status === "playing" ? `Round ${game.round}/${TOTAL_ROUNDS}` : finale ? "Finale" : game?.status === "teams" ? "Get ready" : "";
  $("remaining").textContent = inTeam() ? `${finale ? 0 : Math.max(0, EVENT.journeyLength - dist)} m remaining` : "";
  $("pct").textContent = `${pct}%`;
  $("barFill").style.width = `${pct}%`;
  $("distLbl").textContent = inTeam() ? `${dist} m travelled` : "";
  setHTML($("rankLbl"), inTeam() && team.rank ? `<span class="rank-pill">Rank #${team.rank} of ${team.teamCount}</span>` : "");
  setHTML($("banner"), game?.message?.text ? `<div class="banner">📣 ${esc(game.message.text)}</div>` : "");
}

function renderScene(key) {
  const ms = inTeam() ? members(team) : player ? [{ uid, name: player.name, slot: 0 }] : [];
  const finale = key === "finale";
  scene.update({
    members: ms,
    me: uid,
    progress: finale ? 1 : (team?.distance || 0) / EVENT.journeyLength,
    showReady: key === "gather",
    finale,
  });
  let msg = "";
  if (finale) msg = "✨ You've reached Bethlehem!";
  else if (key.startsWith("question") && team?.giftRound === game.round) msg = "🎁 Gift of Grace active this round";
  else if (key.startsWith("reveal")) {
    const res = team?.results?.[rk(game.round)];
    if (res) msg = res.gained > 0 ? `🚶 Walking ${res.gained} m closer…` : res.gained < 0 ? `↩️ Lost ${-res.gained} m` : "⏸️ Standing still";
  } else if (key === "gather") msg = "Find your teammates!";
  const el = $("sceneMsg");
  el.textContent = msg;
  el.classList.toggle("hidden", !msg);
}

/* ---------------- Panels ---------------- */

function renderRegister() {
  const last = JSON.parse(localStorage.getItem("gl:lastReg") || "{}");
  panel.innerHTML = `
    <div class="panel-head"><h2>📜 Register for the journey</h2></div>
    <p class="muted" style="margin-top:0">You'll be placed in a random team of ${EVENT.maxTeamSize - 1}–${EVENT.maxTeamSize} travellers.</p>
    <form id="reg">
      <label for="nm">Your name</label>
      <input id="nm" maxlength="24" required autocomplete="given-name" value="${esc(last.name || "")}" placeholder="e.g. Daniel" />
      <label for="co">Company</label>
      <input id="co" maxlength="40" required autocomplete="organization" value="${esc(last.company || "")}" placeholder="e.g. Contoso" />
      <label for="ph">Phone number <span class="muted">(optional)</span></label>
      <input id="ph" maxlength="20" type="tel" autocomplete="tel" placeholder="Only used to contact winners" />
      <div class="error" id="err"></div>
      <button class="primary block" type="submit">Join the journey ⭐</button>
    </form>`;
  $("reg").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("nm").value.trim();
    const company = $("co").value.trim();
    const phone = $("ph").value.trim();
    if (!name || !company) return;
    const btn = panel.querySelector("button");
    btn.disabled = true;
    try {
      localStorage.setItem("gl:lastReg", JSON.stringify({ name, company }));
      if (phone) await store.set(`contacts/${uid}`, { phone });
      await store.set(`players/${uid}`, { name, company, teamId: null, joinedAt: SERVER_TIME });
    } catch (ex) {
      $("err").textContent = "Couldn't register: " + ex.message;
      btn.disabled = false;
    }
  });
}

function renderWaiting() {
  panel.innerHTML = `
    <div class="panel-head"><h2>✅ You're registered, ${esc(player.name)}!</h2></div>
    <p>Teams of ${EVENT.maxTeamSize - 1}–${EVENT.maxTeamSize} will be formed at random in a moment.</p>
    <p class="muted">Meanwhile, say hello to someone you haven't met yet 👋</p>`;
}

function renderGather() {
  panel.innerHTML = `
    <div class="panel-head"><div><div class="kicker">Your team</div><h2>${esc(team.name)}</h2></div></div>
    <p style="margin-top:0">Find your teammates in the room and stand together!</p>
    <div class="member-list" id="memberList"></div>
    <button class="primary block" id="ready"></button>
    <p class="muted center" id="readyCount" style="margin-bottom:0"></p>`;
  $("ready").onclick = () => store.update(`teams/${team.id}`, { [`members.${uid}.ready`]: !team.members[uid].ready }).catch(console.error);
}

function renderQuestion() {
  const round = game.round;
  const def = roundDef(round);
  const collab = def.type === "collaboration";
  const myClue = collab && secret?.clue?.round === round ? secret.clue : null;
  const order = optionOrder(round);
  panel.innerHTML = `
    <div class="panel-head">
      <div><div class="kicker">Round ${round} of ${TOTAL_ROUNDS} · ${esc(def.title)}</div><h2>${collab ? "🤝 Collaboration Round" : "Discussion Phase"}</h2></div>
      <span class="timer-pill" id="timer">–</span>
    </div>
    ${
      collab
        ? myClue
          ? `<div class="clue">${esc(myClue.text)}<small>Only you can see this. Share it with your team — fast answers earn bonus distance!</small></div>`
          : `<div class="collab-note">🔍 Two teammates have received a secret clue. Ask around your team: who has one? Faster correct answers earn up to +${EVENT.speedBonusMax} m.</div>`
        : ""
    }
    <p class="question">${esc(def.prompt)}</p>
    <div class="options">
      ${order
        .map(
          (orig, pos) =>
            `<button class="option" data-o="${orig}"><span class="letter">${LETTERS[pos]}</span><span class="txt">${esc(def.options[orig].text)}</span><span class="voters"></span></button>`
        )
        .join("")}
    </div>
    <div class="panel-foot">
      <button class="gift-btn" id="gift">🎁 Team Gift</button>
      <span id="voted" class="muted"></span>
    </div>
    <div class="error" id="err"></div>`;
  panel.querySelectorAll(".option").forEach((b) => {
    b.onclick = () => {
      if (game.phase !== "question" || game.paused) return;
      const o = Number(b.dataset.o);
      store
        .update(`teams/${team.id}`, { [`votes.${rk(round)}.${uid}.o`]: o, [`votes.${rk(round)}.${uid}.t`]: SERVER_TIME })
        .catch((ex) => ($("err").textContent = "Vote not saved — voting may have closed."));
    };
  });
  $("gift").onclick = () => {
    if (team.giftRound || game.phase !== "question") return;
    if (!confirm("Use your team's Gift of Grace this round? It doubles the base distance — and can only be used once!")) return;
    store.update(`teams/${team.id}`, { giftRound: round }).catch(() => ($("err").textContent = "Couldn't activate the gift."));
  };
}

function renderReveal() {
  panel.innerHTML = `<div id="revealBody"><p class="center muted">Counting votes…</p></div>`;
}

function revealHtml() {
  const round = game.round;
  const def = roundDef(round);
  const res = team.results?.[rk(round)];
  if (!res) return `<p class="center muted">Counting votes…</p>`;
  const order = optionOrder(round);
  const letter = res.idx >= 0 ? LETTERS[order.indexOf(res.idx)] : null;
  const chosen = res.idx >= 0 ? def.options[res.idx].text : null;
  const votesTxt = res.total > 1 && chosen ? ` <span class="muted">(${res.chosenVotes} of ${res.total} votes${res.tie ? ", tie broken by chance" : ""})</span>` : "";
  const sign = res.gained > 0 ? "+" : res.gained < 0 ? "−" : "±";
  const chips = [
    `<span>Base ${res.base >= 0 ? "+" : "−"}${Math.abs(res.base)} m</span>`,
    res.giftBonus ? `<span>🎁 Gift ×2 +${res.giftBonus} m</span>` : "",
    res.unity ? `<span>🤝 Unity +${res.unity} m</span>` : "",
    res.speed ? `<span>⚡ Speed +${res.speed} m</span>` : "",
  ].join("");
  let story;
  if (def.type === "collaboration") {
    story = `<p><b>${res.correct ? "✅ Correct!" : "❌ Not quite."}</b> ${esc(def.result)}</p>`;
  } else {
    story = res.idx >= 0 ? `<p>${esc(def.options[res.idx].result)}</p>` : `<p>No one voted in time — the team stood still.</p>`;
  }
  return `
    <div class="result-box">
      <div class="chosen-line">${chosen ? `Your team chose <span class="gold">${letter}</span> · ${esc(chosen)}${votesTxt}` : "No votes this round"}</div>
      <div class="gain ${res.gained < 0 ? "neg" : "pos"}">${sign}${Math.abs(res.gained)} m</div>
      <div class="breakdown">${chips}</div>
      ${story}
      <div class="reflection">${esc(def.reflection)}</div>
    </div>`;
}

function renderFinale() {
  const ch = characterInfo(teamCharacterKey(team));
  const mine = members(team).length > 1 ? characterInfo(personalCharacterKey(team, uid)) : null;
  panel.innerHTML = `
    <div class="finale-card">
      <div class="kicker muted" style="letter-spacing:.2em;font-size:.78rem;font-weight:700">THE NATIVITY</div>
      <h2 style="font-size:1.5rem">You've reached Bethlehem!</h2>
      <div class="stats">
        <div><b>${team.rank ? `#${team.rank}` : "–"}</b>of ${team.teamCount || "–"} teams</div>
        <div><b>${team.distance || 0} m</b>travelled</div>
      </div>
      ${
        ch
          ? `<div class="muted">${esc(team.name)} travelled most like…</div><div class="big">${ch.emoji}</div><h3>${esc(ch.name)}</h3><p style="line-height:1.5">${esc(ch.line)}</p>`
          : ""
      }
      ${mine ? `<div class="collab-note">And <b>you</b> personally voted most like <b>${esc(mine.name)}</b> ${mine.emoji}</div>` : ""}
      <div class="reflection">“Glory to God in the highest, and on earth peace to those on whom his favour rests.” — Luke 2:14</div>
      <div class="tagline">One Star. Many Teams. One Destination. 🌟</div>
    </div>`;
}

/* ---------------- Live updates ---------------- */

function updateLive(key) {
  if (key === "gather") {
    const ms = members(team);
    setHTML(
      $("memberList"),
      ms
        .map(
          (m) =>
            `<div class="member-row">${dot(m)}<div class="who"><b>${esc(m.name)}</b>${m.uid === uid ? " <span class='muted'>(you)</span>" : ""}<div class="co">${esc(m.company || "")}</div></div>${m.ready ? "✅" : "<span class='muted'>…</span>"}</div>`
        )
        .join("")
    );
    const me = team.members[uid];
    const btn = $("ready");
    if (btn) btn.textContent = me?.ready ? "✓ I'm with my team (tap to undo)" : "✓ I found my team";
    const rc = $("readyCount");
    if (rc) rc.textContent = `${ms.filter((m) => m.ready).length} of ${ms.length} together · the emcee will start soon`;
  } else if (key.startsWith("question")) {
    const round = game.round;
    const ms = members(team);
    const votes = roundVotes(team, round);
    panel.querySelectorAll(".option").forEach((b) => {
      const o = Number(b.dataset.o);
      b.classList.toggle("selected", votes[uid]?.o === o);
      setHTML(b.querySelector(".voters"), ms.filter((m) => votes[m.uid]?.o === o).map(dot).join(""));
    });
    const voted = $("voted");
    if (voted) voted.textContent = `${Object.keys(votes).length} of ${ms.length} voted`;
    const left = phaseRemainingMs(game);
    const t = $("timer");
    if (t) {
      t.textContent = game.paused ? "⏸" : `${Math.ceil(left / 1000)}s`;
      t.classList.toggle("low", !game.paused && left <= 5000);
    }
    const gift = $("gift");
    if (gift) {
      const g = team.giftRound;
      gift.classList.toggle("active", g === round);
      gift.classList.toggle("used", !!g && g !== round);
      gift.disabled = !!g && g !== round;
      gift.textContent = g === round ? "🎁 Gift active ×2" : g ? `🎁 Gift used (R${g})` : "🎁 Team Gift";
    }
  } else if (key.startsWith("reveal")) {
    setHTML($("revealBody"), revealHtml() + `<p class="muted center" id="next"></p>`);
    const n = $("next");
    if (n) n.textContent = game.paused ? "Paused" : game.round >= TOTAL_ROUNDS ? `Bethlehem in ${Math.ceil(phaseRemainingMs(game) / 1000)}s…` : `Next round in ${Math.ceil(phaseRemainingMs(game) / 1000)}s…`;
  }
}

/* ---------------- Late registration ---------------- */

async function maybeJoinSmallestTeam() {
  if (joining || !player || inTeam()) return;
  joining = true;
  try {
    const teams = (await store.getCollection("teams")).sort(
      (a, b) => Object.keys(a.members || {}).length - Object.keys(b.members || {}).length || Math.random() - 0.5
    );
    for (const t of teams) {
      try {
        await store.transact(`teams/${t.id}`, (cur) => {
          if (!cur) throw new Error("NOT_FOUND");
          if (cur.members?.[uid]) return null;
          const ms = Object.values(cur.members || {});
          if (ms.length >= EVENT.lateJoinMaxTeamSize) throw new Error("FULL");
          const slot = ms.reduce((mx, m) => Math.max(mx, m.slot ?? 0), -1) + 1;
          return { [`members.${uid}`]: { name: player.name, company: player.company || "", slot, ready: false, joinedAt: Date.now() } };
        });
        await store.update(`players/${uid}`, { teamId: t.id });
        break;
      } catch (ex) {
        console.warn("join", t.id, ex.message);
      }
    }
  } finally {
    setTimeout(() => (joining = false), 3000);
  }
}
