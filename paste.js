// paste.js — Claude / ChatGPT / Gemini ki site pe chalta hai.
// Kaam: agar WhatsApp wale panel se abhi-abhi (2 min ke andar) koi AI button daba tha,
// toh exported text ko chat box mein KHUD daal do. Send nahi karta — Enter user dabata hai.

const PASTE_MAX_AGE_MS = 2 * 60 * 1000;

// Har site ka chat box (pehle specific, phir generic fallback)
const EDITOR_SELECTORS = [
  'div.ProseMirror[contenteditable="true"]', // Claude, ChatGPT
  "#prompt-textarea", // ChatGPT
  'rich-textarea div[contenteditable="true"]', // Gemini
  'div.ql-editor[contenteditable="true"]', // Gemini (purana)
  'div[contenteditable="true"][role="textbox"]',
  "textarea",
];

function pasteVisible(el) {
  const r = el.getBoundingClientRect();
  return r.width > 50 && r.height > 10;
}

function findEditor() {
  for (const sel of EDITOR_SELECTORS) {
    const el = [...document.querySelectorAll(sel)].find(pasteVisible);
    if (el) return el;
  }
  return null;
}

function editorText(el) {
  return el.tagName === "TEXTAREA" ? el.value : el.innerText;
}

function insertInto(el, text) {
  el.focus();
  const before = editorText(el).length;

  // Tareeka 1: asli paste jaisa event (ProseMirror / Quill isse achhe se lete hain)
  try {
    const dt = new DataTransfer();
    dt.setData("text/plain", text);
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  } catch (_) {}
  if (editorText(el).length > before + 20) return true;

  // Tareeka 2: textarea ke liye seedha value
  if (el.tagName === "TEXTAREA") {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return el.value.length > 20;
  }

  // Tareeka 3: purana insertText command
  try {
    document.execCommand("insertText", false, text);
  } catch (_) {}
  return editorText(el).length > before + 20;
}

function pasteToast(msg, ok) {
  const t = document.createElement("div");
  t.textContent = msg;
  t.style.cssText =
    "position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:12px 18px;" +
    "border-radius:12px;font:600 14px 'Segoe UI',system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);" +
    (ok ? "background:#0b3d2e;color:#7ae3c3;border:1px solid #00a884;" : "background:#3b2a14;color:#ffd27a;border:1px solid #e2b55a;");
  document.body.append(t);
  setTimeout(() => t.remove(), 7000);
}

async function runPaste() {
  let data;
  try {
    data = await chrome.storage.local.get("pendingPaste");
  } catch (_) {
    return;
  }
  const job = data && data.pendingPaste;
  if (!job || Date.now() - job.at > PASTE_MAX_AGE_MS) return;
  if (!location.hostname.endsWith(job.host)) return;

  // Ek hi baar use ho — dusre tab mein dobara paste na ho
  await chrome.storage.local.remove("pendingPaste");

  // Chat box load hone ka wait (max 20 sec)
  let editor = null;
  for (let i = 0; i < 80 && !editor; i++) {
    editor = findEditor();
    if (!editor) await new Promise((r) => setTimeout(r, 250));
  }
  if (!editor) {
    pasteToast("📋 Chat box nahi mila — text clipboard pe hai, Ctrl+V daba de.", false);
    return;
  }
  await new Promise((r) => setTimeout(r, 600)); // site ko poori tarah ready hone do
  const ok = insertInto(editor, job.text);
  pasteToast(
    ok ? "✅ WhatsApp ke unread messages daal diye — bas Enter daba!" : "📋 Khud paste nahi hua — Ctrl+V daba de (text clipboard pe hai).",
    ok
  );
}

runPaste();
