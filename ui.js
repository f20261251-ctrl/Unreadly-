// ui.js — WhatsApp page ke upar dikhne wala panel (progress + done).
// Shadow DOM mein bana hai: WhatsApp ka CSS isse nahi bigaad sakta, aur yeh WhatsApp ko nahi chhedta.
// Message ka text kabhi innerHTML se nahi daalte (sirf textContent) — taaki kisi message mein chhupa code na chale.

const UE_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; }
.panel {
  position: fixed; top: 16px; right: 16px; width: 344px; z-index: 2147483647;
  background: #111b21; color: #e9edef; border: 1px solid #233138; border-radius: 16px;
  box-shadow: 0 12px 40px rgba(0,0,0,.45); padding: 16px; animation: slideIn .35s cubic-bezier(.2,.9,.3,1.2);
}
@keyframes slideIn { from { opacity: 0; transform: translateY(-12px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes fadeOut { to { opacity: 0; transform: translateY(-8px); } }
.panel.out { animation: fadeOut .3s ease forwards; }
.top { display: flex; align-items: center; gap: 10px; }
.logo { width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg,#00a884,#05cd99);
  display: grid; place-items: center; flex: none; }
.logo svg { width: 18px; height: 18px; }
.ttl { font-size: 15px; font-weight: 700; line-height: 1.2; }
.sub { font-size: 12px; color: #8696a0; margin-top: 2px; }
.x { margin-left: auto; background: none; border: 0; color: #8696a0; font-size: 18px; cursor: pointer;
  width: 28px; height: 28px; border-radius: 8px; }
.x:hover { background: #202c33; color: #e9edef; }

/* progress */
.now { margin: 14px 0 8px; font-size: 13px; color: #d1d7db; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.now b { color: #e9edef; }
.bar { height: 8px; background: #202c33; border-radius: 99px; overflow: hidden; }
.fill { height: 100%; width: 0%; border-radius: 99px; transition: width .4s ease;
  background: repeating-linear-gradient(45deg,#00a884 0 10px,#05cd99 10px 20px); background-size: 28px 28px;
  animation: stripes 1s linear infinite; }
.fill.indet { width: 35% !important; animation: stripes 1s linear infinite, indet 1.3s ease-in-out infinite; }
@keyframes stripes { to { background-position: 28px 0; } }
@keyframes indet { 0% { margin-left: -35%; } 100% { margin-left: 100%; } }
.meta { display: flex; justify-content: space-between; font-size: 12px; color: #8696a0; margin-top: 8px; }
.btn { border: 1px solid #2a3942; background: #202c33; color: #e9edef; border-radius: 10px; padding: 8px 12px;
  font-size: 13px; font-weight: 600; cursor: pointer; transition: transform .1s, background .15s, filter .15s; }
.btn:hover { background: #2a3942; }
.btn:active { transform: scale(.97); }
.stop { margin-top: 12px; width: 100%; color: #f15c6d; border-color: #3b2a2e; }
.stop:hover { background: #2b1d21; }

/* done */
.check { width: 34px; height: 34px; border-radius: 50%; background: #00a884; display: grid; place-items: center;
  flex: none; animation: pop .45s cubic-bezier(.2,1.6,.4,1); }
.check svg { width: 18px; height: 18px; }
@keyframes pop { from { transform: scale(0); } to { transform: scale(1); } }
.chips { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
.chip { display: flex; align-items: center; gap: 8px; padding: 9px 10px; border-radius: 12px; background: #182229;
  border: 1px solid #233138; cursor: pointer; text-align: left; color: #e9edef; transition: border-color .15s, background .15s; }
.chip:hover { background: #1f2c34; }
.chip.on { border-color: var(--c); background: #1f2c34; }
.chip[disabled] { cursor: default; opacity: .75; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--c); flex: none; box-shadow: 0 0 10px var(--c); }
.num { font-size: 17px; font-weight: 800; }
.lbl { font-size: 11.5px; color: #8696a0; line-height: 1.1; }
.list { margin-top: 10px; max-height: 0; overflow: hidden; transition: max-height .3s ease; }
.list.open { max-height: 240px; overflow-y: auto; }
.item { padding: 8px 10px; border-left: 3px solid var(--c); background: #182229; border-radius: 8px; margin-bottom: 6px;
  font-size: 12.5px; line-height: 1.35; }
.item .g { font-weight: 700; font-size: 11.5px; color: #aebac1; margin-bottom: 2px; }
.item a { color: #53bdeb; word-break: break-all; }
.item .t { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.more { font-size: 11.5px; color: #8696a0; padding: 2px 4px 6px; }
.sec { font-size: 12px; color: #8696a0; margin: 14px 0 8px; font-weight: 600; letter-spacing: .3px; text-transform: uppercase; }
.ai { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.ai .btn { border: 0; color: #fff; padding: 10px 6px; }
.ai .btn:hover { filter: brightness(1.12); }
.claude { background: #d97757 !important; }
.chatgpt { background: #10a37f !important; }
.gemini { background: linear-gradient(135deg,#4285f4,#9b72cb,#d96570) !important; }
.row2 { display: flex; gap: 8px; margin-top: 8px; }
.row2 .btn { flex: 1; }
.toast { margin-top: 10px; font-size: 12.5px; padding: 8px 10px; border-radius: 10px; background: #0b3d2e; color: #7ae3c3;
  display: none; animation: slideIn .25s ease; }
.toast.err { background: #3b1d22; color: #f7a1ab; }
.toast.show { display: block; }
.foot { margin-top: 12px; font-size: 11px; color: #667781; text-align: center; }
::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-thumb { background: #374248; border-radius: 6px; }
`;

const UE_ICON_DOWN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
const UE_ICON_CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

const AI_SITES = [
  { label: "Claude", cls: "claude", url: "https://claude.ai/new", host: "claude.ai" },
  { label: "ChatGPT", cls: "chatgpt", url: "https://chatgpt.com/", host: "chatgpt.com" },
  { label: "Gemini", cls: "gemini", url: "https://gemini.google.com/app", host: "gemini.google.com" },
];

let ueHost = null;
let ueRoot = null;
let ueHideTimer = null;

function ueEl(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function uePanel() {
  clearTimeout(ueHideTimer);
  if (!ueHost || !document.body.contains(ueHost)) {
    ueHost = document.createElement("div");
    ueHost.id = "unread-exporter-host";
    ueRoot = ueHost.attachShadow({ mode: "open" });
    document.body.append(ueHost);
  }
  ueRoot.innerHTML = "";
  const style = document.createElement("style");
  style.textContent = UE_CSS;
  const panel = ueEl("div", "panel");
  ueRoot.append(style, panel);
  return panel;
}

function ueClose() {
  const p = ueRoot?.querySelector(".panel");
  if (!p) return;
  p.classList.add("out");
  setTimeout(() => {
    ueHost?.remove();
    ueHost = null;
    ueRoot = null;
  }, 300);
}

function ueHeader(panel, { iconHtml, iconCls, title, sub, closable }) {
  const top = ueEl("div", "top");
  const icon = ueEl("div", iconCls);
  icon.innerHTML = iconHtml; // sirf hamara apna SVG
  const txt = ueEl("div");
  const t = ueEl("div", "ttl", title);
  const s = ueEl("div", "sub", sub || "");
  txt.append(t, s);
  top.append(icon, txt);
  if (closable) {
    const x = ueEl("button", "x", "✕");
    x.title = "Band karo";
    x.onclick = ueClose;
    top.append(x);
  }
  panel.append(top);
  return { title: t, sub: s };
}

// Text mein links ko clickable banao — bina innerHTML ke
function ueLinkify(parent, text) {
  const parts = String(text).split(/(https?:\/\/[^\s]+)/g);
  for (const part of parts) {
    if (/^https?:\/\//.test(part)) {
      const a = ueEl("a", null, part);
      a.href = part;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      parent.append(a);
    } else if (part) {
      parent.append(document.createTextNode(part));
    }
  }
}

// ---------------------------------------------------------------------------
// Progress panel. content.js isse showProgress(text, current, total) se bulata hai.
// ---------------------------------------------------------------------------
let ueProg = null;
function showProgress(text, current, total) {
  if (!ueProg || !ueRoot?.querySelector(".prog")) {
    const panel = uePanel();
    panel.classList.add("prog");
    const h = ueHeader(panel, { iconHtml: UE_ICON_DOWN, iconCls: "logo", title: "Unread export ho raha hai", sub: "Mouse/keyboard ko haath mat lagana 🙏" });
    const now = ueEl("div", "now");
    const bar = ueEl("div", "bar");
    const fill = ueEl("div", "fill indet");
    bar.append(fill);
    const meta = ueEl("div", "meta");
    const left = ueEl("span", null, "");
    const right = ueEl("span", null, "");
    meta.append(left, right);
    const stop = ueEl("button", "btn stop", "■  Stop");
    stop.onclick = () => {
      stopRequested = true;
      stop.textContent = "Ruk raha hai...";
      stop.disabled = true;
    };
    panel.append(now, bar, meta, stop);
    ueProg = { h, now, fill, left, right };
  }
  ueProg.now.textContent = "";
  ueProg.now.append(document.createTextNode(text));
  if (total) {
    const pct = Math.round((current / total) * 100);
    ueProg.fill.classList.remove("indet");
    ueProg.fill.style.width = pct + "%";
    ueProg.left.textContent = `${current}/${total} chats`;
    ueProg.right.textContent = pct + "%";
  } else {
    ueProg.fill.classList.add("indet");
    ueProg.fill.style.width = "";
    ueProg.left.textContent = "Dhoondh raha hoon...";
    ueProg.right.textContent = "";
  }
}

function hideProgressLater(ms = 6000) {
  clearTimeout(ueHideTimer);
  ueHideTimer = setTimeout(() => {
    ueProg = null;
    ueClose();
  }, ms);
}

// ---------------------------------------------------------------------------
// Copy helper
// ---------------------------------------------------------------------------
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    ta.remove();
    return ok;
  }
}

// ---------------------------------------------------------------------------
// Done panel: stats chips (click = list khulti hai) + AI buttons
// ---------------------------------------------------------------------------
function showDone(summaryText, markdown, results) {
  ueProg = null;
  const panel = uePanel();
  const chats = results.length;
  const total = results.reduce((s, r) => s + r.messages.length, 0);
  ueHeader(panel, {
    iconHtml: UE_ICON_CHECK,
    iconCls: "check",
    title: summaryText || "Export ho gaya!",
    sub: `${chats} chats · ${total} messages · file saved ✓`,
    closable: true,
  });

  let digest = null;
  try {
    digest = buildDigest(results);
  } catch (e) {
    console.error("[unread-exporter] digest", e);
  }

  if (digest) {
    const cats = [
      { key: "action", label: "Action", c: "#f15c6d" },
      { key: "exam", label: "Exam info", c: "#ffbc2d" },
      { key: "useful", label: "Kaam ki baat", c: "#00a884" },
      { key: "noise", label: "Noise / baatchit", c: "#8696a0" },
    ];
    const chipsEl = ueEl("div", "chips");
    const list = ueEl("div", "list");
    let openKey = null;

    for (const cat of cats) {
      const n = cat.key === "noise" ? digest.counts.noise + digest.counts.other : digest.buckets[cat.key].length;
      const chip = ueEl("button", "chip");
      chip.style.setProperty("--c", cat.c);
      const dot = ueEl("span", "dot");
      const txt = ueEl("span");
      txt.append(ueEl("div", "num", String(n)), ueEl("div", "lbl", cat.label));
      chip.append(dot, txt);
      if (cat.key === "noise" || n === 0) {
        chip.disabled = true;
      } else {
        chip.title = "Click karke dekh";
        chip.onclick = () => {
          const same = openKey === cat.key;
          chipsEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("on"));
          list.innerHTML = "";
          if (same) {
            openKey = null;
            list.classList.remove("open");
            return;
          }
          openKey = cat.key;
          chip.classList.add("on");
          const items = digest.buckets[cat.key];
          for (const it of items.slice(0, 8)) {
            const item = ueEl("div", "item");
            item.style.setProperty("--c", cat.c);
            const where = it.groups.length > 1 ? `${it.groups[0]} +${it.groups.length - 1}` : it.groups[0];
            item.append(ueEl("div", "g", `${where}${it.sender ? " · " + it.sender : ""}${it.question ? "  ❓" : ""}`));
            const t = ueEl("div", "t");
            ueLinkify(t, it.text);
            item.append(t);
            list.append(item);
          }
          if (items.length > 8) list.append(ueEl("div", "more", `+${items.length - 8} aur — poori list .md file mein`));
          list.classList.add("open");
        };
      }
      chipsEl.append(chip);
    }
    panel.append(chipsEl, list);
  }

  panel.append(ueEl("div", "sec", "AI se summary banwao"));
  const ai = ueEl("div", "ai");
  const toast = ueEl("div", "toast");
  const say = (msg, err) => {
    toast.textContent = msg;
    toast.className = "toast show" + (err ? " err" : "");
  };
  for (const site of AI_SITES) {
    const b = ueEl("button", "btn " + site.cls, site.label);
    b.onclick = async () => {
      const text = AI_PROMPT + markdown;
      const ok = await copyText(text); // backup: clipboard pe bhi rahe
      // v0.7: AI ki site pe paste.js isse uthake chat box mein khud daal dega
      let job = false;
      try {
        await chrome.storage.local.set({ pendingPaste: { text, host: site.host, at: Date.now() } });
        job = true;
      } catch (_) {}
      window.open(site.url, "_blank");
      if (job) say(`🚀 ${site.label} khul raha hai — text khud chat box mein aa jayega, bas Enter dabana.`);
      else if (ok) say(`✅ Copy ho gaya! ${site.label} ke tab mein Ctrl+V daba, phir Enter.`);
      else say("😕 Copy nahi hua. Downloads wali .md file kholke khud copy kar le.", true);
    };
    ai.append(b);
  }
  panel.append(ai);

  const row2 = ueEl("div", "row2");
  const copyOnly = ueEl("button", "btn", "📋  Sirf copy");
  copyOnly.onclick = async () => {
    const ok = await copyText(AI_PROMPT + markdown);
    say(ok ? "✅ Copy ho gaya — jahan chahe paste kar." : "😕 Copy nahi hua.", !ok);
  };
  const again = ueEl("button", "btn", "⬇  Dobara download");
  again.onclick = () => download(markdown);
  row2.append(copyOnly, again);
  panel.append(row2, toast, ueEl("div", "foot", "Read-only · kuch bhi kisi server pe nahi gaya"));

  // Popup ke "Pichhla export" card ke liye summary save karo
  try {
    chrome.storage?.local?.set({
      lastRun: {
        when: Date.now(),
        chats,
        messages: total,
        action: digest ? digest.buckets.action.length : 0,
        exam: digest ? digest.buckets.exam.length : 0,
      },
    });
  } catch (_) {}
}

if (typeof module !== "undefined") module.exports = {};
