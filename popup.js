// popup.js — popup ka dimaag.
// 1) Batata hai ki WhatsApp Web khula hai ya nahi
// 2) Archived toggle yaad rakhta hai
// 3) Pichhle export ka summary dikhata hai
// 4) Button dabane pe content.js ko "shuru karo" bolta hai

const $ = (id) => document.getElementById(id);
const WA = "https://web.whatsapp.com";
let waTab = null;

function setStatus(kind, text, linkText) {
  const s = $("status");
  s.className = "status " + kind;
  $("statusText").textContent = text + (linkText ? " " : "");
  if (linkText) {
    const a = document.createElement("a");
    a.textContent = linkText;
    a.onclick = () => chrome.tabs.create({ url: WA });
    $("statusText").append(a);
  }
}

function say(text, err) {
  $("msg").textContent = text;
  $("msg").className = "msg" + (err ? " err" : "");
}

function timeAgo(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return "abhi abhi";
  if (m < 60) return `${m} min pehle`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ghante pehle`;
  return `${Math.round(h / 24)} din pehle`;
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.url && tab.url.startsWith(WA)) {
    waTab = tab;
    setStatus("ok", "WhatsApp Web ready hai");
  } else {
    setStatus("bad", "Yeh WhatsApp tab nahi hai.", "WhatsApp Web khol →");
    $("go").disabled = true;
  }

  const { includeArchived = true, lastRun } = await chrome.storage.local.get(["includeArchived", "lastRun"]);
  $("archived").checked = includeArchived;

  if (lastRun) {
    $("last").style.display = "block";
    $("lChats").textContent = lastRun.chats;
    $("lMsgs").textContent = lastRun.messages;
    $("lAction").textContent = lastRun.action;
    $("lExam").textContent = lastRun.exam;
    $("lWhen").textContent = "🕒 " + timeAgo(lastRun.when);
  }
}

$("archived").addEventListener("change", (e) => chrome.storage.local.set({ includeArchived: e.target.checked }));

$("go").addEventListener("click", async () => {
  if (!waTab) return;
  $("go").disabled = true;
  $("go").textContent = "⏳ Shuru ho raha hai...";
  try {
    await chrome.tabs.sendMessage(waTab.id, { type: "EXPORT_UNREAD", includeArchived: $("archived").checked });
    say("✅ Chal pada! WhatsApp page pe progress dekh. Yeh popup band kar sakta hai.");
    $("go").textContent = "✅ Chal raha hai";
  } catch (e) {
    say("WhatsApp tab se baat nahi hui. Tab ko F5 se refresh kar, phir dobara try kar.", true);
    $("go").disabled = false;
    $("go").textContent = "⚡ Export unread";
  }
});

init();
