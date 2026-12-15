/* ============================================================================
   MINI MARKET PRO — Universal + Next-Gen E-Commerce Features
   ============================================================================ */
(function () {
  'use strict';

  const MB = window.MB;
  if (!MB) return;

  const $ = s => document.querySelector(s);
  const esc = MB.esc;
  const store = MB.store;

  /* ---------------- Currency & Formatting ---------------- */
  const CURRENCIES = {
    UZS: { rate: 1, sym: "so'm", prefix: false, dec: 0 },
    USD: { rate: 1 / 12800, sym: '$', prefix: true, dec: 2 },
    RUB: { rate: 1 / 135, sym: '₽', prefix: false, dec: 0 }
  };
  let curCode = localStorage.getItem('mb_currency') || 'UZS';
  if (!CURRENCIES[curCode]) curCode = 'UZS';

  function fmtNum(n, dec) {
    const fixed = dec ? Number(n).toFixed(dec) : String(Math.round(n));
    const parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join('.');
  }

  function formatCur(uzs) {
    const c = CURRENCIES[curCode];
    const v = Number(uzs || 0) * c.rate;
    const num = fmtNum(v, c.dec);
    return c.prefix ? (c.sym + num) : (num + ' ' + c.sym);
  }

  function applyCurrencyToDom(root) {
    const scope = root || document;
    const selectors = '.price b, .price s, .inst, .pd-price b, .pd-price s, .pd-inst mark, .pdbar .p b, .pdbar .p s, .aprod-price b, .aprod-price s, .aprod-inst, .flash-pr b, .flash-pr s, .sumrow span:last-child, .r2 b, .pr, .my-order .oh b, .co-item-price b, .co-item-price s, .co-sum-row span:last-child, .co-total b, .co-rec-card span';
    if (curCode === 'UZS') {
      scope.querySelectorAll(selectors).forEach(el => {
        if (el.dataset.uzsRaw) { el.textContent = el.dataset.uzsRaw; delete el.dataset.uzsRaw; }
      });
      return;
    }
    scope.querySelectorAll(selectors).forEach(el => {
      if (!el.dataset.uzsRaw) {
        const txt = el.textContent;
        if (!/so'm|^\s*\d[\d\s]+$/.test(txt)) return;
        el.dataset.uzsRaw = txt;
      }
      const raw = el.dataset.uzsRaw;
      el.textContent = raw.replace(/(\d[\d\s]*)\s*(so'm)?/g, (m, numStr, unit) => {
        const clean = parseInt(numStr.replace(/\s+/g, ''), 10);
        if (!clean || clean < 100) return m;
        if (!unit && !el.closest('.aprod-price') && !el.closest('.pd-price')) return m;
        return formatCur(clean);
      });
    });
  }

  /* ---------------- Shared Pro Modal Host ---------------- */
  let proModalEl = null;
  function ensureProModal() {
    if (proModalEl) return proModalEl;
    proModalEl = document.createElement('div');
    proModalEl.id = 'proModal';
    proModalEl.className = 'pro-modal';
    proModalEl.setAttribute('role', 'dialog');
    proModalEl.setAttribute('aria-modal', 'true');
    proModalEl.innerHTML = `<div class="pro-card" id="proModalCard"><button type="button" class="pro-close" id="proModalClose" aria-label="Yopish"><svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div id="proModalBody"></div></div>`;
    document.body.appendChild(proModalEl);
    proModalEl.addEventListener('click', e => {
      if (e.target === proModalEl || e.target.closest('#proModalClose')) closeProModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && proModalEl.classList.contains('on')) closeProModal();
    });
    return proModalEl;
  }

  function openProModal(html, size = '') {
    const m = ensureProModal();
    const card = $('#proModalCard');
    card.className = 'pro-card' + (size ? ' ' + size : '');
    const body = $('#proModalBody');
    body.onclick = null;
    body.innerHTML = html;
    m.classList.add('on');
    applyCurrencyToDom(card);
  }

  function closeProModal() {
    if (proModalEl) proModalEl.classList.remove('on');
  }

  /* ---------------- Notifications & Wallet & Quests ---------------- */
  const walletKey = () => MB.ukey('mb_wallet');
  const notifKey = () => MB.ukey('mb_notifs');
  const questKey = () => MB.ukey('mb_quests');

  function getWallet() {
    let w = store.get(walletKey(), null);
    if (!w) {
      w = { points: 15000, coupons: [], history: [{ at: Date.now(), text: "Xush kelibsiz bonusi", delta: 15000 }] };
      store.set(walletKey(), w);
    }
    return w;
  }
  function saveWallet(w) { store.set(walletKey(), w); }

  function addWalletPoints(delta, text) {
    const w = getWallet();
    w.points = Math.max(0, (w.points || 0) + delta);
    w.history = [{ at: Date.now(), text, delta }, ...(w.history || [])].slice(0, 25);
    saveWallet(w);
  }

  function addCoupon(code, label, type, value, min = 0) {
    const w = getWallet();
    w.coupons = w.coupons || [];
    if (!w.coupons.some(c => c.code === code)) {
      w.coupons.unshift({ code, label, type, value, min, at: Date.now() });
      saveWallet(w);
    }
  }

  function getNotifs() {
    let list = store.get(notifKey(), null);
    if (!list) {
      list = [{
        id: 'n_welcome', title: "Mini Market Pro'ga xush kelibsiz!",
        body: "Hamyoningizga 15 000 so'm boshlang'ich bonus qo'shildi. Omad g'ildiragini aylantiring!",
        at: Date.now(), unread: true
      }];
      store.set(notifKey(), list);
    }
    return list;
  }
  function pushNotif(title, body) {
    const list = getNotifs();
    list.unshift({ id: 'n_' + Date.now().toString(36), title, body, at: Date.now(), unread: true });
    store.set(notifKey(), list.slice(0, 30));
    renderNotifBadge();
  }
  function renderNotifBadge() {
    const el = $('#notifcnt');
    if (!el) return;
    const unread = getNotifs().filter(n => n.unread).length;
    el.textContent = unread || '';
  }

  const QUEST_DEFS = [
    { id: 'q_fav', title: "Mahsulotni sevimlilarga qo'shing", reward: 5000 },
    { id: 'q_cmp', title: "Kamida 2 ta mahsulotni taqqoslang", reward: 7000 },
    { id: 'q_pk', title: "Topshirish punktini tanlang", reward: 5000 },
    { id: 'q_ai', title: "Market AI bilan suhbatlashing", reward: 8000 }
  ];
  function completeQuest(id) {
    const q = store.get(questKey(), {});
    if (q[id]) return;
    const def = QUEST_DEFS.find(x => x.id === id);
    if (!def) return;
    q[id] = Date.now();
    store.set(questKey(), q);
    addWalletPoints(def.reward, `Kvest: ${def.title}`);
    pushNotif("Kvest bajarildi!", `"${def.title}" uchun +${MB.money(def.reward)} so'm bonus oldingiz.`);
    MB.toast(`Kvest bajarildi! +${MB.money(def.reward)} so'm bonus`);
  }

  /* ---------------- 1. Theme & Currency & Scroll & Back-to-Top ---------------- */
  function initThemeAndCurrency() {
    const btn = $('#themeToggle');
    const applyTheme = t => {
      if (t === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('mb_theme', t);
      if (btn) btn.textContent = t === 'dark' ? '☀️' : '🌙';
    };
    applyTheme(localStorage.getItem('mb_theme') === 'dark' ? 'dark' : 'light');
    btn?.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      MB.toast(next === 'dark' ? 'Tungi rejim yoqildi' : 'Kunduzgi rejim yoqildi');
    });

    const curSel = $('#siteCurrency');
    if (curSel) {
      curSel.value = curCode;
      curSel.addEventListener('change', () => {
        curCode = curSel.value;
        localStorage.setItem('mb_currency', curCode);
        MB.renderAll();
        renderFlashDeals();
        renderRecentlyViewed();
        applyCurrencyToDom();
        MB.toast('Valyuta: ' + curCode);
      });
    }

    const prog = $('#scrollProgress'), btt = $('#backToTop');
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (prog) prog.style.width = (h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0) + '%';
      if (btt) btt.classList.toggle('on', window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    btt?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    onScroll();
  }

  /* ---------------- 2. Search Autocomplete + History + Voice + Visual Search ---------------- */
  function initSearchEnhancements() {
    const qInput = $('#q'), drop = $('#searchDrop'), sform = $('#sform');
    if (!qInput || !drop || !sform) return;
    const TREND = ['iPhone', 'Samsung', 'Quloqchin', 'Soat', 'Choynak', 'Dazmol', 'Xiaomi'];

    const getHist = () => store.get('mb_search_hist', []);
    const pushHist = term => {
      const t = String(term || '').trim();
      if (t.length < 2) return;
      const list = [t, ...getHist().filter(x => x.toLowerCase() !== t.toLowerCase())].slice(0, 8);
      store.set('mb_search_hist', list);
    };

    function renderDrop() {
      const val = qInput.value.trim().toLowerCase();
      const hist = getHist();
      const P = MB.getP();
      let html = '';
      if (!val) {
        if (hist.length) {
          html += `<div class="sd-sec"><div class="sd-hd"><span>Oxirgi qidiruvlar</span><button type="button" data-sd-clear>Tozalash</button></div><div class="sd-tags">${hist.map(h => `<button type="button" class="sd-tag" data-sd-q="${esc(h)}">🕒 ${esc(h)}<span class="rm-h" data-sd-rm="${esc(h)}">×</span></button>`).join('')}</div></div>`;
        }
        html += `<div class="sd-sec"><div class="sd-hd"><span>Ommabop so'rovlar</span></div><div class="sd-tags">${TREND.map(t => `<button type="button" class="sd-tag" data-sd-q="${esc(t)}">🔥 ${esc(t)}</button>`).join('')}</div></div>`;
      } else {
        const matches = P.filter(x => (x.t + ' ' + x.b + ' ' + x.c).toLowerCase().includes(val)).slice(0, 6);
        if (matches.length) {
          html += `<div class="sd-sec"><div class="sd-hd"><span>Mahsulotlar (${matches.length})</span></div>${matches.map(x => `<button type="button" class="sd-item" data-sd-id="${x.id}"><img src="${MB.imgSrc(x)}" alt=""><div><b>${esc(x.t)}</b><small>${esc(x.c)} · ${esc(x.b)}</small></div><span class="sd-pr">${formatCur(x.p)}</span></button>`).join('')}</div>`;
        } else {
          html += `<div class="sd-sec"><div class="sd-hd"><span>Mos mahsulot topilmadi</span></div><p style="font-size:13px;color:var(--mut);padding:6px">Boshqa so'z bilan qidiring yoki AI yordamchidan so'rang.</p></div>`;
        }
      }
      drop.innerHTML = html;
      drop.hidden = false;
    }

    qInput.addEventListener('focus', renderDrop);
    qInput.addEventListener('input', renderDrop);
    sform.addEventListener('submit', () => { pushHist(qInput.value); drop.hidden = true; });
    drop.addEventListener('click', e => {
      const rm = e.target.closest('[data-sd-rm]');
      if (rm) {
        e.stopPropagation();
        store.set('mb_search_hist', getHist().filter(x => x !== rm.dataset.sdRm));
        renderDrop();
        return;
      }
      if (e.target.closest('[data-sd-clear]')) {
        store.set('mb_search_hist', []);
        renderDrop();
        return;
      }
      const qBtn = e.target.closest('[data-sd-q]');
      if (qBtn) {
        qInput.value = qBtn.dataset.sdQ;
        MB.leaveDetail();
        MB.getS().q = qBtn.dataset.sdQ;
        MB.renderGrid();
        pushHist(qBtn.dataset.sdQ);
        drop.hidden = true;
        document.querySelector('.layout')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      const idBtn = e.target.closest('[data-sd-id]');
      if (idBtn) {
        drop.hidden = true;
        MB.openDetail(+idBtn.dataset.sdId);
      }
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.search-wrap')) drop.hidden = true;
    });

    // Voice Search
    const vBtn = $('#voiceSearchBtn');
    vBtn?.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { MB.toast("Brauzer ovozli qidiruvni qo'llamaydi"); return; }
      const rec = new SR();
      const lang = window.mbSiteLang === 'ru' ? 'ru-RU' : window.mbSiteLang === 'en' ? 'en-US' : 'uz-UZ';
      rec.lang = lang;
      rec.interimResults = false;
      vBtn.classList.add('listening');
      MB.toast('Gapiring…');
      rec.onresult = ev => {
        const text = (ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || '';
        qInput.value = text;
        MB.leaveDetail();
        MB.getS().q = text.trim();
        MB.renderGrid();
        pushHist(text);
        drop.hidden = true;
        MB.toast('Qidirildi: ' + text);
      };
      rec.onerror = () => MB.toast('Ovoz aniqlanmadi');
      rec.onend = () => vBtn.classList.remove('listening');
      rec.start();
    });

    // Visual / Color Search
    $('#visualSearchBtn')?.addEventListener('click', openVisualSearch);
  }

  /* ---------------- 3. Visual & Color Search Modal (New Feature!) ---------------- */
  const COLOR_MAP = [
    { name: 'Qora', hex: '#1B1B1F', keys: ['qora', 'black', 'titanium', 'phantom', 'ink'] },
    { name: 'Oq / Kumush', hex: '#E5E7EB', keys: ['oq', 'silver', 'kumush', 'white', 'sham'] },
    { name: "Ko'k / Moviy", hex: '#2563EB', keys: ['moviy', "ko'k", 'blue', 'neon', 'a7', 'poco'] },
    { name: 'Yashil', hex: '#10B981', keys: ['yashil', 'green', 'daftar'] },
    { name: "To'q sariq / Oltin", hex: '#F59E0B', keys: ['oltin', 'desert', 'sariq', 'orange', 'redmi'] },
    { name: 'Qizil / Binafsha', hex: '#DC2626', keys: ['red', 'qizil', 'binafsha', 'purple', 'iphone 18'] }
  ];

  function openVisualSearch() {
    openProModal(`
      <h3 style="font-size:21px;margin-bottom:6px">📷 Rasm, Rang va Artikul bo'yicha qidiruv</h3>
      <p style="font-size:13.5px;color:var(--mut);margin-bottom:14px">Rasm yuklang (sun'iy rang tahlili mos tovarlarni topadi), rang tanlang yoki artikul (masalan <code>MB-000101</code>) kiriting.</p>
      <div style="display:grid;gap:12px">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <label class="sec" style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;padding:10px 16px;border-radius:12px;border:1.5px solid var(--line);font-weight:700">
            📁 Rasm yuklash <input type="file" id="vsFile" accept="image/*" hidden>
          </label>
          <input id="vsSku" placeholder="Artikul: MB-000101" style="flex:1;min-width:170px;height:42px;border:1.5px solid var(--line);border-radius:12px;padding:0 12px">
          <button type="button" class="prim" id="vsSkuGo" style="width:auto;padding:0 18px;height:42px">Topish</button>
        </div>
        <div id="vsToneInfo" style="font-size:13px;color:var(--g2);font-weight:700"></div>
        <div>
          <div style="font-size:12.5px;font-weight:800;color:var(--mut);margin-bottom:6px">YOKI RANG TANLANG:</div>
          <div class="color-swatches">${COLOR_MAP.map((c, idx) => `<button type="button" class="c-swatch" data-vs-c="${idx}" style="background:${c.hex}" title="${esc(c.name)}" aria-label="${esc(c.name)}"></button>`).join('')}</div>
        </div>
        <div id="vsResults" class="bundle-grid"></div>
      </div>
    `);

    const renderMatches = (list, label) => {
      $('#vsToneInfo').textContent = label;
      $('#vsResults').innerHTML = list.length ? list.slice(0, 6).map(x => `
        <div class="bundle-row">
          <img src="${MB.imgSrc(x)}" alt="">
          <div><b style="font-size:13.5px">${esc(x.t)}</b><div style="font-size:12px;color:var(--mut)">${esc(x.c)} · ${formatCur(x.p)}</div></div>
          <button type="button" class="prim" style="width:auto;padding:0 14px;height:36px;font-size:12.5px" data-vs-open="${x.id}">Ko'rish</button>
        </div>`).join('') : '<p style="color:var(--mut);font-size:13px">Mos mahsulot topilmadi.</p>';
      applyCurrencyToDom($('#proModalCard'));
    };

    $('#proModalBody').onclick = e => {
      const cBtn = e.target.closest('[data-vs-c]');
      if (cBtn) {
        const cm = COLOR_MAP[+cBtn.dataset.vsC];
        document.querySelectorAll('.c-swatch').forEach(b => b.classList.remove('on'));
        cBtn.classList.add('on');
        const list = MB.getP().filter(p => cm.keys.some(k => (p.t + ' ' + p.b).toLowerCase().includes(k)));
        renderMatches(list.length ? list : MB.getP().slice(0, 4), `Tanlangan rang: ${cm.name}`);
      }
      if (e.target.closest('#vsSkuGo')) {
        const raw = ($('#vsSku').value || '').trim().toUpperCase();
        const m = /(\d+)/.exec(raw);
        const id = m ? +m[1] : -1;
        const found = MB.getP().find(p => p.id === id || MB.artOf(p) === raw);
        if (found) { closeProModal(); MB.openDetail(found.id); }
        else MB.toast('Bunday artikul topilmadi');
      }
      const op = e.target.closest('[data-vs-open]');
      if (op) { closeProModal(); MB.openDetail(+op.dataset.vsOpen); }
    };

    $('#vsFile')?.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const fr = new FileReader();
      fr.onload = () => {
        const im = new Image();
        im.onload = () => {
          const cv = document.createElement('canvas');
          cv.width = 24; cv.height = 24;
          const ctx = cv.getContext('2d');
          ctx.drawImage(im, 0, 0, 24, 24);
          const data = ctx.getImageData(0, 0, 24, 24).data;
          let r = 0, g = 0, b = 0, n = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
          }
          r = Math.round(r / Math.max(1, n)); g = Math.round(g / Math.max(1, n)); b = Math.round(b / Math.max(1, n));
          let idx = 0;
          if (r + g + b < 190) idx = 0;
          else if (r > 200 && g > 200 && b > 200) idx = 1;
          else if (b > r && b > g) idx = 2;
          else if (g > r && g > b) idx = 3;
          else if (r > g && g > 110) idx = 4;
          else idx = 5;
          const cm = COLOR_MAP[idx];
          const fname = file.name.toLowerCase();
          const byName = MB.getP().filter(p => p.t.toLowerCase().split(/\s+/).some(w => w.length > 3 && fname.includes(w)));
          const byColor = MB.getP().filter(p => cm.keys.some(k => (p.t + ' ' + p.b).toLowerCase().includes(k)));
          const merged = [...new Map([...byName, ...byColor].map(p => [p.id, p])).values()];
          renderMatches(merged.length ? merged : MB.getP().slice(0, 4), `Rasmdagi asosiy ohang: ${cm.name} (RGB ${r},${g},${b})`);
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ---------------- 4. Pro Hub & Flash Deals & Recently Viewed & View Toggle ---------------- */
  function renderProHub() {
    const host = $('#proHub');
    if (!host) return;
    const cards = [
      ...(MB.isAdmin() ? [] : [{ id: 'wheel', ic: '🎡', title: "Omad G'ildiragi", sub: "Kupon va bonus yuting", badge: 'YANGI', hot: true }]),
      { id: 'budget', ic: '🧠', title: "Byudjet Konstruktori", sub: "AI to'plam tuzadi", badge: 'PRO', hot: false },
      { id: 'group', ic: '🤝', title: "Birga Arzonroq", sub: "-12% jamoaviy xarid", badge: 'LIVE', hot: true },
      { id: 'visual', ic: '📷', title: "Rasm / Rang Qidiruv", sub: "Foto va artikul bo'yicha", badge: '', hot: false },
      { id: 'compare', ic: '⚖️', title: "Taqqoslash", sub: "4 tagacha model", badge: '', hot: false },
      { id: 'track', ic: '📦', title: "Buyurtma Kuzatuvi", sub: "Holat va chek olish", badge: '', hot: false }
    ];
    host.innerHTML = cards.map(c => `
      <button type="button" class="hub-card" data-hub="${c.id}">
        <span class="hub-ic">${c.ic}</span>
        <span><b>${c.title}</b><small>${c.sub}</small></span>
        ${c.badge ? `<span class="hub-badge${c.hot ? ' hot' : ''}">${c.badge}</span>` : ''}
      </button>`).join('');
    host.onclick = e => {
      const b = e.target.closest('[data-hub]');
      if (!b) return;
      const a = b.dataset.hub;
      if (a === 'wheel') openWheelAndQuests();
      if (a === 'budget') openBudgetBuilder();
      if (a === 'group') openGroupBuyModal();
      if (a === 'visual') openVisualSearch();
      if (a === 'compare') openCompareModal();
      if (a === 'track') openOrderTracker();
    };
  }

  let flashTimerInt = null;
  function renderFlashDeals() {
    const host = $('#flashDeals');
    if (!host) return;
    const deals = [...MB.getP()].filter(x => x.d >= 12).sort((a, b) => b.d - a.d).slice(0, 4);
    if (!deals.length) { host.hidden = true; return; }
    host.hidden = false;
    host.innerHTML = `
      <div class="flash-head">
        <div class="flash-title"><span style="font-size:24px">⚡</span><div><h2>Kun Takliflari — Flash Chegirmalar</h2><small style="opacity:.85">Cheklangan vaqt ichida maxsus narxlar</small></div></div>
        <div class="flash-timer">Tugashiga: <span id="ftH">00</span>:<span id="ftM">00</span>:<span id="ftS">00</span></div>
      </div>
      <div class="flash-row">
        ${deals.map(x => {
          const pct = Math.min(94, 48 + (x.id * 17) % 45);
          return `<div class="flash-card" data-fid="${x.id}">
            <img src="${MB.imgSrc(x)}" alt="${esc(x.t)}">
            <div>
              <h4>${esc(x.t)}</h4>
              <div class="flash-pr"><b>${formatCur(x.p)}</b>${x.old ? `<s>${formatCur(x.old)}</s>` : ''}</div>
              <div class="flash-prog"><i style="width:${pct}%"></i></div>
              <div class="flash-left">${pct}% sotildi · -${x.d}%</div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    host.onclick = e => {
      const c = e.target.closest('[data-fid]');
      if (c) MB.openDetail(+c.dataset.fid);
    };
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      const sec = Math.max(0, Math.floor((end - now) / 1000));
      const pad = n => String(n).padStart(2, '0');
      const h = $('#ftH'), m = $('#ftM'), s = $('#ftS');
      if (h) h.textContent = pad(Math.floor(sec / 3600));
      if (m) m.textContent = pad(Math.floor((sec % 3600) / 60));
      if (s) s.textContent = pad(sec % 60);
    };
    tick();
    if (!flashTimerInt) flashTimerInt = setInterval(tick, 1000);
  }

  function initViewToggle() {
    const tog = $('#viewTog'), grid = $('#grid');
    if (!tog || !grid) return;
    const apply = v => {
      localStorage.setItem('mb_view', v);
      grid.classList.toggle('list-view', v === 'list');
      tog.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    };
    apply(localStorage.getItem('mb_view') === 'list' ? 'list' : 'grid');
    tog.addEventListener('click', e => {
      const b = e.target.closest('[data-view]');
      if (b) apply(b.dataset.view);
    });
  }

  function pushRecentlyViewed(id) {
    const list = [id, ...store.get('mb_recent', []).filter(x => x !== id)].slice(0, 10);
    store.set('mb_recent', list);
    renderRecentlyViewed();
  }
  function renderRecentlyViewed() {
    const host = $('#recentlyViewedSec');
    if (!host) return;
    const ids = store.get('mb_recent', []);
    const items = ids.map(id => MB.getP().find(p => p.id === id)).filter(Boolean);
    if (!items.length) { host.hidden = true; return; }
    host.hidden = false;
    host.innerHTML = `<div class="rv-head"><h2>👀 Yaqinda ko'rilganlar</h2><button type="button" id="rvClear">Tarixni tozalash</button></div><div class="rv-track">${items.map((x, i) => MB.cardHTML(x, i)).join('')}</div>`;
    applyCurrencyToDom(host);
    host.onclick = e => {
      if (e.target.id === 'rvClear') { store.set('mb_recent', []); renderRecentlyViewed(); return; }
      const act = e.target.closest('[data-act]');
      if (act) {
        const card = act.closest('[data-id]');
        if (card) {
          const id = +card.dataset.id;
          const a = act.dataset.act;
          if (handleCardAct(a, id, act)) return;
          if (a === 'add') MB.addCartItem(id, 1, "Savatga qo'shildi");
          if (a === 'inc') MB.addCartItem(id, (MB.getCart()[id] || 0) + 1);
          if (a === 'dec') MB.setCart(id, (MB.getCart()[id] || 0) - 1);
          if (a === 'fav') {
            const favs = MB.getFavs();
            favs.has(id) ? favs.delete(id) : favs.add(id);
            store.set(MB.ukey('mb_favs'), [...favs]);
            MB.renderAll();
            renderRecentlyViewed();
          }
        }
        return;
      }
      const c = e.target.closest('.card');
      if (c && !e.target.closest('a')) MB.openDetail(+c.dataset.id);
    };
  }

  /* ---------------- 5. Quick View & Product Comparison ---------------- */
  let cmpList = store.get('mb_compare', []);

  function isCompared(id) { return cmpList.includes(id); }

  function renderCompareBar() {
    const bar = $('#compareBar');
    if (!bar) return;
    const items = cmpList.map(id => MB.getP().find(p => p.id === id)).filter(Boolean);
    if (!items.length) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = `
      <span style="font-size:13px;font-weight:800">Taqqoslash (${items.length}/4)</span>
      <div class="cmp-thumbs">${items.map(x => `<div class="cmp-thumb" title="${esc(x.t)}"><img src="${MB.imgSrc(x)}" alt=""></div>`).join('')}</div>
      <button type="button" class="cmp-go" id="cmpOpenBtn">Solishtirish</button>
      <button type="button" class="cmp-clr" id="cmpClrBtn">Tozalash</button>`;
    bar.onclick = e => {
      if (e.target.id === 'cmpOpenBtn') openCompareModal();
      if (e.target.id === 'cmpClrBtn') { cmpList = []; store.set('mb_compare', cmpList); renderCompareBar(); MB.renderGrid(); }
    };
  }

  function toggleCompare(id) {
    if (cmpList.includes(id)) cmpList = cmpList.filter(x => x !== id);
    else {
      if (cmpList.length >= 4) { MB.toast('Ko‘pi bilan 4 ta mahsulotni taqqoslash mumkin'); return; }
      cmpList.push(id);
      if (cmpList.length >= 2) completeQuest('q_cmp');
    }
    store.set('mb_compare', cmpList);
    renderCompareBar();
    MB.renderGrid();
  }

  function openCompareModal() {
    const items = cmpList.map(id => MB.getP().find(p => p.id === id)).filter(Boolean);
    if (items.length < 2) {
      openProModal(`
        <h3 style="font-size:21px;margin-bottom:8px">⚖️ Mahsulotlarni taqqoslash</h3>
        <p style="color:var(--mut);margin-bottom:14px">Solishtirish uchun kamida 2 ta mahsulot kartochkasidagi ⚖️ tugmasini bosing (hozir ${items.length} ta tanlangan).</p>
        <button type="button" class="prim" id="cmpQuickPick">Eng ommabop 2 ta smartfonni tanlash</button>
      `, 'narrow');
      $('#cmpQuickPick')?.addEventListener('click', () => {
        cmpList = MB.getP().filter(p => p.c === 'Smartfonlar').slice(0, 2).map(p => p.id);
        store.set('mb_compare', cmpList);
        renderCompareBar();
        MB.renderGrid();
        openCompareModal();
      });
      return;
    }
    const minPrice = Math.min(...items.map(x => x.p));
    const maxRate = Math.max(...items.map(x => x.r || 0));
    const dets = items.map(x => MB.detOf(x));
    openProModal(`
      <h3 style="font-size:21px;margin-bottom:6px">⚖️ Mahsulotlarni yonma-yon taqqoslash</h3>
      <p style="color:var(--mut);font-size:13px">Eng yaxshi narx va reyting yashil rangda ajratilgan.</p>
      <div class="cmp-table-wrap">
        <table class="cmp-table">
          <thead><tr><th>Ko'rsatkich</th>${items.map(x => `<th><img src="${MB.imgSrc(x)}" style="width:64px;height:64px;object-fit:contain;margin-bottom:6px" alt=""><div>${esc(x.t.split(',')[0])}</div></th>`).join('')}</tr></thead>
          <tbody>
            <tr><td><b>Narxi</b></td>${items.map(x => `<td class="${x.p === minPrice ? 'cmp-win' : ''}">${formatCur(x.p)} ${x.p === minPrice ? '🏆' : ''}</td>`).join('')}</tr>
            <tr><td><b>Chegirma</b></td>${items.map(x => `<td>${x.d ? '-' + x.d + '%' : '—'}</td>`).join('')}</tr>
            <tr><td><b>Reyting</b></td>${items.map(x => `<td class="${x.r === maxRate ? 'cmp-win' : ''}">★ ${(x.r || 0).toFixed(1)} (${x.rv || 0})</td>`).join('')}</tr>
            <tr><td><b>Brend / Toifa</b></td>${items.map(x => `<td>${esc(x.b)} · ${esc(x.c)}</td>`).join('')}</tr>
            <tr><td><b>Muddatli to'lov</b></td>${items.map(x => `<td>${x.inst ? formatCur(x.inst) + '/oy' : 'Yo‘q'}</td>`).join('')}</tr>
            <tr><td><b>Kafolat</b></td>${items.map((x, i) => `<td>${dets[i].w ? dets[i].w + ' oy' : '—'}</td>`).join('')}</tr>
            <tr><td><b>Xususiyatlar</b></td>${items.map((x, i) => `<td>${dets[i].feat.slice(0, 3).map(f => esc(f)).join('<br>')}</td>`).join('')}</tr>
            <tr><td><b>Amal</b></td>${items.map(x => `<td><button type="button" class="prim" style="height:36px;font-size:12.5px" data-cmp-add="${x.id}">Savatga</button></td>`).join('')}</tr>
          </tbody>
        </table>
      </div>
    `, 'wide');
    $('#proModalBody').onclick = e => {
      const b = e.target.closest('[data-cmp-add]');
      if (b) MB.addCartItem(+b.dataset.cmpAdd, 1, "Savatga qo'shildi");
    };
  }

  function openQuickView(id) {
    const x = MB.getP().find(p => p.id === id);
    if (!x) return;
    const d = MB.detOf(x);
    const q = MB.getCart()[x.id] || 0;
    openProModal(`
      <div class="qv-grid">
        <div class="qv-img"><img src="${MB.imgSrc(x)}" alt="${esc(x.t)}"></div>
        <div style="display:grid;gap:10px">
          <div style="font-size:12px;font-weight:800;color:var(--g2)">${esc(x.c)} · ${esc(x.b)}</div>
          <h3 style="font-size:20px;line-height:1.25">${esc(x.t)}</h3>
          <div style="font-size:13px;color:var(--mut)">★ ${(x.r || 0).toFixed(1)} (${x.rv || 0} sharh) · ${MB.ordersOf(x)} buyurtma</div>
          <div style="display:flex;align-items:baseline;gap:10px">
            <b style="font-size:24px;color:var(--g2)">${formatCur(x.p)}</b>
            ${x.old ? `<s style="color:var(--mut)">${formatCur(x.old)}</s>` : ''}
          </div>
          ${x.inst ? `<div style="font-size:12.5px;font-weight:700;color:var(--amber-ink);background:var(--amber-bg);padding:5px 10px;border-radius:8px;width:max-content">12 oy × ${formatCur(x.inst)}</div>` : ''}
          <ul style="padding-left:18px;font-size:13px;color:var(--mut);display:grid;gap:3px">${d.feat.slice(0, 4).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
            <button type="button" class="prim" id="qvBuy1" style="flex:1">⚡ 1 klikda sotib olish</button>
            <button type="button" class="sec" id="qvAdd" style="padding:0 14px">${q ? `Savatda (${q}) +1` : "Savatga"}</button>
            <button type="button" class="sec" id="qvFull" style="padding:0 14px">Batafsil →</button>
          </div>
        </div>
      </div>
    `);
    $('#qvBuy1')?.addEventListener('click', () => { closeProModal(); openQuickBuyModal(x); });
    $('#qvAdd')?.addEventListener('click', () => {
      if (!MB.addCartItem(x.id, (MB.getCart()[x.id] || 0) + 1, "Savatga qo'shildi")) return;
      closeProModal();
    });
    $('#qvFull')?.addEventListener('click', () => { closeProModal(); MB.openDetail(x.id); });
  }

  function handleCardAct(a, id, btn) {
    if (a === 'qv') { openQuickView(id); return true; }
    if (a === 'cmp') { toggleCompare(id); return true; }
    if (a === 'fav') { spawnSparkles(btn, '#EF4437'); completeQuest('q_fav'); return false; }
    if (a === 'add' || a === 'inc') { spawnSparkles(btn, '#10B981'); return false; }
    return false;
  }

  /* ---------------- 6. Cart Promo Codes + Bonus Wallet + Receipt ---------------- */
  let activePromo = null;
  let useBonusInCart = false;

  function resolveCoupon(code) {
    const c = String(code || '').trim().toUpperCase();
    const BUILTIN = {
      MINIMARKET10: { code: 'MINIMARKET10', label: '10% chegirma', type: 'pct', value: 10, min: 0 },
      VIP20: { code: 'VIP20', label: '20% VIP chegirma', type: 'pct', value: 20, min: 500000 },
      YANGI50: { code: 'YANGI50', label: "50 000 so'm chegirma", type: 'flat', value: 50000, min: 250000 },
      OBUNA10: { code: 'OBUNA10', label: '10% obuna bonusi', type: 'pct', value: 10, min: 0 },
      BEPUL: { code: 'BEPUL', label: 'Bepul yetkazish', type: 'ship', value: 0, min: 0 }
    };
    if (BUILTIN[c]) return BUILTIN[c];
    const w = getWallet();
    return (w.coupons || []).find(x => x.code === c) || null;
  }

  function cartSummary(sum, ship) {
    const w = getWallet();
    let extraDiscount = 0, freeShip = false;
    if (activePromo && sum >= (activePromo.min || 0)) {
      if (activePromo.type === 'pct') extraDiscount = Math.round(sum * activePromo.value / 100);
      if (activePromo.type === 'flat') extraDiscount = Math.min(sum, activePromo.value);
      if (activePromo.type === 'ship') freeShip = true;
    }
    const afterPromo = Math.max(0, sum + (freeShip ? 0 : ship) - extraDiscount);
    const bonusUsed = (useBonusInCart && w.points > 0) ? Math.min(w.points, Math.floor(afterPromo * 0.5)) : 0;

    const extraHtml = `
      <div class="cart-promo-box">
        <div class="promo-in-row">
          <input id="promoCodeIn" placeholder="Promo-kod (MINIMARKET10)" value="${activePromo ? esc(activePromo.code) : ''}">
          <button type="button" id="promoApplyBtn">${activePromo ? 'Yangilash' : "Qo'llash"}</button>
        </div>
        ${activePromo ? `<div style="font-size:12px;color:var(--g2);font-weight:700;display:flex;justify-content:space-between"><span>✓ ${esc(activePromo.code)} (${esc(activePromo.label)})</span><button type="button" id="promoClearBtn" style="color:var(--red);font-weight:800">Bekor</button></div>` : ''}
        <label class="bonus-chk">
          <span>🎁 Bonus ishlatish (Balans: ${formatCur(w.points)})</span>
          <input type="checkbox" id="bonusToggle" ${useBonusInCart ? 'checked' : ''}>
        </label>
      </div>`;
    return { extraDiscount, bonusUsed, freeShip, extraHtml };
  }

  function onRenderCart() {
    $('#promoApplyBtn')?.addEventListener('click', () => {
      const code = $('#promoCodeIn')?.value || '';
      const c = resolveCoupon(code);
      if (!c) { MB.toast("Promo-kod noto'g'ri"); return; }
      activePromo = c;
      MB.renderCart();
      MB.toast(`Promo-kod qo'llandi: ${c.label}`);
    });
    $('#promoClearBtn')?.addEventListener('click', () => { activePromo = null; MB.renderCart(); });
    $('#bonusToggle')?.addEventListener('change', e => { useBonusInCart = e.target.checked; MB.renderCart(); });
    applyCurrencyToDom($('#drawer'));
  }

  function finalizeOrder(o) {
    const res = cartSummary(o.sum, o.ship);
    if (res.freeShip) o.ship = 0;
    o.promoCode = activePromo ? activePromo.code : '';
    o.promoDiscount = res.extraDiscount;
    o.bonusUsed = res.bonusUsed;
    o.total = Math.max(0, o.sum + o.ship - res.extraDiscount - res.bonusUsed);
    if (res.bonusUsed > 0) addWalletPoints(-res.bonusUsed, `Buyurtma ${o.id} uchun sarflandi`);
    const cashback = Math.round(o.total * 0.03);
    if (cashback > 0) addWalletPoints(cashback, `Buyurtma ${o.id} keshbeki (3%)`);
    o.cashbackEarned = cashback;
    activePromo = null;
    useBonusInCart = false;
  }

  function applyPromoCode(code) {
    const c = resolveCoupon(code);
    if (!c) return { ok: false, error: "Promo-kod noto'g'ri" };
    activePromo = c;
    return { ok: true, coupon: c };
  }
  function clearPromoCode() { activePromo = null; }
  function setBonusToggle(v) { useBonusInCart = !!v; }
  function getCheckoutProState() {
    const w = getWallet();
    return { activePromo, useBonus: useBonusInCart, points: w.points || 0, coupons: w.coupons || [] };
  }

  /* ---------------- Telegram Bot Integration & 1-Click Buy ---------------- */
  const TG_LOCAL_KEY = 'mb_tg_local';
  const getTgCfg = () => store.get(TG_LOCAL_KEY, { token: '', chatId: '' });
  const isLocalHost = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';

  function enrichItemsForTelegram(orderItems) {
    const P = MB.getP();
    const pd = MB.getPd ? MB.getPd() : {};
    const pdOpen = MB.getPdOpen ? MB.getPdOpen() : false;
    return (orderItems || []).map(it => {
      const p = P.find(x => x.id == it.id);
      const d = p ? MB.detOf(p) : null;
      let color = it.color || '', memory = it.memory || '';
      if (!color && pdOpen && p && pd.id === p.id && d) {
        if (d.colors && d.colors[pd.ci]) color = d.colors[pd.ci].n;
        if (d.mem && d.mem[pd.mi]) memory = d.mem[pd.mi];
      }
      const specs = p
        ? (p.desc || (d && d.hl && d.hl.length ? d.hl.map(h => h[0] + ': ' + h[1]).join(', ') : (d && d.feat ? d.feat.slice(0, 3).join(', ') : '')))
        : '';
      return {
        id: it.id,
        title: it.t || (p && p.t) || 'Mahsulot',
        qty: it.q || 1,
        price: it.p || (p && p.p) || 0,
        category: p ? p.c : '',
        brand: p ? p.b : '',
        color,
        memory,
        specs,
        image: p ? MB.imgSrc(p) : ''
      };
    });
  }

  function escTgHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function buildLocalTgText(payload) {
    const o = payload.order || {}, b = payload.buyer || {}, items = payload.items || [];
    const ph = MB.digits(b.phone || '');
    const phTxt = ph.length === 9 ? `+998 ${MB.fmtPhone(ph)}` : (b.phone || 'Kiritilmagan');
    const lines = [
      `🛒 <b>YANGI BUYURTMA!</b> <code>#${escTgHtml(o.id || 'yangi')}</code>`,
      ``,
      `👤 <b>Xaridor:</b> ${escTgHtml(b.name || 'Mehmon')}`,
      `📞 <b>Telefon:</b> <code>${escTgHtml(phTxt)}</code>`,
    ];
    if (b.identity) lines.push(`🆔 <b>Akkaunt:</b> ${escTgHtml(b.identity)}`);
    if (o.pickup) lines.push(`📍 <b>Topshirish punkti:</b> ${escTgHtml(o.pickup)}`);
    if (o.paymentMethod) {
      const pmMap = { card: 'Bank kartasi', phone: 'Telefon raqami', cash: "Olinganda to'lanadi", installment: "Muddatli to'lov" };
      const pm = pmMap[o.paymentMethod] || o.paymentMethod;
      lines.push(`💳 <b>To'lov:</b> ${escTgHtml(pm)}`);
    }
    lines.push('', `📦 <b>Mahsulotlar:</b>`);
    items.slice(0, 6).forEach((it, idx) => {
      const opts = [it.color, it.memory].filter(Boolean).join(', ');
      lines.push(`${idx + 1}. <b>${escTgHtml(it.title)}</b>${opts ? ` (${escTgHtml(opts)})` : ''}`);
      lines.push(`   Soni: ${it.qty} dona · Narxi: <b>${MB.money(it.price * it.qty)} so'm</b>`);
      if (it.category || it.brand) lines.push(`   Toifa: ${escTgHtml(it.category)}${it.brand ? ` · Brend: ${escTgHtml(it.brand)}` : ''}`);
      if (it.specs) lines.push(`   Ma'lumot: ${escTgHtml(it.specs.slice(0, 160))}`);
    });
    lines.push('', `🚚 <b>Yetkazish:</b> ${Number(o.ship) > 0 ? MB.money(o.ship) + " so'm" : 'Bepul'}`);
    lines.push(`💰 <b>Jami summa:</b> <b>${MB.money(o.total)} so'm</b>`);
    if (b.comment) lines.push(`💬 <b>Izoh:</b> ${escTgHtml(b.comment)}`);
    lines.push(`🕒 <i>${new Date().toLocaleString('uz-UZ')}</i>`);
    return lines.join('\n');
  }

  async function sendDirectTelegram(token, chatId, payload) {
    const fullText = buildLocalTgText(payload);
    const caption = fullText.length > 1000 ? fullText.slice(0, 990) + '…' : fullText;
    const imgPath = (payload.items[0] && payload.items[0].image) || '';
    let photoSent = false;
    if (imgPath && location.protocol !== 'file:') {
      try {
        const imgRes = await fetch(imgPath);
        if (imgRes.ok) {
          const blob = await imgRes.blob();
          const form = new FormData();
          form.append('chat_id', chatId);
          form.append('photo', blob, 'product.jpg');
          form.append('caption', caption);
          form.append('parse_mode', 'HTML');
          const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: 'POST', body: form });
          const tgJson = await tgRes.json().catch(() => ({}));
          if (tgRes.ok && tgJson.ok) photoSent = true;
        }
      } catch (e) { }
    }
    if (!photoSent || fullText.length > 1000) {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: fullText, parse_mode: 'HTML' })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.description || 'Telegram xatosi');
    }
    return { ok: true, photoSent };
  }

  async function sendOrderToTelegram(order, enrichedItems, comment) {
    const u = MB.getUser();
    const payload = {
      origin: location.origin,
      order: {
        id: order.id,
        pickup: order.pickup || '',
        paymentMethod: order.paymentMethod || 'phone',
        promoCode: order.promoCode || '',
        promoDiscount: order.promoDiscount || 0,
        bonusUsed: order.bonusUsed || 0,
        ship: order.ship || 0,
        total: order.total || 0
      },
      buyer: {
        name: order.name || (u && u.name) || 'Mehmon',
        phone: order.phone || (u && u.phone) || '',
        identity: u ? MB.displayIdentity(u.email) : (order.email || ''),
        comment: comment || ''
      },
      items: enrichedItems
    };

    const localCfg = getTgCfg();
    // 1) Server funksiyasi orqali (token va chat ID faqat serverda yashirin saqlanadi)
    if (location.protocol !== 'file:') {
      try {
        const res = await fetch('/api/telegram-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) return { ok: true, mode: 'server' };
      } catch (e) { }
    }
    // 2) Lokal test rejimi (faqat admin o'z kompyuterida sinash uchun saqlagan bo'lsa)
    if (isLocalHost() && localCfg.token && localCfg.chatId) {
      try {
        await sendDirectTelegram(localCfg.token, localCfg.chatId, payload);
        return { ok: true, mode: 'local' };
      } catch (e) {
        console.warn('Telegram yuborish xatosi:', e);
        return { ok: false, error: e.message };
      }
    }
    return { ok: false, unconfigured: true };
  }

  async function openQuickBuyModal(x) {
    if (!x) return;
    if (MB.isOwnProduct(x)) { MB.toast("O'zingiz joylagan mahsulotni xarid qila olmaysiz"); return; }
    const u = MB.getUser();
    const d = MB.detOf(x);
    const pd = MB.getPd ? MB.getPd() : {};
    const color = (pd.id === x.id && d.colors && d.colors[pd.ci]) ? d.colors[pd.ci].n : '';
    const memory = (pd.id === x.id && d.mem && d.mem[pd.mi]) ? d.mem[pd.mi] : '';
    const pi = MB.pkInfo();
    const optsTxt = [color, memory].filter(Boolean).join(' · ');

    openProModal(`
      <h3 style="font-size:21px;margin-bottom:4px">⚡ 1 klikda sotib olish</h3>
      <p style="font-size:13px;color:var(--mut);margin-bottom:12px">Ism va telefon raqamingizni kiriting — buyurtmangiz darhol rasmiylashtiriladi.</p>
      <div class="bundle-row" style="margin-bottom:12px">
        <img src="${MB.imgSrc(x)}" alt="">
        <div>
          <b style="font-size:13.5px">${esc(x.t)}</b>
          <div style="font-size:12px;color:var(--mut)">${esc(x.c)}${optsTxt ? ' · ' + esc(optsTxt) : ''}</div>
        </div>
        <b style="color:var(--g2);white-space:nowrap">${formatCur(x.p)}</b>
      </div>
      <div style="display:grid;gap:10px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label class="fld" style="margin:0"><span>Ismingiz *</span><input id="qbName" value="${esc((u && u.name) || '')}" placeholder="Masalan: Azizbek"></label>
          <label class="fld" style="margin:0"><span>Telefon raqamingiz *</span><div class="phone"><b>+998</b><input id="qbPhone" inputmode="numeric" maxlength="12" value="${MB.fmtPhone((u && u.phone) || '')}" placeholder="90 123 45 67"></div></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label class="fld" style="margin:0"><span>Soni</span><input id="qbQty" type="number" min="1" max="20" value="1"></label>
          <label class="fld" style="margin:0"><span>To'lov usuli</span><select id="qbPay"><option value="phone">Telefon / Naqd</option><option value="card">Bank kartasi</option></select></label>
        </div>
        <label class="fld" style="margin:0"><span>Manzil / Topshirish punkti</span><input id="qbPickup" value="${esc(pi ? MB.pkName(pi.d) + ', ' + pi.r.name : '')}" placeholder="Viloyat, tuman yoki uy manzili"></label>
        <label class="fld" style="margin:0"><span>Izoh (ixtiyoriy)</span><input id="qbComment" placeholder="Masalan: Soat 18:00 dan keyin qo'ng'iroq qiling"></label>
        <div class="err" id="qbErr"></div>
        <button type="button" class="prim" id="qbSubmit">🛒 Sotib olishni tasdiqlash</button>
      </div>
    `);

    $('#qbPhone')?.addEventListener('input', e => { e.target.value = MB.fmtPhone(e.target.value); });
    $('#qbSubmit')?.addEventListener('click', async () => {
      if (MB.isOwnProduct(x)) { MB.toast("O'zingiz joylagan mahsulotni xarid qila olmaysiz"); return; }
      const name = ($('#qbName')?.value || '').trim();
      const phone = MB.digits($('#qbPhone')?.value || '');
      const qty = Math.max(1, parseInt($('#qbQty')?.value, 10) || 1);
      const pay = $('#qbPay')?.value || 'phone';
      const pickupTxt = ($('#qbPickup')?.value || '').trim() || 'Kelishiladi';
      const comment = ($('#qbComment')?.value || '').trim();
      const err = $('#qbErr');
      err.classList.remove('on');
      if (name.length < 2) { err.textContent = 'Ismingizni kiriting'; err.classList.add('on'); return; }
      if (phone.length !== 9) { err.textContent = "Telefon raqamni 9 ta raqam bilan to'liq kiriting"; err.classList.add('on'); return; }

      const btn = $('#qbSubmit');
      btn.disabled = true;
      btn.textContent = 'Yuborilmoqda…';
      const sum = x.p * qty;
      const ship = sum < 300000 ? 25000 : 0;
      const o = {
        id: 'o' + Date.now().toString(36),
        uid: (u && u.uid) || '',
        email: (u && u.email) || 'tezkor@minimarket.uz',
        name,
        phone,
        status: 'new',
        created: Date.now(),
        paymentMethod: pay,
        items: [{ id: x.id, t: x.t, q: qty, p: x.p, color, memory }],
        sum,
        ship,
        total: sum + ship,
        pickup: pickupTxt
      };
      try {
        if (MB.hasFbSession && MB.hasFbSession()) {
          const fu = MB.fb.auth.currentUser;
          if (fu) { o.uid = fu.uid; await MB.fb.F.setDoc(MB.fb.F.doc(MB.fb.db, 'orders', o.id), o); }
        } else {
          const all = store.get('mb_orders', []);
          all.unshift(o);
          store.set('mb_orders', all);
        }
      } catch (e) { console.warn(e); }

      const cashback = Math.round(o.total * 0.03);
      if (cashback > 0) addWalletPoints(cashback, `Tezkor buyurtma ${o.id} keshbeki`);
      o.cashbackEarned = cashback;

      const enriched = enrichItemsForTelegram(o.items);
      await sendOrderToTelegram(o, enriched, comment);
      pushNotif(`Buyurtma #${o.id} qabul qilindi!`, "Tez orada operatorimiz bog'lanadi.");
      launchConfetti();
      openReceiptModal(o);
      MB.toast('Buyurtma qabul qilindi!');
    });
  }

  function openTelegramSetupModal() {
    if (!MB.isAdmin()) return;
    const cfg = getTgCfg();
    openProModal(`
      <h3 style="font-size:21px;margin-bottom:6px">🤖 Telegram Bot (Faqat Admin)</h3>
      <p style="font-size:13px;color:var(--mut);margin-bottom:12px">Oddiy xaridorlar bu sozlamani va token/ID ni <b>hech qachon ko'rmaydi</b> — ular faqat buyurtma beradi.</p>
      <div style="border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--bg);font-size:12.5px;display:grid;gap:6px;margin-bottom:14px">
        <b>Hamma xaridorlardan buyurtma olish uchun (xavfsiz usul):</b>
        <div>1. Netlify → <i>Site configuration → Environment variables</i> ga <code>TELEGRAM_BOT_TOKEN</code> va <code>TELEGRAM_CHAT_ID</code> ni kiriting va <b>Trigger deploy</b> qiling.</div>
        <div>2. Shunda token va ID faqat Netlify serverida yashirin saqlanadi — sayt kodida ko'rinmaydi.</div>
        <div>3. Quyidagi maydonlar faqat shu kompyuterda (<code>localhost</code>) admin o'zi test qilishi uchun:</div>
      </div>
      <div style="display:grid;gap:10px">
        <label class="fld" style="margin:0"><span>Bot Token (kompyuterda sinash uchun)</span><input id="tgTok" value="${esc(cfg.token || '')}" placeholder="123456789:ABCdef..."></label>
        <label class="fld" style="margin:0"><span>Chat ID (sizning Telegram ID raqamingiz)</span><input id="tgChat" value="${esc(cfg.chatId || '')}" placeholder="123456789"></label>
        <div class="err" id="tgErr"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="prim" id="tgSave" style="flex:1">Saqlash</button>
          <button type="button" class="sec" id="tgTest" style="padding:0 16px">🧪 Test xabar yuborish</button>
        </div>
      </div>
    `);

    $('#tgSave')?.addEventListener('click', () => {
      const token = ($('#tgTok')?.value || '').trim();
      const chatId = ($('#tgChat')?.value || '').trim();
      store.set(TG_LOCAL_KEY, { token, chatId });
      MB.toast('Telegram sozlamasi saqlandi');
    });

    $('#tgTest')?.addEventListener('click', async () => {
      const token = ($('#tgTok')?.value || '').trim();
      const chatId = ($('#tgChat')?.value || '').trim();
      const err = $('#tgErr');
      err.classList.remove('on');
      if (token && chatId) store.set(TG_LOCAL_KEY, { token, chatId });
      const btn = $('#tgTest');
      btn.disabled = true;
      try {
        if (!isLocalHost() && (!token || !chatId)) {
          const r = await fetch('/api/telegram-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'test' }) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.error || 'Serverda sozlanmagan');
        } else {
          if (!token || !chatId) throw new Error('Token va Chat ID ni kiriting');
          const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: '✅ <b>Mini Market</b> test xabari! Bot muvaffaqiyatli ulandi.', parse_mode: 'HTML' })
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok || !j.ok) throw new Error(j.description || 'Xatolik');
        }
        MB.toast('Test xabar Telegramga yuborildi!');
      } catch (e) {
        err.textContent = 'Xatolik: ' + e.message;
        err.classList.add('on');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function onOrderPlaced(o) {
    pushNotif(`Buyurtma #${o.id} qabul qilindi!`, `Jami: ${MB.money(o.total)} so'm. Sizga +${MB.money(o.cashbackEarned || 0)} so'm keshbek berildi!`);
    const enriched = enrichItemsForTelegram(o.items);
    sendOrderToTelegram(o, enriched);
    launchConfetti();
    openReceiptModal(o);
  }

  function openReceiptModal(o) {
    openProModal(`
      <div style="text-align:center;margin-bottom:14px">
        <div style="font-size:42px">🎉</div>
        <h3 style="font-size:22px">Buyurtma tasdiqlandi!</h3>
        <p style="color:var(--mut);font-size:13px">Raqam: <b>${esc(o.id)}</b> · ${new Date(o.created).toLocaleString()}</p>
      </div>
      <div style="border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:8px;font-size:13.5px">
        ${(o.items || []).map(i => `<div style="display:flex;justify-content:space-between;gap:10px"><span>${esc(i.t)} × ${i.q}</span><b>${formatCur(i.p * i.q)}</b></div>`).join('')}
        <hr style="border:0;border-top:1px dashed var(--line)">
        ${o.promoDiscount ? `<div style="display:flex;justify-content:space-between;color:var(--g2)"><span>Promo (${esc(o.promoCode)})</span><span>−${formatCur(o.promoDiscount)}</span></div>` : ''}
        ${o.bonusUsed ? `<div style="display:flex;justify-content:space-between;color:var(--g2)"><span>Bonus</span><span>−${formatCur(o.bonusUsed)}</span></div>` : ''}
        <div style="display:flex;justify-content:space-between;font-size:16px"><b>Jami to'lov</b><b>${formatCur(o.total)}</b></div>
        ${o.cashbackEarned ? `<div style="color:var(--g2);font-weight:700;font-size:12.5px">🎁 +${formatCur(o.cashbackEarned)} keshbek hisobingizga tushdi</div>` : ''}
      </div>
      <div style="display:flex;gap:10px;margin-top:14px">
        <button type="button" class="prim" id="rcPrint" style="flex:1">🖨️ Chekni chop etish</button>
        <button type="button" class="sec" id="rcTrack" style="padding:0 16px">Kuzatish</button>
      </div>
    `, 'narrow');
    $('#rcPrint')?.addEventListener('click', () => window.print());
    $('#rcTrack')?.addEventListener('click', () => openOrderTracker(o.id));
  }

  /* ---------------- 7. Spin Wheel + Daily Quests + Wallet ---------------- */
  const WHEEL_PRIZES = [
    { label: '5% Kupon', code: 'WHEEL5', type: 'pct', val: 5, color: '#10B981' },
    { label: '+10 000 Bonus', pts: 10000, color: '#059669' },
    { label: '15% Kupon', code: 'WHEEL15', type: 'pct', val: 15, color: '#F59E0B' },
    { label: 'Bepul Yetkazish', code: 'FREESHIP', type: 'ship', val: 0, color: '#3B82F6' },
    { label: '+25 000 Bonus', pts: 25000, color: '#8B5CF6' },
    { label: '10% Kupon', code: 'WHEEL10', type: 'pct', val: 10, color: '#EC4899' }
  ];

  function openWheelAndQuests() {
    if (MB.isAdmin()) return;
    const w = getWallet();
    const quests = store.get(questKey(), {});
    const today = new Date().toISOString().slice(0, 10);
    const spunToday = localStorage.getItem('mb_wheel_day') === today;

    openProModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding-right:36px">
        <div><h3 style="font-size:21px">🎡 Omad G'ildiragi, Kvestlar va Hamyon</h3><p style="font-size:13px;color:var(--mut)">Balans: <b style="color:var(--g2)">${formatCur(w.points)}</b> · Kuponlar: <b>${(w.coupons || []).length} ta</b></p></div>
      </div>
      <div class="wheel-layout">
        <div style="text-align:center">
          <div class="wheel-box">
            <div class="wheel-ptr"></div>
            <canvas id="wheelCanvas" class="wheel-canvas" width="280" height="280"></canvas>
          </div>
          <button type="button" class="prim" id="spinBtn" style="margin-top:14px" ${spunToday ? 'disabled' : ''}>${spunToday ? "Bugun aylantirilgan (Ertaga qaytib keling)" : "🎯 G'ildirakni aylantirish"}</button>
          <div id="wheelWinMsg" style="margin-top:8px;font-weight:800;color:var(--g2);font-size:13.5px"></div>
        </div>
        <div>
          <h4 style="font-size:15px;margin-bottom:8px">🏆 Kunlik Kvestlar</h4>
          <div class="quest-list">${QUEST_DEFS.map(q => `<div class="quest-item${quests[q.id] ? ' done' : ''}"><div><b style="font-size:13px">${esc(q.title)}</b><div style="font-size:11.5px;color:var(--mut)">Mukofot: +${formatCur(q.reward)}</div></div><span>${quests[q.id] ? '✅' : '⏳'}</span></div>`).join('')}</div>
          ${(w.coupons || []).length ? `<h4 style="font-size:15px;margin:14px 0 6px">🎟️ Mening kuponlarim</h4><div style="display:flex;flex-wrap:wrap;gap:6px">${w.coupons.map(c => `<button type="button" class="sd-tag" data-copy-cp="${esc(c.code)}"><b>${esc(c.code)}</b> (${esc(c.label)})</button>`).join('')}</div>` : ''}
        </div>
      </div>
    `);

    const cv = $('#wheelCanvas');
    if (cv) {
      const ctx = cv.getContext('2d'), n = WHEEL_PRIZES.length, arc = (Math.PI * 2) / n;
      WHEEL_PRIZES.forEach((p, i) => {
        ctx.beginPath();
        ctx.moveTo(140, 140);
        ctx.arc(140, 140, 138, i * arc, (i + 1) * arc);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.save();
        ctx.translate(140, 140);
        ctx.rotate(i * arc + arc / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px Manrope, sans-serif';
        ctx.fillText(p.label, 124, 5);
        ctx.restore();
      });
    }

    $('#spinBtn')?.addEventListener('click', () => {
      if (localStorage.getItem('mb_wheel_day') === today) return;
      const idx = Math.floor(Math.random() * WHEEL_PRIZES.length);
      const prize = WHEEL_PRIZES[idx];
      const degPerSlice = 360 / WHEEL_PRIZES.length;
      const stopAngle = 360 * 5 + (270 - (idx * degPerSlice + degPerSlice / 2));
      cv.style.transform = `rotate(${stopAngle}deg)`;
      $('#spinBtn').disabled = true;
      localStorage.setItem('mb_wheel_day', today);
      setTimeout(() => {
        if (prize.pts) {
          addWalletPoints(prize.pts, `Omad g'ildiragi: ${prize.label}`);
          $('#wheelWinMsg').textContent = `Tabriklaymiz! +${formatCur(prize.pts)} bonus hamyoningizga qo'shildi!`;
        } else {
          addCoupon(prize.code, prize.label, prize.type, prize.val);
          $('#wheelWinMsg').textContent = `Tabriklaymiz! Kupon: ${prize.code} (${prize.label})`;
        }
        pushNotif("Omad g'ildiragi yutug'i!", `Siz ${prize.label} yutib oldingiz!`);
        launchConfetti();
        MB.toast('Yutuq: ' + prize.label);
      }, 4300);
    });

    $('#proModalBody').onclick = e => {
      const cp = e.target.closest('[data-copy-cp]');
      if (cp) {
        activePromo = resolveCoupon(cp.dataset.copyCp);
        MB.renderCart();
        MB.toast(`Kupon savatga qo'llandi: ${cp.dataset.copyCp}`);
      }
    };
  }

  /* ---------------- 8. Smart Budget Bundle Builder (New Feature!) ---------------- */
  function openBudgetBuilder() {
    openProModal(`
      <h3 style="font-size:21px;margin-bottom:6px">🧠 Aqlli Byudjet Konstruktori</h3>
      <p style="font-size:13.5px;color:var(--mut);margin-bottom:14px">Byudjetingiz va maqsadingizni kiriting — tizim pulingizga mos eng foydali to'plamni tuzib, 1 klikda savatga qo'shadi.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end">
        <label class="fld" style="margin:0"><span>Byudjet (so'm)</span><input id="bbBudget" type="number" value="2500000" step="50000" min="50000"></label>
        <label class="fld" style="margin:0"><span>Ssenariy</span><select id="bbMode">
          <option value="balanced">Muvozanatli to'plam</option>
          <option value="tech">Texno + Aksessuarlar</option>
          <option value="home">Uy va Ro'zg'or</option>
          <option value="gift">Sovg'a to'plami</option>
        </select></label>
        <button type="button" class="prim" id="bbBuild" style="width:auto;padding:0 20px;height:46px">Tuzish ✨</button>
      </div>
      <div id="bbResult"></div>
    `);

    const build = () => {
      const budget = Math.max(50000, Number($('#bbBudget').value) || 0);
      const mode = $('#bbMode').value;
      const catFilter = {
        tech: ['Smartfonlar', 'Audio', 'Soatlar', 'Aksessuarlar'],
        home: ['Maishiy texnika', "Uy-ro'zg'or", 'Kanselyariya'],
        gift: ['Soatlar', 'Audio', 'Aksessuarlar', "Uy-ro'zg'or"],
        balanced: null
      }[mode];

      let pool = MB.getP().filter(p => p.p <= budget && (!catFilter || catFilter.includes(p.c)));
      pool.sort((a, b) => (b.r * 15 + b.d) - (a.r * 15 + a.d));
      const picked = [], usedCats = new Set();
      let spent = 0;
      for (const p of pool) {
        if (spent + p.p <= budget && (!usedCats.has(p.c) || picked.length < 3)) {
          picked.push(p);
          usedCats.add(p.c);
          spent += p.p;
          if (picked.length >= 5) break;
        }
      }
      const saved = picked.reduce((a, p) => a + (p.old ? p.old - p.p : 0), 0);
      $('#bbResult').innerHTML = picked.length ? `
        <div class="bundle-grid">${picked.map(x => `
          <div class="bundle-row">
            <img src="${MB.imgSrc(x)}" alt="">
            <div><b style="font-size:13.5px">${esc(x.t)}</b><div style="font-size:12px;color:var(--mut)">${esc(x.c)} · ★ ${(x.r || 0).toFixed(1)}</div></div>
            <b style="color:var(--g2);white-space:nowrap">${formatCur(x.p)}</b>
          </div>`).join('')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
          <div><b>Jami: ${formatCur(spent)}</b> <span style="color:var(--mut);font-size:12.5px">(Qoldiq: ${formatCur(budget - spent)}${saved ? `, Tejash: ${formatCur(saved)}` : ''})</span></div>
          <button type="button" class="prim" id="bbAddAll" style="width:auto;padding:0 22px">Hammasini savatga qo'shish (${picked.length})</button>
        </div>` : `<p style="margin-top:14px;color:var(--mut)">Bu byudjetga mos mahsulot topilmadi, summani oshirib ko'ring.</p>`;

      applyCurrencyToDom($('#proModalCard'));
      $('#bbAddAll')?.addEventListener('click', () => {
        const addedCount = picked.filter(p => MB.addCartItem(p.id, (MB.getCart()[p.id] || 0) + 1)).length;
        if (!addedCount) return;
        closeProModal();
        MB.openDrawer();
        MB.toast(`${addedCount} ta mahsulot savatga qo'shildi!`);
      });
    };
    $('#bbBuild')?.addEventListener('click', build);
    build();
  }

  /* ---------------- 9. Group Buy "Birga Arzonroq" (New Feature!) ---------------- */
  const gbChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('mb_group_buy') : null;
  function getGroupRooms() { return store.get('mb_group_rooms', {}); }
  function saveGroupRooms(r) { store.set('mb_group_rooms', r); }
  if (gbChannel) {
    gbChannel.onmessage = e => {
      if (e.data && e.data.type === 'room_update' && $('#gbModalMarker')) openGroupBuyModal(e.data.pid);
    };
  }

  function openGroupBuyModal(productId) {
    const P = MB.getP();
    const x = P.find(p => p.id === (productId || (MB.getPdOpen() && MB.pdProd() ? MB.pdProd().id : P[0].id))) || P[0];
    if (!x) return;
    const rooms = getGroupRooms();
    if (!rooms[x.id]) {
      rooms[x.id] = { code: 'GRP-' + x.id + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), members: ['Siz (Tashkilotchi)'], target: 3 };
      saveGroupRooms(rooms);
    }
    const rm = rooms[x.id];
    const done = rm.members.length >= rm.target;
    const groupPrice = Math.round(x.p * 0.88 / 1000) * 1000;

    openProModal(`
      <div id="gbModalMarker"></div>
      <h3 style="font-size:21px;margin-bottom:6px">🤝 Birga Arzonroq — Jamoaviy Xarid</h3>
      <p style="font-size:13.5px;color:var(--mut)">3 kishi yig'ilsa, qo'shimcha <b>-12% chegirma</b> ochiladi!</p>
      <div class="gb-card">
        <div style="display:flex;gap:12px;align-items:center">
          <img src="${MB.imgSrc(x)}" style="width:64px;height:64px;object-fit:contain;border-radius:12px;background:#fff;padding:6px" alt="">
          <div>
            <b>${esc(x.t)}</b>
            <div style="margin-top:4px"><b style="color:var(--g2);font-size:16px">${formatCur(groupPrice)}</b> <s style="color:var(--mut);font-size:12.5px">${formatCur(x.p)}</s></div>
          </div>
        </div>
        <div class="gb-avatars">
          ${Array.from({ length: rm.target }).map((_, i) => `<div class="gb-av${rm.members[i] ? ' filled' : ''}" title="${esc(rm.members[i] || "Bo'sh o'rin")}">${rm.members[i] ? esc(rm.members[i].charAt(0)) : '+'}</div>`).join('')}
          <span style="font-size:13px;font-weight:700;margin-left:6px">${rm.members.length}/${rm.target} ishtirokchi</span>
        </div>
        <div style="font-size:12.5px;color:var(--mut)">Ishtirokchilar: ${rm.members.map(m => esc(m)).join(', ')}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="sec" id="gbCopyLink" style="padding:0 14px;height:40px">🔗 Taklif kodini nusxalash (${esc(rm.code)})</button>
          ${!done ? `<button type="button" class="prim" id="gbSimJoin" style="width:auto;padding:0 16px;height:40px">👥 Do'st qo'shilishini sinash</button>` : `<button type="button" class="prim" id="gbClaim" style="width:auto;padding:0 18px;height:40px">🎉 -12% chegirma bilan savatga</button>`}
        </div>
      </div>
    `);

    $('#gbCopyLink')?.addEventListener('click', () => {
      const url = location.origin + location.pathname + '#group=' + rm.code;
      navigator.clipboard?.writeText(url).catch(() => {});
      MB.toast('Taklif havolasi nusxalandi!');
    });
    $('#gbSimJoin')?.addEventListener('click', () => {
      const names = ['Azizbek', 'Dilnoza', 'Jasur', 'Madina'];
      const nextName = names[rm.members.length % names.length];
      rm.members.push(nextName);
      saveGroupRooms(rooms);
      if (gbChannel) gbChannel.postMessage({ type: 'room_update', pid: x.id });
      if (rm.members.length >= rm.target) {
        addCoupon('GROUP12', '12% Jamoaviy xarid chegirmasi', 'pct', 12);
        MB.toast('Jamoa to‘ldi! GROUP12 kuponi faollashdi!');
      }
      openGroupBuyModal(x.id);
    });
    $('#gbClaim')?.addEventListener('click', () => {
      if (!MB.addCartItem(x.id, (MB.getCart()[x.id] || 0) + 1)) return;
      activePromo = resolveCoupon('GROUP12');
      closeProModal();
      MB.openDrawer();
      MB.toast('Jamoaviy chegirma qo‘llandi!');
    });
  }

  /* ---------------- 10. Command Palette (Ctrl+K) ---------------- */
  function openCommandPalette() {
    const P = MB.getP();
    openProModal(`
      <div class="cmd-input-wrap">
        <span style="font-size:18px">⌘</span>
        <input id="cmdIn" placeholder="Mahsulot, toifa yoki buyruq yozing (masalan: tungi rejim, savat, iPhone)…" autocomplete="off">
      </div>
      <div class="cmd-list" id="cmdList"></div>
    `, 'narrow');

    const actions = [
      { label: "🌙 Tungi / Kunduzgi rejimni almashtirish", kbd: 'Tema', run: () => $('#themeToggle')?.click() },
      ...(MB.isAdmin() ? [] : [{ label: "🎡 Omad G'ildiragi va Kvestlar", kbd: 'Bonus', run: openWheelAndQuests }]),
      { label: "🧠 Aqlli Byudjet Konstruktori", kbd: 'AI', run: openBudgetBuilder },
      { label: "🤝 Birga Arzonroq (Jamoaviy xarid)", kbd: '-12%', run: () => openGroupBuyModal() },
      { label: "📷 Rasm va Rang bo'yicha qidiruv", kbd: 'Foto', run: openVisualSearch },
      { label: "⚖️ Mahsulotlarni taqqoslash", kbd: 'Compare', run: openCompareModal },
      { label: "🛒 Savatni ochish", kbd: 'Cart', run: MB.openDrawer },
      { label: "🤖 Market AI bilan suhbat", kbd: 'Chat', run: () => MB.aiOpen(true) },
      ...(MB.isAdmin() ? [{ label: "🔒 Maxfiy buyurtmalar chati", kbd: 'Admin', run: () => MB.openAdminChat && MB.openAdminChat() }] : []),
      { label: "📦 Buyurtmani kuzatish", kbd: 'Order', run: () => openOrderTracker() }
    ];

    const renderList = q => {
      const t = String(q || '').trim().toLowerCase();
      const catHits = MB.allCats().filter(c => !t || c.name.toLowerCase().includes(t)).slice(0, 4).map(c => ({
        label: `📂 Toifa: ${c.name}`, kbd: 'Katalog', run: () => MB.goCat(c.name)
      }));
      const prodHits = t ? P.filter(p => (p.t + ' ' + p.b).toLowerCase().includes(t)).slice(0, 6).map(p => ({
        label: `${p.t.slice(0, 42)} — ${formatCur(p.p)}`, kbd: p.b, run: () => MB.openDetail(p.id)
      })) : [];
      const actHits = actions.filter(a => !t || a.label.toLowerCase().includes(t));
      const all = [...actHits, ...catHits, ...prodHits];
      $('#cmdList').innerHTML = all.map((it, i) => `<button type="button" class="cmd-item${i === 0 ? ' active' : ''}" data-cmd-i="${i}"><span>${esc(it.label)}</span><kbd>${esc(it.kbd)}</kbd></button>`).join('') || '<p style="color:var(--mut);padding:10px">Hech narsa topilmadi</p>';
      $('#cmdList')._items = all;
    };

    const inp = $('#cmdIn');
    renderList('');
    setTimeout(() => inp?.focus(), 40);
    inp?.addEventListener('input', () => renderList(inp.value));
    inp?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const list = $('#cmdList')._items || [];
        if (list[0]) { closeProModal(); list[0].run(); }
      }
    });
    $('#cmdList')?.addEventListener('click', e => {
      const b = e.target.closest('[data-cmd-i]');
      if (!b) return;
      const it = ($('#cmdList')._items || [])[+b.dataset.cmdI];
      if (it) { closeProModal(); it.run(); }
    });
  }

  /* ---------------- 11. Order Tracker + Notifications + Footer Info ---------------- */
  function openOrderTracker(prefillId) {
    const allOrders = store.get('mb_orders', []);
    const u = MB.getUser();
    const myOrders = MB.isAdmin()
      ? allOrders
      : (u ? allOrders.filter(o => (o.email || '').toLowerCase() === u.email.toLowerCase()) : []);
    openProModal(`
      <h3 style="font-size:21px;margin-bottom:6px">📦 Buyurtmani kuzatish</h3>
      <p style="font-size:13.5px;color:var(--mut);margin-bottom:12px">Buyurtma raqamini kiriting yoki oxirgi buyurtmalardan birini tanlang.</p>
      <div style="display:flex;gap:8px">
        <input id="trkIn" placeholder="Buyurtma ID (masalan: o...)" value="${esc(prefillId || (myOrders[0] ? myOrders[0].id : ''))}" style="flex:1;height:42px;border:1.5px solid var(--line);border-radius:12px;padding:0 12px">
        <button type="button" class="prim" id="trkGo" style="width:auto;padding:0 18px;height:42px">Tekshirish</button>
      </div>
      <div id="trkBody" style="margin-top:14px"></div>
    `);

    const showOrder = oid => {
      const o = myOrders.find(x => x.id === oid.trim());
      if (!o) { $('#trkBody').innerHTML = `<p style="color:var(--mut)">Sizda bunday raqamli buyurtma topilmadi.</p>`; return; }
      const steps = ['new', 'ok', 'ship', 'done'];
      const labels = ['Yangi', 'Tasdiqlandi', "Yo'lda", 'Yetkazildi'];
      const idx = steps.indexOf(o.status);
      $('#trkBody').innerHTML = `
        <div class="ord-steps">
          ${o.status === 'cancel'
            ? `<div class="ord-step cancel" style="grid-column:1/-1">❌ Buyurtma bekor qilingan</div>`
            : labels.map((l, i) => `<div class="ord-step${i <= idx ? ' done' : ''}">${i <= idx ? '✓ ' : ''}${l}</div>`).join('')}
        </div>
        <div style="border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--bg);font-size:13.5px;display:grid;gap:6px">
          <div><b>Buyurtma:</b> ${esc(o.id)} · ${new Date(o.created).toLocaleString()}</div>
          <div><b>Manzil:</b> ${esc(o.pickup || 'Tanlanmagan')}</div>
          <div><b>Summa:</b> ${formatCur(o.total)}</div>
          <button type="button" class="sec" id="trkReceipt" style="width:max-content;margin-top:4px;padding:0 14px;height:36px">🧾 Chekni ko'rish</button>
        </div>`;
      $('#trkReceipt')?.addEventListener('click', () => openReceiptModal(o));
    };

    $('#trkGo')?.addEventListener('click', () => showOrder($('#trkIn').value));
    if (prefillId || myOrders[0]) showOrder(prefillId || myOrders[0].id);
  }

  function openNotificationsModal() {
    const list = getNotifs();
    openProModal(`
      <div style="display:flex;align-items:center;justify-content:space-between;padding-right:36px">
        <h3 style="font-size:21px">🔔 Bildirishnomalar</h3>
        <button type="button" id="notifMarkAll" style="font-size:12.5px;font-weight:700;color:var(--g2)">Hammasini o'qildi</button>
      </div>
      <div class="notif-list">
        ${list.length ? list.map(n => `<div class="notif-item${n.unread ? ' unread' : ''}"><div><b>${esc(n.title)}</b><p style="font-size:13px;color:var(--mut);margin-top:3px">${esc(n.body)}</p></div><small style="color:var(--mut);white-space:nowrap">${new Date(n.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('') : '<p style="color:var(--mut)">Bildirishnomalar yo\'q</p>'}
      </div>
    `, 'narrow');
    $('#notifMarkAll')?.addEventListener('click', () => {
      const updated = getNotifs().map(n => ({ ...n, unread: false }));
      store.set(notifKey(), updated);
      renderNotifBadge();
      openNotificationsModal();
    });
  }

  function initFooterModals() {
    const INFO = {
      'how-order': { t: 'Buyurtma qanday beriladi?', b: "1. Katalogdan kerakli mahsulotni tanlang va 'Savatga' tugmasini bosing.\n2. Topshirish punktini tanlang (14 hudud, 200+ punkt).\n3. Promo-kod yoki bonuslarni qo'llab, 'Buyurtma berish' ni bosing." },
      delivery: { t: 'Yetkazib berish shartlari', b: "300 000 so'mdan boshlangan buyurtmalar uchun yetkazish mutlaqo bepul! Ungacha 25 000 so'm. Toshkentga 1 kunda, viloyatlarga 2-3 kunda yetkaziladi." },
      returns: { t: 'Qaytarish va kafolat', b: "Mahsulot ko'rinishi va qadog'i saqlangan bo'lsa, 14 kun ichida qaytarishingiz mumkin. Elektronika mahsulotlariga 6-12 oylik rasmiy kafolat beriladi." },
      'open-pickup': { t: 'Topshirish punkti ochish', b: "Hamkor sifatida Mini Market topshirish punktini ochish uchun diezzminecraft@gmail.com yoki @time_bch orqali murojaat qiling." },
      ads: { t: 'Saytda reklama joylashtirish', b: "Brendingiz va mahsulotlaringizni bosh sahifa va Flash Chegirmalar bo'limida targ'ib qilish uchun biz bilan bog'laning." }
    };
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-info]');
      if (!a) return;
      e.preventDefault();
      const d = INFO[a.dataset.info];
      if (d) openProModal(`<h3 style="font-size:21px;margin-bottom:10px">${esc(d.t)}</h3><p style="white-space:pre-line;line-height:1.65;color:var(--mut)">${esc(d.b)}</p>`, 'narrow');
    });
    $('#nlForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const em = ($('#nlEmail')?.value || '').trim();
      if (!em) return;
      store.set('mb_newsletter', em);
      addCoupon('OBUNA10', '10% obuna bonusi', 'pct', 10);
      pushNotif('Obuna tasdiqlandi!', 'OBUNA10 promo-kodi bilan 10% chegirmaga ega bo‘ldingiz.');
      $('#nlEmail').value = '';
      MB.toast('Rahmat! OBUNA10 kuponi sizniki!');
    });
  }

  /* ---------------- 12. PDP Superpowers: Loupe, Price History, Alert, Bargain, Reviews, Q&A ---------------- */
  function enhancePdp(x, d) {
    if (!x) return;
    pushRecentlyViewed(x.id);
    applyCurrencyToDom($('#pdp'));

    // 1) Image Loupe Zoom
    const main = $('.pd-main');
    const mainImg = main ? main.querySelector('img') : null;
    if (main && mainImg) {
      let loupe = main.querySelector('.pd-loupe');
      if (!loupe) {
        loupe = document.createElement('div');
        loupe.className = 'pd-loupe';
        main.appendChild(loupe);
      }
      main.onmousemove = e => {
        const rect = main.getBoundingClientRect();
        const rx = ((e.clientX - rect.left) / rect.width) * 100;
        const ry = ((e.clientY - rect.top) / rect.height) * 100;
        loupe.style.display = 'block';
        loupe.style.left = Math.max(0, Math.min(rect.width - 150, e.clientX - rect.left - 75)) + 'px';
        loupe.style.top = Math.max(0, Math.min(rect.height - 150, e.clientY - rect.top - 75)) + 'px';
        loupe.style.backgroundImage = `url("${mainImg.src}")`;
        loupe.style.backgroundSize = `${rect.width * 2.1}px ${rect.height * 2.1}px`;
        loupe.style.backgroundPosition = `${rx}% ${ry}%`;
      };
      main.onmouseleave = () => { loupe.style.display = 'none'; };
    }

    // 2) Action Pills + Price History Chart + Price Drop Alert inside #pdBuy
    const pdBuy = $('#pdBuy');
    if (pdBuy && !pdBuy.querySelector('.pd-action-pills')) {
      const pills = document.createElement('div');
      pills.className = 'pd-action-pills';
      pills.innerHTML = `
        <button type="button" class="pd-pill-btn" id="pdBargainBtn">💰 Narx taklif qilish</button>
        <button type="button" class="pd-pill-btn" id="pdGroupBtn">🤝 Birga -12%</button>
        <button type="button" class="pd-pill-btn" id="pdShareBtn">🔗 Ulashish</button>
      `;
      pdBuy.appendChild(pills);

      // 6-month price sparkline
      const pts = [1.08, 1.12, 1.05, 1.09, 1.03, 1.0].map((m, idx) => Math.round(x.p * (m + ((x.id + idx) % 3) * 0.02)));
      pts[5] = x.p;
      const minP = Math.min(...pts), maxP = Math.max(...pts) || 1;
      const coords = pts.map((v, i) => `${i * 52 + 8},${48 - ((v - minP) / Math.max(1, maxP - minP)) * 34}`).join(' ');
      const histBox = document.createElement('div');
      histBox.className = 'pd-extra-box';
      histBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="font-size:13px">📈 6 oylik narx dinamikasi</b>
          <span style="font-size:11px;font-weight:800;color:var(--g2);background:var(--g3);padding:2px 8px;border-radius:999px">Eng arzon nuqta</span>
        </div>
        <svg viewBox="0 0 280 56" style="width:100%;height:54px">
          <polyline fill="none" stroke="#0E9F6E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/>
          ${pts.map((v, i) => `<circle cx="${i * 52 + 8}" cy="${48 - ((v - minP) / Math.max(1, maxP - minP)) * 34}" r="${i === 5 ? 4 : 2.5}" fill="${i === 5 ? '#F59E0B' : '#0E9F6E'}"/>`).join('')}
        </svg>
        <div style="display:flex;gap:6px;align-items:center">
          <input id="paTarget" type="number" placeholder="Maqsad narx..." value="${Math.round(x.p * 0.9 / 1000) * 1000}" style="flex:1;height:34px;border:1px solid var(--line);border-radius:9px;padding:0 10px;font-size:12.5px;background:var(--bg)">
          <button type="button" id="paSaveBtn" style="height:34px;padding:0 10px;border-radius:9px;background:var(--g);color:#fff;font-size:12px;font-weight:700">🔔 Kuzatish</button>
        </div>
      `;
      pdBuy.appendChild(histBox);

      $('#pdBargainBtn')?.addEventListener('click', () => openBargainModal(x));
      $('#pdGroupBtn')?.addEventListener('click', () => openGroupBuyModal(x.id));
      $('#pdShareBtn')?.addEventListener('click', () => {
        const url = location.href;
        if (navigator.share) navigator.share({ title: x.t, url }).catch(() => {});
        else { navigator.clipboard?.writeText(url).catch(() => {}); MB.toast('Havola nusxalandi'); }
      });
      $('#paSaveBtn')?.addEventListener('click', () => {
        const target = Number($('#paTarget')?.value) || 0;
        const alerts = store.get('mb_price_alerts', {});
        alerts[x.id] = target;
        store.set('mb_price_alerts', alerts);
        pushNotif('Narx kuzatuvi yoqildi', `${x.t.split(',')[0]} narxi ${MB.money(target)} so'mga tushsa xabar beramiz.`);
        MB.toast('Narx kuzatuvi saqlandi!');
      });
    }

    // 3) Interactive Review Writer + User Reviews + Helpful Votes inside #pdRev
    const pdRev = $('#pdRev');
    if (pdRev && !pdRev.querySelector('.rev-write')) {
      const userRevs = store.get('mb_reviews:' + x.id, []);
      if (userRevs.length) {
        let track = $('#revTrack');
        if (!track) {
          pdRev.innerHTML = `<div class="rev-head"><span class="big">${(x.r || 5).toFixed(1)}</span>${MB.starsHTML(x.r || 5)}<span>${(x.rv || 0) + userRevs.length} sharh</span></div><div class="rev-wrap"><div class="rev-track" id="revTrack"></div></div>`;
          track = $('#revTrack');
        }
        userRevs.forEach(ur => {
          const card = document.createElement('div');
          card.className = 'rev-card';
          card.innerHTML = `<div class="rev-top"><b>${esc(ur.n)}</b>${MB.starsHTML(ur.s)}</div><div class="dt">${esc(ur.d)} · Yangi</div><p><b>Afzalliklari:</b> ${esc(ur.a)}</p><p><b>Kamchiliklari:</b> ${esc(ur.k)}</p><p><b>Izoh:</b> ${esc(ur.t)}</p>`;
          track.prepend(card);
        });
      }
      const writer = document.createElement('div');
      writer.className = 'rev-write';
      writer.innerHTML = `
        <h3 style="font-size:16px">✍️ O'z sharhingizni qoldiring</h3>
        <div class="star-pick" id="revStars">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="on" data-st="${n}">★</button>`).join('')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <input id="rvPros" placeholder="Afzalliklari" style="height:38px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--bg)">
          <input id="rvCons" placeholder="Kamchiliklari (ixtiyoriy)" style="height:38px;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--bg)">
        </div>
        <textarea id="rvText" placeholder="Mahsulot haqida taassurotingiz…" rows="2" style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg)"></textarea>
        <button type="button" class="prim" id="rvSend" style="width:max-content;padding:0 22px;height:40px">Sharh yuborish</button>
      `;
      pdRev.appendChild(writer);

      let chosenStar = 5;
      writer.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => {
        chosenStar = +b.dataset.st;
        writer.querySelectorAll('[data-st]').forEach(s => s.classList.toggle('on', +s.dataset.st <= chosenStar));
      }));
      $('#rvSend')?.addEventListener('click', () => {
        const t = ($('#rvText')?.value || '').trim();
        if (!t) { MB.toast('Sharh matnini yozing'); return; }
        const u = MB.getUser();
        const entry = {
          n: (u && u.first) ? u.first : 'Xaridor',
          d: new Date().toLocaleDateString(),
          s: chosenStar,
          a: ($('#rvPros')?.value || '').trim() || 'Sifati yaxshi',
          k: ($('#rvCons')?.value || '').trim() || "Yo'q",
          t
        };
        const arr = store.get('mb_reviews:' + x.id, []);
        arr.unshift(entry);
        store.set('mb_reviews:' + x.id, arr);
        MB.toast("Sharhingiz qo'shildi!");
        MB.renderPdRev(x, d);
        enhancePdp(x, d);
      });
    }

    // 4) Q&A Tab inside #pdDesc
    const tabs = $('#pdDesc .pd-tabs');
    if (tabs && !tabs.querySelector('[data-qa-tab]')) {
      const qaBtn = document.createElement('button');
      qaBtn.type = 'button';
      qaBtn.setAttribute('data-qa-tab', '1');
      qaBtn.textContent = 'Savol-javob (Q&A)';
      tabs.appendChild(qaBtn);
      qaBtn.addEventListener('click', () => {
        tabs.querySelectorAll('button').forEach(b => b.classList.remove('on'));
        qaBtn.classList.add('on');
        const host = $('#pdDesc');
        const qas = store.get('mb_qa:' + x.id, [
          { q: "Bu mahsulot originalmi va kafolati bormi?", a: "Ha, 100% original va rasmiy kafolat bilan yetkazib beriladi." }
        ]);
        const bodyHtml = `
          <div class="qa-list">${qas.map(item => `<div class="qa-item"><div class="q">❓ ${esc(item.q)}</div><div class="a">💬 ${esc(item.a)}</div></div>`).join('')}</div>
          <div style="display:flex;gap:8px;margin-top:12px">
            <input id="qaIn" placeholder="Sotuvchiga savol bering…" style="flex:1;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px;background:var(--bg)">
            <button type="button" class="prim" id="qaSend" style="width:auto;padding:0 18px;height:40px">Yuborish</button>
          </div>`;
        let qaWrap = host.querySelector('.qa-wrap');
        if (!qaWrap) {
          host.querySelectorAll('.pd-feat,.pd-spec,.pd-banner,.pd-user-desc').forEach(el => el.remove());
          qaWrap = document.createElement('div');
          qaWrap.className = 'qa-wrap';
          host.appendChild(qaWrap);
        }
        qaWrap.innerHTML = bodyHtml;
        $('#qaSend')?.addEventListener('click', () => {
          const qTxt = ($('#qaIn')?.value || '').trim();
          if (!qTxt) return;
          qas.push({ q: qTxt, a: "Rahmat! Savolingiz sotuvchiga yuborildi — odatda 1 soat ichida javob beriladi." });
          store.set('mb_qa:' + x.id, qas);
          qaBtn.click();
          MB.toast('Savolingiz yuborildi');
        });
      });
    }
  }

  function openBargainModal(x) {
    const minOk = Math.round(x.p * 0.90 / 1000) * 1000;
    openProModal(`
      <h3 style="font-size:21px;margin-bottom:6px">💰 Sotuvchi bilan savdolashish</h3>
      <p style="font-size:13.5px;color:var(--mut);margin-bottom:12px"><b>${esc(x.t.split(',')[0])}</b> (Hozirgi narx: <b>${formatCur(x.p)}</b>)</p>
      <div style="display:flex;gap:8px">
        <input id="bgOffer" type="number" value="${Math.round(x.p * 0.92 / 1000) * 1000}" style="flex:1;height:44px;border:1.5px solid var(--line);border-radius:12px;padding:0 12px">
        <button type="button" class="prim" id="bgSend" style="width:auto;padding:0 20px;height:44px">Taklif yuborish</button>
      </div>
      <div id="bgReply" style="margin-top:12px;font-size:13.5px"></div>
    `, 'narrow');

    $('#bgSend')?.addEventListener('click', () => {
      const offer = Number($('#bgOffer')?.value) || 0;
      const rep = $('#bgReply');
      if (offer <= 0) return;
      if (offer >= x.p) {
        rep.innerHTML = `<div class="ai-mod-card ok">Bu narx katalog narxidan kam emas — bemalol savatga qo'shishingiz mumkin!</div>`;
      } else if (offer >= minOk) {
        const diff = x.p - offer;
        const code = 'SAVDO' + x.id;
        addCoupon(code, `${MB.money(diff)} so'm shaxsiy savdo chegirmasi`, 'flat', diff);
        rep.innerHTML = `<div class="ai-mod-card ok"><b>🤝 Kelishdik!</b><p>Sotuvchi ${formatCur(offer)} narxiga rozi bo'ldi. Shaxsiy promo-kodingiz: <b>${code}</b></p><button type="button" class="prim" id="bgUseNow" style="margin-top:8px">Savatga qo'shib qo'llash</button></div>`;
        $('#bgUseNow')?.addEventListener('click', () => {
          if (!MB.addCartItem(x.id, (MB.getCart()[x.id] || 0) + 1)) return;
          activePromo = resolveCoupon(code);
          closeProModal();
          MB.openDrawer();
        });
      } else {
        rep.innerHTML = `<div class="ai-mod-card bad"><b>😅 Bu juda arzon!</b><p>Sotuvchi eng kamida <b>${formatCur(minOk)}</b> atrofidagi taklifni ko'rib chiqa oladi. Qayta urinib ko'ring!</p></div>`;
      }
      applyCurrencyToDom($('#proModalCard'));
    });
  }

  /* ---------------- Register Global Hooks & Init ---------------- */
  window.MBHooks = {
    isCompared,
    onItemAct: handleCardAct,
    onRenderGrid: () => { applyCurrencyToDom($('#grid')); },
    cartSummary,
    onRenderCart,
    onRenderCheckout: () => { applyCurrencyToDom($('#checkoutPage')); },
    applyPromo: applyPromoCode,
    clearPromo: clearPromoCode,
    setBonus: setBonusToggle,
    getCheckoutProState,
    formatCur,
    finalizeOrder,
    onOrderPlaced,
    onRenderPd: enhancePdp,
    onQuickBuy: openQuickBuyModal,
    userMenuExtra: () => {
      if (MB.isAdmin()) return '';
      const w = getWallet();
      return `<button class="mb" data-u="pro_wallet">🎁 Bonuslar: ${formatCur(w.points)}</button><button class="mb" data-u="pro_wheel">🎡 Omad g'ildiragi</button>`;
    },
    onAuthChange: () => { renderNotifBadge(); }
  };

  // User menu extra clicks
  $('#umenu')?.addEventListener('click', e => {
    const b = e.target.closest('[data-u^="pro_"]');
    if (!b) return;
    $('#umenu').classList.remove('on');
    if (b.dataset.u === 'pro_tg') { openTelegramSetupModal(); return; }
    openWheelAndQuests();
  });

  // Admin panelga "Telegram bot" tugmasini qo'shmaslik (o'rniga o'rnatilgan Maxfiy chat ishlaydi)

  // Topbar & Header triggers
  $('#hnotif')?.addEventListener('click', openNotificationsModal);
  $('#trackOrderLink')?.addEventListener('click', () => openOrderTracker());
  $('#cmdBtn')?.addEventListener('click', openCommandPalette);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
    }
  });

  // Quest hooks for Pickup and AI
  $('#pickup')?.addEventListener('click', e => { if (e.target.closest('#pkOk')) completeQuest('q_pk'); });
  $('#aiform')?.addEventListener('submit', () => completeQuest('q_ai'));

  /* ---------------- 13. Visual Wow FX: Sparkles, Confetti, 3D Hero Tilt, Live Social Proof ---------------- */
  function spawnSparkles(el, baseColor) {
    if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = [baseColor || '#10B981', '#F59E0B', '#34D399', '#3B82F6'];
    for (let i = 0; i < 10; i++) {
      const sp = document.createElement('span');
      sp.className = 'mb-sparkle';
      const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const dist = 28 + Math.random() * 34;
      sp.style.left = cx + 'px';
      sp.style.top = cy + 'px';
      sp.style.background = colors[i % colors.length];
      sp.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      sp.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 750);
    }
  }

  function launchConfetti() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    let cv = $('#mbConfetti');
    if (cv) cv.remove();
    cv = document.createElement('canvas');
    cv.id = 'mbConfetti';
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    const colors = ['#10B981', '#F59E0B', '#34D399', '#3B82F6', '#EC4899', '#EF4437'];
    const pieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * cv.width,
      y: -20 - Math.random() * 140,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 5,
      vy: 3 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    let frames = 0;
    function step() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      pieces.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.vy += 0.08;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frames++;
      if (frames < 150) requestAnimationFrame(step);
      else cv.remove();
    }
    requestAnimationFrame(step);
  }

  function initHeroWowFX() {
    const hero = $('#uzhero'), art = $('.uzart');
    if (hero && art && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      hero.addEventListener('mousemove', e => {
        const r = hero.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        art.style.transform = `perspective(900px) rotateY(${(nx * 12).toFixed(2)}deg) rotateX(${(-ny * 10).toFixed(2)}deg)`;
      });
      hero.addEventListener('mouseleave', () => { art.style.transform = ''; });
    }
    const animateCount = (el, target) => {
      if (!el || !target) return;
      let cur = 0;
      const step = Math.max(1, Math.ceil(target / 24));
      const t = setInterval(() => {
        cur = Math.min(target, cur + step);
        el.textContent = cur + '+';
        if (cur >= target) clearInterval(t);
      }, 28);
    };
    animateCount($('#stP'), MB.getP().length);
    animateCount($('#stC'), MB.allCats().length);
  }

  function initLiveProof() {
    if (localStorage.getItem('mb_lp_muted')) return;
    const pill = document.createElement('div');
    pill.className = 'live-proof';
    pill.id = 'liveProof';
    document.body.appendChild(pill);

    const cities = ['Toshkent', 'Samarqand', 'Buxoro', "Farg'ona", 'Namangan', 'Andijon'];
    const buyers = ['Sardor', 'Madina', 'Azizbek', 'Dilnoza', 'Javohir', 'Nilufar'];
    let currentPid = null;

    const showOne = () => {
      if (document.documentElement.classList.contains('auth-gate') || MB.getPdOpen() || document.body.classList.contains('checkout-on')) return;
      const P = MB.getP();
      if (!P.length) return;
      const p = P[Math.floor(Math.random() * Math.min(12, P.length))];
      const city = cities[Math.floor(Math.random() * cities.length)];
      const buyer = buyers[Math.floor(Math.random() * buyers.length)];
      currentPid = p.id;
      pill.innerHTML = `<img src="${MB.imgSrc(p)}" alt=""><div><b>${esc(city)}dan ${esc(buyer)} xarid qildi</b><small>🔥 ${esc(p.t.split(',')[0].slice(0, 32))} · hozirgina</small></div><button type="button" class="lp-x" aria-label="Yopish">×</button>`;
      pill.classList.add('on');
      setTimeout(() => pill.classList.remove('on'), 5500);
    };

    pill.addEventListener('click', e => {
      if (e.target.closest('.lp-x')) {
        pill.classList.remove('on');
        localStorage.setItem('mb_lp_muted', '1');
        return;
      }
      if (currentPid) {
        pill.classList.remove('on');
        MB.openDetail(currentPid);
      }
    });

    setTimeout(() => {
      showOne();
      setInterval(showOne, 22000);
    }, 6500);
  }

  // Init everything cleanly
  initThemeAndCurrency();
  initSearchEnhancements();
  renderProHub();
  renderFlashDeals();
  initViewToggle();
  renderRecentlyViewed();
  renderCompareBar();
  renderNotifBadge();
  initFooterModals();
  initHeroWowFX();
  initLiveProof();
  if (cmpList.length) MB.renderGrid();
  applyCurrencyToDom();

  // Handle #group=<code> URLs if shared
  if (/^#group=/.test(location.hash)) {
    const m = /GRP-(\d+)/.exec(location.hash);
    if (m) openGroupBuyModal(+m[1]);
  }
})();
