// Receives callback_query from Telegram when you press ✅ Correct / ❌ Wrong
// Then updates session status in shared state.

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).json({ ok: true });

  const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const CHAT_ID = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!BOT_TOKEN) return res.status(200).json({ ok: true });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { return res.status(200).json({ ok: true }); }
  }
  if (!body || typeof body !== 'object') return res.status(200).json({ ok: true });

  const sessions = globalThis.__tg_sessions || (globalThis.__tg_sessions = {});

  try {
    // Handle button presses
    if (body.callback_query) {
      const cq = body.callback_query;
      const data = cq.data || '';
      const callbackId = cq.id;
      const parts = data.split('|');
      const decision = parts[0];   // 'correct' | 'wrong'
      const sid = parts[1];

      if (sid && (decision === 'correct' || decision === 'wrong')) {
        sessions[sid] = { status: decision, created: Date.now() };

        // Answer callback (removes the loading spinner in Telegram)
        await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/answerCallbackQuery', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            callback_query_id: callbackId,
            text: decision === 'correct' ? '✅ Marked Correct' : '❌ Marked Wrong'
          })
        });

        // Replace inline keyboard with a confirmation and update status line
        if (cq.message && cq.message.chat && cq.message.chat.id) {
          const originalText = cq.message.text || '';
          const statusLine = decision === 'correct' ? '✅ Correct' : '❌ Wrong';
          let updated = originalText
            .replace(/\*Status:\* Pending ⏳/, '*Status:* ' + statusLine)
            .replace(/\*Status:\* Pending/, '*Status:* ' + statusLine);

          await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/editMessageText', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: cq.message.chat.id,
              message_id: cq.message.message_id,
              text: updated + '\n\n*RESPONSE:* ' + statusLine,
              parse_mode: 'Markdown'
            })
          });
        }
      }
    }
  } catch (err) {
    console.error('Webhook error:', err.message);
  }

  return res.status(200).json({ ok: true });
};
