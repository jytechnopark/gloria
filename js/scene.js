// Animated SVG journey scene: the team walks toward Bethlehem with nameplates.
import { appearance, escapeHtml as esc } from "./game.js";

const W = 400;
const H = 310;
const FEET_Y = 266;

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

function starsSvg() {
  const rnd = seeded(7);
  let out = "";
  for (let i = 0; i < 55; i++) {
    const x = rnd() * W;
    const y = rnd() * 170;
    const r = 0.4 + rnd() * 1.1;
    const tw = rnd() < 0.3 ? ` class="twinkle" style="animation-delay:${(rnd() * 4).toFixed(1)}s"` : "";
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity="${(0.4 + rnd() * 0.6).toFixed(2)}"${tw}/>`;
  }
  return out;
}

function stonesSvg() {
  const rnd = seeded(3);
  let out = "";
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 1400;
    const y = 252 + rnd() * 38;
    const kind = rnd();
    if (kind < 0.55) out += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(2 + rnd() * 4).toFixed(1)}" ry="${(1 + rnd() * 2).toFixed(1)}" fill="#6e5b45" opacity=".7"/>`;
    else if (kind < 0.8) out += `<path d="M${x.toFixed(0)},${y.toFixed(0)} l2,-6 l2,6 l2,-5 l2,5" stroke="#8f8a4a" stroke-width="1" fill="none" opacity=".8"/>`;
    else out += `<rect x="${x.toFixed(0)}" y="${(y - 1).toFixed(0)}" width="${(5 + rnd() * 8).toFixed(0)}" height="1.5" fill="#a28a68" opacity=".6"/>`;
  }
  return out;
}

function house(x, y, w, h, color, dome = false, lit = true) {
  const win = lit ? `<rect x="${x + w * 0.35}" y="${y + h * 0.4}" width="${w * 0.22}" height="${h * 0.28}" fill="#ffd27a"/>` : "";
  const top = dome
    ? `<path d="M${x},${y} a${w / 2},${w / 2.6} 0 0 1 ${w},0 z" fill="${color}"/>`
    : `<rect x="${x - 1}" y="${y - 3}" width="${w + 2}" height="3" fill="${color}" opacity=".8"/>`;
  return `${top}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>${win}`;
}

const STABLE = `
  <g class="stable">
    <ellipse cx="330" cy="272" rx="62" ry="7" fill="#000" opacity=".25"/>
    <rect x="288" y="222" width="84" height="48" fill="#3b2a1d"/>
    <rect x="294" y="228" width="72" height="42" fill="url(#stableGlow)"/>
    <polygon points="280,224 330,188 380,224" fill="#7a5532"/>
    <polygon points="286,224 330,193 374,224" fill="#5e3f24"/>
    <rect x="286" y="222" width="6" height="48" fill="#5e3f24"/><rect x="368" y="222" width="6" height="48" fill="#5e3f24"/>
    <!-- Mary -->
    <path d="M304,268 L308,242 Q312,236 316,242 L320,268 Z" fill="#3d6fa8"/>
    <circle cx="312" cy="238" r="5" fill="#e8b48a"/><path d="M306,240 Q312,228 318,240" fill="#3d6fa8"/>
    <!-- Manger and baby -->
    <path d="M320,262 L344,262 L340,270 L324,270 Z" fill="#8a5a2b"/>
    <ellipse cx="332" cy="260" rx="9" ry="4" fill="#fff6d5" class="baby"/>
    <circle cx="332" cy="257" r="12" fill="#fff3b0" opacity=".25" class="halo"/>
    <!-- Joseph -->
    <path d="M346,268 L349,240 Q354,233 359,240 L362,268 Z" fill="#7a5a3c"/>
    <circle cx="354" cy="235" r="5" fill="#c68b59"/><rect x="363" y="228" width="2" height="40" fill="#5e3f24"/>
  </g>`;

function personSvg(m, x, isMe, opts) {
  const a = appearance(m.uid, m.slot || 0);
  const label = esc(m.name.length > 10 ? m.name.slice(0, 9) + "…" : m.name) + (opts.showReady && m.ready ? " ✓" : "");
  const pw = Math.max(44, label.length * 6.4 + 14);
  const hair = a.long
    ? `<path d="M-11,-84 Q0,-100 11,-84 L11,-70 Q8,-74 7,-80 L-7,-80 Q-9,-74 -11,-70 Z" fill="${a.hair}"/>`
    : `<path d="M-10.5,-83 Q-1,-99 10.5,-84 Q4,-89 -2,-87 Q-7,-86 -10.5,-80 Z" fill="${a.hair}"/>`;
  return `
  <g class="person" style="transform:translate(${x}px, ${FEET_Y}px)">
    <ellipse cx="0" cy="1" rx="15" ry="3.5" fill="#000" opacity=".28"/>
    <g class="bob">
      <rect class="leg leg-l" x="-7" y="-32" width="6" height="31" rx="2" fill="#5a4632"/>
      <rect class="leg leg-r" x="1" y="-32" width="6" height="31" rx="2" fill="#4c3b2a"/>
      <rect class="arm arm-r" x="-17" y="-66" width="6" height="28" rx="3" fill="${a.tunic}" style="filter:brightness(.82)"/>
      <rect x="-13" y="-70" width="26" height="42" rx="7" fill="${a.tunic}"/>
      <rect x="-13" y="-38" width="26" height="4" fill="#000" opacity=".15"/>
      <rect class="arm arm-l" x="11" y="-66" width="6" height="28" rx="3" fill="${a.tunic}" style="filter:brightness(.9)"/>
      <rect x="-3" y="-76" width="6" height="7" fill="${a.skin}" style="filter:brightness(.9)"/>
      <circle cx="0" cy="-83" r="10.5" fill="${a.skin}"/>
      ${hair}
      <circle cx="5" cy="-84" r="1.3" fill="#2a1d14"/>
      <path d="M9.5,-82 l2.5,2 l-2.5,1" fill="${a.skin}" style="filter:brightness(.9)"/>
      <path d="M3,-77 q3,1.5 5,-0.5" stroke="#6b3b2a" stroke-width="1" fill="none"/>
    </g>
    <g class="plate${isMe ? " me" : ""}">
      <rect x="${-pw / 2}" y="-124" width="${pw}" height="20" rx="4"/>
      <text x="0" y="-110" text-anchor="middle">${label}</text>
    </g>
  </g>`;
}

export function createScene(container) {
  container.innerHTML = `
  <svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Your team walking towards Bethlehem">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0a1330"/><stop offset=".55" stop-color="#1d2546"/><stop offset=".8" stop-color="#5b4038"/><stop offset="1" stop-color="#7a5236"/>
      </linearGradient>
      <radialGradient id="starGlow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset=".4" stop-color="#f4c430" stop-opacity=".25"/><stop offset="1" stop-color="#f4c430" stop-opacity="0"/></radialGradient>
      <radialGradient id="horizonGlow" cx=".75" cy="1" r=".8"><stop offset="0" stop-color="#e0904a" stop-opacity=".55"/><stop offset="1" stop-color="#e0904a" stop-opacity="0"/></radialGradient>
      <radialGradient id="stableGlow" cx=".5" cy=".8" r=".7"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".6" stop-color="#e0a24a"/><stop offset="1" stop-color="#7a4a22"/></radialGradient>
      <linearGradient id="road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a8264"/><stop offset="1" stop-color="#7a6449"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <rect width="${W}" height="${H}" fill="url(#horizonGlow)"/>
    <g>${starsSvg()}</g>
    <g class="bstar" style="transform-origin:335px 70px">
      <circle cx="335" cy="70" r="34" fill="url(#starGlow)"/>
      <path d="M335,40 L339,66 L362,70 L339,74 L335,104 L331,74 L308,70 L331,66 Z" fill="#ffd54a"/>
      <path d="M335,52 L337,68 L350,70 L337,72 L335,90 L333,72 L320,70 L333,68 Z" fill="#fff6c8"/>
    </g>
    <g class="layer far"><path d="M-60,212 Q20,170 90,200 T230,192 T380,186 T560,200 L560,240 L-60,240 Z" fill="#2b3a5c"/></g>
    <g class="layer mid">
      <path d="M-60,228 Q40,200 140,222 T330,214 T620,224 L620,250 L-60,250 Z" fill="#3a4a5a"/>
      ${house(4, 214, 24, 22, "#8e7a62")}${house(30, 220, 18, 16, "#7d6a54", false, false)}${house(110, 222, 20, 15, "#857159")}
      <circle cx="96" cy="222" r="10" fill="#4e6b3e"/><rect x="95" y="226" width="2.5" height="12" fill="#4a3826"/>
      <circle cx="520" cy="220" r="12" fill="#4e6b3e"/><rect x="519" y="226" width="2.5" height="12" fill="#4a3826"/>
    </g>
    <g class="layer dest">
      ${house(292, 196, 18, 26, "#b49a74", true)}${house(312, 190, 22, 32, "#c4aa82", true)}${house(338, 194, 18, 28, "#a88e6a", true)}${house(358, 200, 22, 22, "#b89e78", true)}${house(382, 204, 16, 18, "#9c8462", true)}
      ${STABLE}
    </g>
    <rect y="246" width="${W}" height="${H - 246}" fill="url(#road)"/>
    <rect y="246" width="${W}" height="3" fill="#b39b7a" opacity=".6"/>
    <g class="layer near">${stonesSvg()}</g>
    <rect y="292" width="${W}" height="${H - 292}" fill="#5a4836"/>
    <g class="people"></g>
  </svg>`;
  const svg = container.querySelector("svg");
  const people = svg.querySelector(".people");
  let lastKey = "";
  let lastProgress = null;
  let walkTimer = null;

  function setLayers(p, finale) {
    svg.querySelector(".far").style.transform = `translateX(${-40 * p}px)`;
    svg.querySelector(".mid").style.transform = `translateX(${-230 * p}px)`;
    svg.querySelector(".near").style.transform = `translateX(${-1000 * p}px)`;
    const dest = svg.querySelector(".dest");
    dest.style.transformOrigin = "330px 270px";
    dest.style.transform = finale ? "translateX(-40px) scale(1.15)" : `translateX(${(1 - p) * 280}px)`;
  }

  return {
    // state: { members: [{uid,name,slot,ready}], me, progress (0..1), showReady, finale }
    update(state) {
      const ms = state.members || [];
      const key = JSON.stringify([ms.map((m) => [m.uid, m.name, m.slot, !!m.ready]), state.me, !!state.showReady, !!state.finale]);
      if (key !== lastKey) {
        lastKey = key;
        const n = ms.length;
        const left = state.finale ? 14 : 30;
        const right = state.finale ? 214 : 262;
        const span = Math.min(right - left, Math.max(0, n - 1) * 56);
        const start = n === 1 ? (state.finale ? 150 : 140) : left + (right - left - span) / 2;
        people.innerHTML = ms.map((m, i) => personSvg(m, n === 1 ? start : start + (span / (n - 1)) * i, m.uid === state.me, state)).join("");
      }
      svg.classList.toggle("finale", !!state.finale);
      const p = Math.max(0, Math.min(1, state.progress || 0));
      if (lastProgress !== null && p > lastProgress + 0.0005) {
        svg.classList.add("walking");
        clearTimeout(walkTimer);
        walkTimer = setTimeout(() => svg.classList.remove("walking"), 2600);
      }
      if (lastProgress === null) svg.classList.add("no-anim");
      setLayers(p, !!state.finale);
      if (lastProgress === null) requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove("no-anim")));
      lastProgress = p;
    },
  };
}
