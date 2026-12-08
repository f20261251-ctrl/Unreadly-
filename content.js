// content.js — WhatsApp Web ke page ke andar chalta hai.
// Kaam: unread chats dhoondhna (main list + Archived) -> har chat kholna -> sirf unread messages uthana -> .md file download.
// Sirf PADHTA hai. Kabhi koi message nahi bhejta.
//
// v0.2 — 8 Dec 2026 ke test se seekha:
//  * WhatsApp ke elements pe role="listitem"/"row" nahi hai, isliye role pe depend nahi karte.
//  * "Archived" button ka apna "N unread messages" badge hota hai -> use skip karte hain.
//  * Row ke andar span[title] mein chat ka naam AUR last message ka preview dono hote hain.
//    Isliye chat ko "signature" (row ke saare titles) se pehchaante hain, aur asli naam chat khulne ke
//    baad header se lete hain.
//
// WhatsApp update ke baad koi selector toote, toh sirf SEL object badalna.

const SEL = {
  title: "span[title]", // naam / preview wale spans
  unreadBadge: '[aria-label*="unread message" i]', // "16 unread messages" wala badge
  main: "#main", // khuli hui chat ka area
  header: "#main header", // khuli chat ke upar ka naam
  msgRow: "[data-id]", // har message ka box (data-id = unique id)
  msgMeta: "[data-pre-plain-text]", // "[2:08 AM, 12/6/2026] Rudra: "
  msgText: "span.selectable-text", // message ka text
  backButton: '[aria-label="Back"]', // Archived se wapas aane ka arrow
};

const CONFIG = {
  waitMinMs: 1500, // har chat ke baad kam se kam itna ruko
  waitMaxMs: 3000, // aur zyada se zyada itna
  maxScrollsPerChat: 40, // safety limit: ek chat mein max itni baar scroll
  maxMsgsPerChat: 400, // safety limit: ek chat se max itne messages
};

let running = false;
let stopRequested = false;
let keepBox = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randomWait = () =>
  sleep(CONFIG.waitMinMs + Math.random() * (CONFIG.waitMaxMs - CONFIG.waitMinMs));

// Element screen pe sabse upar dikh raha hai? (Archived panel neeche wali list ko dhak deta hai,
// isliye sirf "visible" kaafi nahi — jo sach mein upar hai wahi chahiye.)
function isTopmost(el) {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  const top = document.elementFromPoint(x, y);
  return !!top && (top === el || el.contains(top) || top.contains(el));
}

function clickLikeHuman(el) {
  // WhatsApp Web normal click() pe hamesha react nahi karta, isliye poora mouse sequence bhejte hain.
  for (const type of ["mousedown", "mouseup", "click"]) {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
  }
}

function findScroller(fromEl) {
  let el = fromEl;
  while (el && el !== document.body) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 10) return el;
    el = el.parentElement;
  }
  return null;
}

// UI (progress + done panel) ab ui.js mein hai — Shadow DOM ke saath.

// ---------------------------------------------------------------------------
// PHASE 1: Chat list se unread chats (jo bhi list abhi screen pe hai: main ya Archived)
// ---------------------------------------------------------------------------
function isArchivedButtonBadge(badge) {
  // "Archived" ek BUTTON hai jiske andar koi chat ka naam (span[title]) nahi hota.
  const btn = badge.closest("button");
  return !!btn && !btn.querySelector(SEL.title);
}

function visibleUnreadBadges() {
  return [...document.querySelectorAll(SEL.unreadBadge)].filter(
    (b) => !b.closest(SEL.main) && !isArchivedButtonBadge(b) && isTopmost(b)
  );
}

// Badge se upar jao jab tak pehla naam (span[title]) na mil jaye — wahi chat ki row hai.
function rowOfBadge(badge) {
  let el = badge;
  while (el && !el.querySelector(SEL.title)) el = el.parentElement;
  return el;
}

function rowTitles(row) {
  return [...row.querySelectorAll(SEL.title)].map((s) => s.getAttribute("title")).filter(Boolean);
}

function listScroller() {
  const t = [...document.querySelectorAll(SEL.title)].find((s) => !s.closest(SEL.main) && isTopmost(s));
  return t ? findScroller(t) : null;
}

async function collectUnreadChats() {
  const scroller = listScroller();
  const found = new Map(); // signature -> { sig, titles, count }

  const grab = () => {
    for (const badge of visibleUnreadBadges()) {
      const row = rowOfBadge(badge);
      if (!row) continue;
      const titles = rowTitles(row);
      if (titles.length === 0 || titles.length > 4) continue; // 4 se zyada = galti se poori list pakdi
      const sig = titles.join(" | ");
      if (!found.has(sig)) {
        const m = (badge.getAttribute("aria-label") || "").match(/(\d+)/);
        found.set(sig, { sig, titles, count: m ? Number(m[1]) : 1 });
      }
    }
  };

  if (!scroller) {
    grab(); // list itni chhoti hai ki scroll hi nahi hoti
  } else {
    scroller.scrollTop = 0;
    await sleep(500);
    for (let i = 0; i < 200; i++) {
      grab();
      const before = scroller.scrollTop;
      scroller.scrollTop = before + scroller.clientHeight * 0.8;
      await sleep(400);
      if (scroller.scrollTop === before) break; // list khatam
    }
    scroller.scrollTop = 0;
    await sleep(300);
  }
  return [...found.values()];
}

// ---------------------------------------------------------------------------
// Chat ko signature se kholna
// ---------------------------------------------------------------------------
function headerText() {
  return document.querySelector(SEL.header)?.innerText || "";
}

function headerName() {
  // v0.3: header ki PEHLI LINE = group ka naam. (Header ka pehla span[title] community ka naam hota hai.)
  const h = document.querySelector(SEL.header);
  return (h?.innerText || "").split("\n").map((s) => s.trim()).find(Boolean) || "";
}

function findRowBySig(sig) {
  for (const badge of visibleUnreadBadges()) {
    const row = rowOfBadge(badge);
    if (row && rowTitles(row).join(" | ") === sig) return row;
  }
  return null;
}

async function waitForChat(titles, prevHeader, timeoutMs = 6000) {
  // v0.3: Kuch rows mein sirf preview hota hai, naam nahi — isliye "header badla" hi kaafi hai.
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const h = headerText();
    if (h && h !== prevHeader) return true;
    await sleep(250);
  }
  // Same chat pehle se khuli ho toh header nahi badlega
  const h = headerText();
  return !!h && titles.some((t) => h.includes(t));
}

async function openChat(chat) {
  const scroller = listScroller();
  if (scroller) {
    scroller.scrollTop = 0;
    await sleep(300);
  }

  for (let i = 0; i < 200; i++) {
    const row = findRowBySig(chat.sig);
    if (row) {
      const prev = headerText();
      clickLikeHuman(row.querySelector(SEL.title) || row);
      return waitForChat(chat.titles, prev);
    }
    if (!scroller) break;
    const before = scroller.scrollTop;
    scroller.scrollTop = before + scroller.clientHeight * 0.8;
    await sleep(300);
    if (scroller.scrollTop === before) break;
  }
  return false;
}

// ---------------------------------------------------------------------------
// PHASE 5: Archived list kholna / band karna
// ---------------------------------------------------------------------------
function findArchivedButton() {
  return (
    [...document.querySelectorAll('button, [role="button"]')].find(
      (el) => /^\s*Archived\b/i.test(el.innerText || "") && isTopmost(el)
    ) || null
  );
}

async function openArchived() {
  const btn = findArchivedButton();
  if (!btn) return false;
  clickLikeHuman(btn);
  await sleep(1500);
  return true;
}

async function closeArchived() {
  const back = [...document.querySelectorAll(SEL.backButton)].find(isTopmost);
  if (back) clickLikeHuman(back);
  else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await sleep(1000);
}

// ---------------------------------------------------------------------------
// PHASE 2: Khuli chat se sirf unread messages
// Neeche se upar scroll karte hain, "N unread messages" divider dikhte hi ruk jaate hain.
// ---------------------------------------------------------------------------
function findDivider(main) {
  return (
    [...main.querySelectorAll("span, div")].find(
      (el) => el.childElementCount === 0 && /^\d+\s+unread messages?$/i.test(el.textContent.trim())
    ) || null
  );
}

function messageRows(main) {
  // v0.3: data-id ke format pe bharosa nahi. Har text message mein data-pre-plain-text hota hai —
  // usi se shuru karke uska sabse bahar wala data-id box lete hain (na mile toh khud meta element).
  const rows = [];
  const seenEls = new Set();
  for (const meta of main.querySelectorAll(SEL.msgMeta)) {
    let row = meta.closest(SEL.msgRow) || meta;
    let outer = row.parentElement?.closest(SEL.msgRow);
    while (outer && main.contains(outer)) {
      row = outer;
      outer = row.parentElement?.closest(SEL.msgRow);
    }
    if (!seenEls.has(row)) {
      seenEls.add(row);
      rows.push(row);
    }
  }
  return rows;
}

function rowKey(row) {
  const meta = row.matches(SEL.msgMeta) ? row : row.querySelector(SEL.msgMeta);
  return row.getAttribute("data-id") || (meta?.getAttribute("data-pre-plain-text") || "") + meta?.innerText;
}

async function waitForMessages(timeoutMs = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const main = document.querySelector(SEL.main);
    if (main && main.querySelector(SEL.msgMeta)) return true;
    await sleep(250);
  }
  return false;
}

// v0.4: number -> naam yaad rakhne ke liye (ek chat ke andar)
let nameBook = new Map();
const looksLikePhone = (s) => /^\+?\d[\d\s-]{6,}$/.test((s || "").trim());
const digits = (s) => (s || "").replace(/\D/g, "");

// Bubble ke upar "~ Hemang Garg" + "+91 84408 56545" likha hota hai. Number wali line se
// theek pehle wali line naam hai.
function pushNameFromBubble(row, phone) {
  const lines = (row.innerText || "").split("\n").map((s) => s.trim()).filter(Boolean);
  const idx = lines.findIndex((l) => looksLikePhone(l) && digits(l) === digits(phone));
  if (idx > 0) {
    const name = lines[idx - 1].replace(/^~\s*/, "").trim();
    if (name && !looksLikePhone(name) && name.length <= 40) return name;
  }
  return "";
}

// Sirf naam seekhna (message export nahi karna)
function learnName(row) {
  const metaEl = row.matches(SEL.msgMeta) ? row : row.querySelector(SEL.msgMeta);
  const m = (metaEl?.getAttribute("data-pre-plain-text") || "").match(/^\[(.*?)\]\s*(.*?):\s*$/);
  if (m && looksLikePhone(m[2])) {
    const found = pushNameFromBubble(row, m[2]);
    if (found) nameBook.set(digits(m[2]), found);
  }
}

function parseRow(row) {
  const metaEl = row.matches(SEL.msgMeta) ? row : row.querySelector(SEL.msgMeta);
  if (!metaEl) return { time: "", sender: "", text: "[media / system message]" };

  const meta = metaEl.getAttribute("data-pre-plain-text") || "";
  const m = meta.match(/^\[(.*?)\]\s*(.*?):\s*$/); // "[2:08 AM, 12/6/2026] Rudra: "

  // v0.4: Reply mein pehle QUOTED message ka text hota hai, asli reply AAKHRI mein.
  const textEls = metaEl.querySelectorAll(SEL.msgText);
  const textEl = textEls[textEls.length - 1];
  const text = (textEl ? textEl.innerText : metaEl.innerText).replace(/\s*\n\s*/g, " ").trim();

  // v0.4: Number ki jagah naam
  let sender = m ? m[2] : "";
  if (looksLikePhone(sender)) {
    const found = pushNameFromBubble(row, sender);
    if (found) nameBook.set(digits(sender), found);
  }

  return { time: m ? m[1] : "", sender, text: text || "[media]" };
}

async function collectUnreadFromOpenChat(expected) {
  await waitForMessages(); // chat khulne ke baad messages load hone do
  const main = document.querySelector(SEL.main);
  const first = main && messageRows(main)[0];
  const scroller = first && findScroller(first);
  console.log("[unread-exporter]", headerName(), "| rows:", main ? messageRows(main).length : 0, "| scroller:", !!scroller);
  if (!first) return { messages: [], foundDivider: false, debug: "Chat mein koi text message nahi mila" };

  // 1) Bilkul neeche (latest message) tak jao.
  // v0.5: Chhoti chat mein scroll box nahi hota — tab bina scroll ke jo dikh raha hai wahi padhenge.
  if (scroller) {
    scroller.scrollTop = scroller.scrollHeight;
    await sleep(800);
  }

  let list = [];
  const seen = new Set();
  let foundDivider = false;

  for (let i = 0; i < CONFIG.maxScrollsPerChat; i++) {
    const divider = findDivider(main);
    const fresh = [];

    for (const row of messageRows(main)) {
      const id = rowKey(row);
      if (seen.has(id)) continue;
      // Divider ke UPAR wala message already padha hua hai -> skip
      // (v0.5: par usse bhejne wale ka NAAM seekh lo — naam aksar pehle message pe hi likha hota hai)
      if (divider && !(divider.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        learnName(row);
        continue;
      }
      seen.add(id);
      fresh.push(parseRow(row));
    }

    // Upar scroll karke jo naye mile woh purane hain -> list ke shuru mein jodo
    list = fresh.concat(list);

    if (divider) {
      foundDivider = true;
      break;
    }
    if (list.length >= expected + 50 || list.length >= CONFIG.maxMsgsPerChat) break;
    if (!scroller) break; // chhoti chat: ek baar padhna kaafi

    const before = scroller.scrollTop;
    scroller.scrollTop = Math.max(0, before - scroller.clientHeight * 0.8);
    await sleep(700);
    if (scroller.scrollTop === before) break; // top pe pahunch gaye
  }

  // Fallback: divider nahi mila toh badge ke count jitne aakhri messages
  if (!foundDivider && list.length > expected) list = list.slice(-expected);

  // v0.4: Saare messages padhne ke baad number -> naam bharo
  // (naam bubble pe sirf pehle message pe dikhta hai, jo scroll mein baad mein mil sakta hai)
  for (const msg of list) {
    const name = looksLikePhone(msg.sender) && nameBook.get(digits(msg.sender));
    if (name) msg.sender = `${name} (${msg.sender})`;
  }
  return { messages: list, foundDivider };
}

// ---------------------------------------------------------------------------
// PHASE 4: Markdown file banana aur download
// ---------------------------------------------------------------------------
function buildMarkdown(results) {
  const now = new Date();
  const total = results.reduce((s, r) => s + r.messages.length, 0);
  const lines = [`# Unread export — ${now.toLocaleString()}`, "", `${results.length} chats, ${total} messages`, ""];

  // v0.5: Sabse upar Smart Filter ka digest
  try {
    lines.push(digestToMarkdown(buildDigest(results)), "---", "", "## 📜 Saare unread messages", "");
  } catch (e) {
    console.error("[unread-exporter] digest error", e);
  }

  for (const r of results) {
    lines.push(`## ${r.name}${r.archived ? " (Archived)" : ""} — ${r.messages.length}`);
    if (r.note) lines.push(`_${r.note}_`);
    lines.push("");
    for (const m of r.messages) {
      const who = m.sender ? `${m.sender}: ` : "";
      const when = m.time ? `[${m.time}] ` : "";
      lines.push(`- ${when}${who}${m.text}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function download(text) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `unread-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------------------------------------------------------------------------
// PHASE 3: Ek list (main ya Archived) ke saare unread chats pe loop
// ---------------------------------------------------------------------------
async function exportList(label, archived, results) {
  showProgress(`${label}: unread chats dhoondh raha hoon...`);
  const chats = await collectUnreadChats();

  for (let i = 0; i < chats.length; i++) {
    if (stopRequested) return;
    const chat = chats[i];
    const guess = chat.titles[0];
    showProgress(`${label}: ${guess} (${chat.count} unread)`, i + 1, chats.length);

    const opened = await openChat(chat);
    if (!opened) {
      results.push({ name: guess, archived, messages: [], note: "Chat khul nahi payi, skip kiya." });
      continue;
    }

    const name = headerName() || guess; // asli naam header se
    const { messages, foundDivider, debug } = await collectUnreadFromOpenChat(chat.count);
    results.push({
      name,
      archived,
      messages,
      note: debug || (foundDivider ? "" : "Divider nahi mila — aakhri messages badge count ke hisaab se liye."),
    });
    await randomWait();
  }
}

async function exportUnread({ includeArchived = true } = {}) {
  if (running) return;
  running = true;
  stopRequested = false;
  const results = [];

  try {
    // 1) Main chat list
    await exportList("Chats", false, results);

    // 2) Archived list
    if (includeArchived && !stopRequested) {
      showProgress("Archived khol raha hoon...");
      if (await openArchived()) {
        await exportList("Archived", true, results);
        await closeArchived();
      } else {
        results.push({ name: "Archived", archived: true, messages: [], note: "Archived button nahi mila." });
      }
    }

    if (results.length === 0) {
      showProgress("Koi unread chat nahi mili.");
      return;
    }
    const md = buildMarkdown(results);
    download(md);
    const total = results.reduce((s, r) => s + r.messages.length, 0);
    showDone(stopRequested ? "Ruk gaya — jitna mila export hua" : "Export ho gaya! 🎉", md, results);
    keepBox = true; // AI buttons wala box khud band nahi hoga
  } catch (e) {
    console.error("[unread-exporter]", e);
    showProgress("Error: " + e.message);
  } finally {
    running = false;
    if (!keepBox) hideProgressLater();
    keepBox = false;
  }
}

// Popup se message aane pe shuru karo
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "EXPORT_UNREAD") {
    exportUnread({ includeArchived: msg.includeArchived !== false });
    sendResponse({ ok: true });
  }
});
