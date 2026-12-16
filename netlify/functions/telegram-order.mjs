// Mini Market — Buyurtmalarni Telegram botga (rasmi, ma'lumoti va telefon raqami bilan) yuborish.
// Netlify Environment Variables:
//   TELEGRAM_BOT_TOKEN  (@BotFather bergan token)
//   TELEGRAM_CHAT_ID    (Xabar boradigan chat/kanal/guruh ID raqami)

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const str = (v, n = 300) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim().slice(0, n);
const escHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const money = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function dataUrlToBlob(dataUrl) {
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || '');
  if (!m) return null;
  const bytes = Buffer.from(m[2], 'base64');
  return { blob: new Blob([bytes], { type: m[1] }), ext: m[1].split('/')[1] || 'jpg' };
}

function buildMessage(payload) {
  const order = payload.order || {};
  const buyer = payload.buyer || {};
  const items = Array.isArray(payload.items) ? payload.items : [];

  const phoneDigits = str(buyer.phone, 20).replace(/\D/g, '');
  const phonePretty = phoneDigits.length === 9
    ? `+998 ${phoneDigits.slice(0, 2)} ${phoneDigits.slice(2, 5)} ${phoneDigits.slice(5, 7)} ${phoneDigits.slice(7, 9)}`
    : (str(buyer.phone, 30) || 'Kiritilmagan');

  const lines = [
    `🛒 <b>YANGI BUYURTMA!</b> <code>#${escHtml(str(order.id, 30) || 'yangi')}</code>`,
    ``,
    `👤 <b>Xaridor:</b> ${escHtml(str(buyer.name, 80) || 'Mehmon')}`,
    `📞 <b>Telefon:</b> <code>${escHtml(phonePretty)}</code>`,
  ];

  if (buyer.identity) lines.push(`🆔 <b>Akkaunt:</b> ${escHtml(str(buyer.identity, 80))}`);
  if (order.pickup) lines.push(`📍 <b>Topshirish punkti:</b> ${escHtml(str(order.pickup, 120))}`);
  if (order.paymentMethod) {
    const pmMap = { card: 'Bank kartasi', phone: 'Telefon raqami', cash: "Olinganda to'lanadi", installment: "Muddatli to'lov" };
    const pm = pmMap[order.paymentMethod] || order.paymentMethod;
    lines.push(`💳 <b>To'lov usuli:</b> ${escHtml(pm)}`);
  }

  lines.push('', `📦 <b>Mahsulotlar:</b>`);
  items.slice(0, 6).forEach((it, idx) => {
    const qty = Math.max(1, Number(it.qty) || 1);
    const price = Number(it.price) || 0;
    const opts = [it.color, it.memory].filter(Boolean).join(', ');
    lines.push(`${idx + 1}. <b>${escHtml(str(it.title, 120))}</b>${opts ? ` (${escHtml(opts)})` : ''}`);
    lines.push(`   Soni: ${qty} dona · Narxi: <b>${money(price * qty)} so'm</b>`);
    if (it.category || it.brand) {
      lines.push(`   Toifa: ${escHtml(str(it.category, 40))}${it.brand ? ` · Brend: ${escHtml(str(it.brand, 40))}` : ''}`);
    }
    if (it.specs) {
      lines.push(`   Ma'lumot: ${escHtml(str(it.specs, 180))}`);
    }
  });

  if (items.length > 6) {
    lines.push(`... va yana ${items.length - 6} ta mahsulot`);
  }

  lines.push('');
  if (order.promoCode) lines.push(`🎟️ <b>Promo-kod:</b> ${escHtml(str(order.promoCode, 30))} (-${money(order.promoDiscount)} so'm)`);
  if (order.bonusUsed) lines.push(`🎁 <b>Bonus ishlatildi:</b> -${money(order.bonusUsed)} so'm`);
  lines.push(`🚚 <b>Yetkazish:</b> ${Number(order.ship) > 0 ? money(order.ship) + " so'm" : 'Bepul'}`);
  lines.push(`💰 <b>Jami summa:</b> <b>${money(order.total)} so'm</b>`);
  if (buyer.comment) lines.push(`💬 <b>Izoh:</b> ${escHtml(str(buyer.comment, 200))}`);
  lines.push(`🕒 <i>${new Date().toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' })}</i>`);

  return lines.join('\n');
}

async function tgCall(token, method, body, isForm = false) {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const res = await fetch(url, isForm
    ? { method: 'POST', body }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `Telegram HTTP ${res.status}`);
  }
  return data;
}

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return json({ ok: false, configured: false, error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured' }, 503);
  }

  let body;
  try { body = await req.json(); } catch (e) { return json({ error: 'bad_json' }, 400); }

  if (body && body.mode === 'test') {
    try {
      await tgCall(token, 'sendMessage', {
        chat_id: chatId,
        text: '✅ <b>Mini Market</b> Telegram bot muvaffaqiyatli ulandi! Endi buyurtmalar shu yerga keladi.',
        parse_mode: 'HTML',
      });
      return json({ ok: true });
    } catch (e) {
      return json({ ok: false, error: e.message }, 502);
    }
  }

  const items = Array.isArray(body && body.items) ? body.items : [];
  if (!items.length) return json({ error: 'no_items' }, 400);

  const fullText = buildMessage(body);
  const caption = fullText.length > 1000 ? fullText.slice(0, 990) + '…' : fullText;
  const firstImg = str(items[0] && items[0].image, 200000);
  const origin = str(body && body.origin, 200);

  try {
    let photoSent = false;
    if (firstImg.startsWith('data:image/')) {
      const parsed = dataUrlToBlob(firstImg);
      if (parsed) {
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('photo', parsed.blob, `product.${parsed.ext}`);
        form.append('caption', caption);
        form.append('parse_mode', 'HTML');
        await tgCall(token, 'sendPhoto', form, true);
        photoSent = true;
      }
    } else if (/^https?:\/\//i.test(firstImg)) {
      await tgCall(token, 'sendPhoto', { chat_id: chatId, photo: firstImg, caption, parse_mode: 'HTML' });
      photoSent = true;
    } else if (firstImg && /^https?:\/\//i.test(origin) && !/localhost|127\.0\.0\.1/.test(origin)) {
      const fullUrl = origin.replace(/\/+$/, '') + '/' + firstImg.replace(/^\/+/, '');
      await tgCall(token, 'sendPhoto', { chat_id: chatId, photo: fullUrl, caption, parse_mode: 'HTML' });
      photoSent = true;
    }

    if (!photoSent) {
      await tgCall(token, 'sendMessage', { chat_id: chatId, text: fullText, parse_mode: 'HTML' });
    } else if (fullText.length > 1000) {
      await tgCall(token, 'sendMessage', { chat_id: chatId, text: fullText, parse_mode: 'HTML' });
    }

    return json({ ok: true, photoSent });
  } catch (e) {
    // Agar rasm yuklashda xato bo'lsa, matnli xabar albatta yuboriladi
    try {
      await tgCall(token, 'sendMessage', { chat_id: chatId, text: fullText, parse_mode: 'HTML' });
      return json({ ok: true, photoSent: false, fallback: true });
    } catch (e2) {
      return json({ ok: false, error: e2.message }, 502);
    }
  }
};

export const config = { path: '/api/telegram-order' };
