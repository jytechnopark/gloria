// The 10 rounds. Distances (m) and character tags are hidden from players until the reveal.
// Tags: M = Mary, J = Joseph, S = Shepherds, K = Wise Men.
// Collaboration rounds: two random teammates each receive one private clue; the team must share them to find `answer`.

export const CHARACTERS = {
  M: { name: "Mary", emoji: "🤍", line: "You said yes before you could see the whole road. Trust carried you to Bethlehem." },
  J: { name: "Joseph", emoji: "🔨", line: "Quiet, steady and faithful in action. You protected others and kept moving forward." },
  S: { name: "the Shepherds", emoji: "🐑", line: "You didn't wait for perfect conditions. Joy made you move — and you brought others along." },
  K: { name: "the Wise Men", emoji: "👑", line: "You kept seeking, asked good questions, and followed the light even when clouds rolled in." },
};

export const ROUNDS = [
  {
    type: "decision",
    title: "The Message",
    prompt: "An angel brings a message that turns your carefully planned life upside down. How does your team respond?",
    options: [
      { text: "Ask questions respectfully, then decide", m: 15, tag: "K", result: "Honest questions are welcome. The angel answers patiently." },
      { text: "Say yes — even without seeing the whole plan", m: 25, tag: "M", result: "A brave yes. The journey begins with trust." },
      { text: "Sleep on it and decide in the morning", m: 10, tag: "J", result: "Clarity comes with the dawn — a little later than hoped." },
      { text: "Convince yourselves it was just a dream", m: -5, tag: null, result: "Life goes back to normal… and the road waits without you." },
    ],
    reflection: "“Let it be to me according to your word.” — Mary’s yes (Luke 1:38). Faith often begins before we see the full picture.",
  },
  {
    type: "decision",
    title: "The Census",
    prompt: "Caesar orders a census. You must travel 150 km — and a baby is due any day. What's the plan?",
    options: [
      { text: "Leave now and trust help will come on the way", m: 25, tag: "J", result: "You set out at dawn. Help shows up when you need it." },
      { text: "Plan every stop and supply in detail first", m: 15, tag: "K", result: "Well prepared — but you leave a day late." },
      { text: "Join a caravan of strangers for safety", m: 20, tag: "S", result: "Safety in numbers — and new friends on the road." },
      { text: "Send a relative to register on your behalf", m: -5, tag: null, result: "Rejected. Rome wants you in person. Time lost." },
    ],
    reflection: "Joseph obeyed quietly and took responsibility for others. Faithfulness is often unglamorous — and it matters.",
  },
  {
    type: "decision",
    title: "The Storm",
    prompt: "A storm blocks the main road ahead.",
    options: [
      { text: "Continue carefully despite the uncertainty", m: 25, tag: "J", result: "Step by careful step, you make real progress." },
      { text: "Ask locals for a safer route", m: 20, tag: "K", result: "A shepherd boy shows you a sheltered path." },
      { text: "Wait patiently until the storm passes", m: 10, tag: "M", result: "The storm passes. Slow, but safe." },
      { text: "Take a risky shortcut through the hills", m: 0, tag: null, result: "You get lost twice. It wasn't much shorter." },
    ],
    reflection: "Storms don't cancel the journey. Perseverance and wise counsel carry us through (James 1:2–4).",
  },
  {
    type: "collaboration",
    title: "The Two Gates",
    prompt: "Night is falling at the city walls. Which gate leads to the safe road to Bethlehem? Two of your teammates hold secret clues — talk!",
    options: [
      { text: "North Gate" },
      { text: "East Gate" },
      { text: "South Gate" },
      { text: "West Gate" },
    ],
    answer: 2,
    m: 30,
    clues: [
      "🔒 The safe road does NOT leave through the North Gate or the West Gate.",
      "🔒 Robbers are waiting on the road where the sun rises.",
    ],
    result: "The South Gate — the East is where the sun rises, and the robbers wait there. Shared wisdom kept you safe!",
    reflection: "No one had the whole answer alone. “Two are better than one” (Ecclesiastes 4:9) — we need each other’s light.",
  },
  {
    type: "decision",
    title: "The Injured Traveller",
    prompt: "An injured traveller begs for help — and your team is already behind schedule.",
    options: [
      { text: "Stop and care for him yourselves", m: 25, tag: "S", result: "He recovers — and knows a shortcut. Kindness pays forward!" },
      { text: "Rally other travellers to help, then continue", m: 20, tag: "J", result: "Many hands. He's cared for and you keep moving." },
      { text: "Leave him your supplies and move on", m: 10, tag: null, result: "Generous — but he's still alone on the roadside." },
      { text: "Stay focused on your destination", m: -10, tag: null, result: "The road feels longer when you walk past someone in need." },
    ],
    reflection: "The Good Samaritan stopped (Luke 10:33). The Christmas journey is never only about reaching our own destination.",
  },
  {
    type: "decision",
    title: "No Room",
    prompt: "Every inn in Bethlehem is full. One innkeeper offers only a stable with animals.",
    options: [
      { text: "Accept gratefully — a roof is a roof", m: 25, tag: "M", result: "Straw, a manger, and peace. It's enough." },
      { text: "Ask other travellers to share their space", m: 20, tag: "S", result: "A family squeezes up to make room. Warmth spreads." },
      { text: "Keep knocking door to door", m: 10, tag: "J", result: "Persistent! But every door says the same thing." },
      { text: "Complain loudly about how unfair it is", m: -10, tag: null, result: "Now the stable is taken too." },
    ],
    reflection: "The King of Kings was born where there was “no room” (Luke 2:7). Who might need us to make room for them this Christmas?",
  },
  {
    type: "decision",
    title: "Night Shift",
    prompt: "You're shepherds on the night shift. Suddenly angels fill the sky announcing a birth in Bethlehem!",
    options: [
      { text: "Leave the flock and go immediately", m: 25, tag: "S", result: "You run through the dark with joy. The sheep will understand." },
      { text: "Write down everything and study what it means", m: 15, tag: "K", result: "Detailed notes! But the others are already halfway there." },
      { text: "Wait until morning — the sheep need you", m: 10, tag: "J", result: "Responsible… but you arrive after the crowd." },
      { text: "Assume you were tired and keep working", m: -5, tag: null, result: "You miss the greatest night in history." },
    ],
    reflection: "The good news came first to ordinary night-shift workers (Luke 2:8–11). Joy is for everyone — and it's meant to be shared.",
  },
  {
    type: "collaboration",
    title: "The House of Light",
    prompt: "The star stops above a street with four houses. Which one holds the child? Your clue-holders know — share quickly!",
    options: [
      { text: "The house with the blue door" },
      { text: "The house beside the well" },
      { text: "The house with a lamp in the window" },
      { text: "The house under the olive tree" },
    ],
    answer: 2,
    m: 30,
    clues: [
      "🔒 It is NOT the house beside the well, and the house with the blue door is empty tonight.",
      "🔒 A newborn needs warmth on a cold night — look for the light. (The olive-tree house is dark.)",
    ],
    result: "The house with the lamp in the window! Light shines in the darkness.",
    reflection: "“The light shines in the darkness, and the darkness has not overcome it” (John 1:5). Together you found the light.",
  },
  {
    type: "decision",
    title: "Clouded Star",
    prompt: "Clouds hide the star you've followed for weeks.",
    options: [
      { text: "Trust what you've already learned and keep going", m: 25, tag: "M", result: "You keep walking — and the clouds part ahead." },
      { text: "Ask scholars and locals for advice", m: 20, tag: "K", result: "Old scrolls point you to Bethlehem. Wise move." },
      { text: "Wait patiently for clear skies", m: 10, tag: "J", result: "Two nights later, the star returns." },
      { text: "Give up and head home", m: -10, tag: null, result: "The star shines again… behind you." },
    ],
    reflection: "Seasons of uncertainty test our faith. What we've learned in the light still guides us when clouds roll in.",
  },
  {
    type: "decision",
    title: "The King's Question",
    prompt: "King Herod smiles and asks you to report where the child is, “so I can worship him too.”",
    options: [
      { text: "Quietly go home by another way", m: 25, tag: "J", result: "Another way home. The family stays safe." },
      { text: "Discern his real motive before answering", m: 20, tag: "K", result: "You see through the flattery. Wisdom protects the child." },
      { text: "Warn the family first", m: 15, tag: "S", result: "Your warning gives them time to flee." },
      { text: "Tell him everything — he is the king", m: -10, tag: null, result: "Herod's smile fades. Soldiers follow your trail." },
    ],
    reflection: "The Wise Men went home “by another way” (Matthew 2:12). Meeting Jesus changes the road we take afterwards.",
  },
];

export const TOTAL_ROUNDS = ROUNDS.length;
