# Unread Exporter (personal)

Ek click mein WhatsApp Web ke saare chats ke sirf **unread** messages ek Markdown file mein.

## Install (Phase 0)
1. Yeh folder (`unread-exporter`) kahin save kar.
2. Chrome mein `chrome://extensions` khol, **Developer mode** on kar.
3. **Load unpacked** daba ke yeh folder chun.
4. `web.whatsapp.com` khol (pehle se khula ho toh F5 se refresh kar).
5. Toolbar mein extension icon > **Export unread**.

## Dhyan rakh
- Har unread chat khulegi, toh woh "read" ho jayegi.
- Archived chats bhi padhta hai (popup mein checkbox se band kar sakta hai).
- Photo/video/sticker ki jagah `[media]` likha aayega.
- Sirf padhta hai. Koi message nahi bhejta. Koi data kisi server pe nahi jaata.

## Kuch toota?
Saare selectors `content.js` ke upar `SEL` object mein hain. WhatsApp ke update ke baad kuch kaam na kare toh:
1. WhatsApp tab pe F12 > Console mein `[unread-exporter]` wale errors dekh.
2. Jis cheez ka selector toota ho, usse Inspect karke `SEL` mein naya selector daal.

Tip: Console ke upar "top" dropdown mein extension ka naam chun, tab tu content.js ke functions (jaise `collectUnreadChats()`) seedha console se test kar sakta hai.

## v0.7: Auto-paste
- AI button dabane pe Claude/ChatGPT/Gemini ke chat box mein text khud aa jaata hai. Bas Enter dabao.
- Na aaye toh text clipboard pe bhi hai: Ctrl+V.

## v0.6: naya look
- Dark popup: toggle switch, WhatsApp status, pichhle export ka card.
- Page pe panel: progress bar, aur done hone pe click karne wale category chips + Claude/ChatGPT/Gemini buttons.

## v0.5 mein naya
- **Smart Filter:** File ke upar 🔴 Action / 🟡 Exam / 🟢 Kaam ki baatein / ⚪ Noise — bina AI ke, keywords se.
- **AI picker:** Export ke baad Claude / ChatGPT / Gemini button. Dabate hi text + prompt copy hota hai aur AI ki site khulti hai. Wahan Ctrl+V, phir Enter.
- Chhoti chats (bina scroll wali) ab bhi padhi jaati hain.
- Divider ke upar wale messages se naam seekhta hai, taaki number ki jagah naam aaye.
