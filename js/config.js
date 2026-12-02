// Event settings — edit these before the event.

// Paste your Firebase web app config here (Project settings → Your apps → Web app).
// Leave apiKey empty to run in LOCAL DEMO MODE (one browser; each tab acts as a separate phone).
export const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

export const EVENT = {
  title: "Follow the Star",
  eyebrow: "GLORIA 2026",

  // Random teams of 4–5 (the number of teams is ceil(players / maxTeamSize)).
  maxTeamSize: 5,
  // Late registrants are added to the smallest team, up to this size.
  lateJoinMaxTeamSize: 6,

  // Length of the road to Bethlehem in metres (progress bar = distance / journeyLength).
  journeyLength: 300,

  // Round timings (seconds). Voting ends early once every team has fully voted.
  decisionSeconds: 30,
  collaborationSeconds: 40,
  revealSeconds: 8,

  // Bonuses (metres).
  unityBonus: 5, // regular rounds: every member voted for the same answer
  speedBonusMax: 20, // collaboration rounds: correct answer, scaled by how quickly the team finished voting
};

export const TEAM_NAMES = [
  "Gloria", "Emmanuel", "Noel", "Hosanna", "Shalom", "Bethlehem", "Nazareth", "Galilee", "Advent", "Grace",
  "Hope", "Joy", "Peace", "Faith", "Light", "Manger", "Star", "Angels", "Shepherds", "Magi",
  "Olive", "Cedar", "Lantern", "Candle", "Myrrh", "Frankincense", "Tidings", "Carol", "Wreath", "Holly",
  "Comet", "Halo", "Dove", "Lamb", "Jordan", "Jericho", "Bethany", "Zion", "Harmony", "Wonder",
  "Glory", "Mercy", "Promise", "Treasure", "Harvest", "Morning", "Radiance", "Jubilee", "Covenant", "Blessing",
];
