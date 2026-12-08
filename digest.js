// digest.js — Smart Filter: bina AI ke messages ko 4 hisson mein chhaant-ta hai.
// Yeh "samajhta" nahi, sirf keywords aur patterns dekhta hai. Isliye Hinglish pe bhi chalta hai.
// content.js se pehle load hota hai (manifest mein order dekh).

const DIGEST_RULES = {
  // Form / registration ke links — inke bina "selling" wale link bhi Action ban jaate
  formLink: /(forms\.gle|docs\.google\.com\/forms|forms\.office\.com|unstop\.com|bit\.ly)/i,
  anyLink: /https?:\/\/\S+/i,
  action:
    /\b(apply|register(ation)?|deadline|last date|submit(ted|ting)?|fill (out|the|this|up)|form|offer letter|enrol(l|ment)?|payment|fee|fees)\b/i,
  exam:
    /\b(exams?|compre|mid-?sems?|end-?sems?|quiz(zes)?|syllabus|handout|closed? book|open book|marks|grades?|answer scripts?|tut (test|sheet)s?|viva|slots?|derivations?|paper|evaluated)\b/i,
  useful:
    /\b(cab|leave|holidays?|sem break|venue|room (no|number)s?|timings?|schedule|reschedul\w*|cancel\w*|postpon\w*|announc\w*|tomorrow|deliver\w*)\b/i,
  date: /\b\d{1,2}(st|nd|rd|th)?\s*(dec|december|jan|january)\b/i,
  noise:
    /\b(selling|sell|for sale|dm for (price|details|doubts)|price|lost|found|left in|pick (this|it) up|fruits?|bowl|per kg|subscription)\b/i,
  // In groups ka sab kuch noise (naam mein yeh words hon toh)
  noiseGroup: /(buy and sell|buy & sell|book shop|lost (and|&) found|fruits?|gaming|meme)/i,
};

function normalizeText(t) {
  return (t || "").toLowerCase().replace(/\s+/g, " ").trim();
}

// Ek message ki category: "action" | "exam" | "useful" | "noise" | "other"
function categorize(text, groupName = "") {
  const t = text || "";
  if (t.length < 4 || t === "[media]" || t === "[media / system message]") return "other";
  if (DIGEST_RULES.noiseGroup.test(groupName)) return "noise";
  const hasForm = DIGEST_RULES.formLink.test(t);
  if (DIGEST_RULES.noise.test(t) && !hasForm) return "noise";
  if (hasForm || DIGEST_RULES.action.test(t)) return "action";
  if (DIGEST_RULES.exam.test(t)) return "exam";
  if (DIGEST_RULES.useful.test(t) || DIGEST_RULES.date.test(t)) return "useful";
  if (DIGEST_RULES.anyLink.test(t)) return "useful";
  return "other";
}

// results = [{ name, archived, messages: [{time, sender, text}] }]
function buildDigest(results) {
  const buckets = { action: [], exam: [], useful: [] };
  const counts = { action: 0, exam: 0, useful: 0, noise: 0, other: 0 };
  const seen = new Map(); // same text -> entry (duplicates ek baar dikhenge)

  for (const r of results) {
    for (const m of r.messages) {
      const cat = categorize(m.text, r.name);
      const key = normalizeText(m.text);
      if (seen.has(key)) {
        const prev = seen.get(key);
        if (prev && !prev.groups.includes(r.name)) prev.groups.push(r.name);
        continue; // duplicate ko dobara nahi ginna
      }
      counts[cat]++;
      if (buckets[cat]) {
        const entry = {
          groups: [r.name],
          sender: shortSender(m.sender),
          text: m.text,
          question: /\?\s*$/.test(m.text),
        };
        buckets[cat].push(entry);
        seen.set(key, entry);
      } else {
        seen.set(key, null);
      }
    }
  }
  return { buckets, counts };
}

// "Hemang Garg (+91 84408 56545)" -> "Hemang Garg"; sirf number ho toh number hi
function shortSender(s) {
  const m = (s || "").match(/^(.*?)\s*\(\+?[\d\s-]+\)\s*$/);
  return (m ? m[1] : s || "").trim();
}

function digestToMarkdown(digest) {
  const { buckets, counts } = digest;
  const section = (title, list) => {
    const lines = [`### ${title} (${list.length})`];
    if (list.length === 0) lines.push("_Kuch nahi._");
    for (const e of list) {
      const where = e.groups.length > 1 ? `${e.groups[0]} +${e.groups.length - 1} aur` : e.groups[0];
      const q = e.question ? " ❓" : "";
      lines.push(`- **${where}** — ${e.sender ? e.sender + ": " : ""}${e.text}${q}`);
    }
    return lines.join("\n");
  };

  return [
    "## ⚡ Smart Filter (bina AI ke, keywords se)",
    "_❓ = sawaal hai, jawab nahi. Galat category ho sakti hai — confirm kar lena._",
    "",
    section("🔴 Action — forms, links, deadlines", buckets.action),
    "",
    section("🟡 Exam info", buckets.exam),
    "",
    section("🟢 Kaam ki baatein — dates, cab, leave, announcements", buckets.useful),
    "",
    `### ⚪ Baaki: ${counts.noise} noise (selling, lost & found, fruits...) + ${counts.other} normal baatchit`,
    "",
  ].join("\n");
}

// AI chatbot ke liye prompt
const AI_PROMPT = `Yeh mere college WhatsApp groups ke UNREAD messages hain (neeche export hai). Inhe padh ke batao:
1. 🔴 Action items — jo form bharna / kaam karna hai, link aur deadline ke saath (sabse upar)
2. 🟡 Exam info — syllabus, open/closed book, timings, marks, answer scripts
3. 🟢 Kaam ki baatein — dates, cab share, leave, announcements
4. ⚪ Noise — sirf ek line mein bata kitne messages faltu the
Har point ke saath group ka naam likho. Agar koi baat sirf sawaal ya afwaah hai (confirmed nahi), toh clearly bolo. Hinglish mein, short.

`;

if (typeof module !== "undefined") module.exports = { categorize, buildDigest, digestToMarkdown, shortSender, AI_PROMPT };
