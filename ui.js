/* RajAudio UI: mini player + full Now Playing screen. Pure DOM/CSS; no Web Audio, background playback untouched. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const g = id => document.getElementById(id);
  const cur = () => allTracks.find(x => x.uid === playingTrackUid);
  const fmt = s => (isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00');
  const I = {
    pl: '<path d="M8 5v14l11-7z"/>', pa: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
    nx: '<path d="M6 5l9 7-9 7zM17 5h2v14h-2z"/>', pv: '<path d="M18 5l-9 7 9 7zM5 5h2v14H5z"/>',
    dn: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    sh: '<path d="M16 4h4v4M20 4l-6 6M4 20l16-16M16 20h4v-4M20 20l-5-5M4 4l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    mu: '<path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="18" r="2.5" fill="currentColor"/><circle cx="17" cy="16" r="2.5" fill="currentColor"/>'
  };
  const svg = p => `<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%">${p}</svg>`;
  const st = document.createElement('style');
  st.textContent = `
  #rjMini{position:fixed;left:10px;right:10px;bottom:calc(env(safe-area-inset-bottom) + 10px);z-index:900;display:none;align-items:center;gap:10px;direction:ltr;padding:8px 10px;border-radius:18px;background:rgba(36,18,26,.92);border:1px solid rgba(255,255,255,.08);box-shadow:0 10px 30px rgba(0,0,0,.55);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:var(--text);overflow:hidden}
  #rjMini.on{display:flex}
  #rjMini .th{width:46px;height:46px;border-radius:11px;background:linear-gradient(135deg,#9b2247,#3a0f1f);flex:none;object-fit:cover;display:flex;align-items:center;justify-content:center}
  #rjMini .tx{flex:1;min-width:0;direction:rtl;text-align:start}
  #rjMini .t1{font-weight:800;font-size:.92rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rjMini .t2{font-size:.75rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rjMini button{width:42px;height:42px;padding:7px;border-radius:50%;background:transparent;border:0;color:var(--text);flex:none}
  #rjMini .pp{background:var(--accent);color:#fff}
  #rjMini .bar{position:absolute;left:0;bottom:0;height:3px;background:var(--accent-2,#c0305e);width:0}
  body.rj-has-mini{padding-bottom:calc(env(safe-area-inset-bottom) + 92px)}
  #rjNP{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;align-items:center;padding:calc(env(safe-area-inset-top) + 10px) 22px calc(env(safe-area-inset-bottom) + 22px);color:#fff;background:linear-gradient(180deg,var(--rjc,#6b1832) 0%,#130a0e 88%);transform:translateY(100%);transition:transform .38s cubic-bezier(.2,.8,.2,1);visibility:hidden;touch-action:none;will-change:transform}
  #rjNP.on{transform:none;visibility:visible}
  #rjNP .hd{display:flex;width:100%;justify-content:space-between;align-items:center;direction:ltr}
  #rjNP .hd button{width:44px;height:44px;padding:9px;background:rgba(255,255,255,.1);border:0;border-radius:50%;color:#fff}
  #rjNP .hd span{font-size:.8rem;opacity:.75;letter-spacing:.08em}
  #rjNP .cv{width:min(80vw,46vh,340px);aspect-ratio:1;margin:auto 0;border-radius:26px;object-fit:cover;background:linear-gradient(135deg,#9b2247,#3a0f1f);box-shadow:0 30px 60px rgba(0,0,0,.55);transform:scale(.86);transition:transform .5s cubic-bezier(.2,.8,.2,1);display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.5)}
  #rjNP.pl .cv{transform:scale(1)}
  #rjNP .cv svg{width:38%;height:38%}
  #rjNP .ti{width:100%;text-align:start}
  #rjNP .ti b{display:block;font-size:1.45rem;font-weight:800;line-height:1.3}
  #rjNP .ti i{font-style:normal;opacity:.7}
  #rjNP input[type=range]{direction:ltr;width:100%;margin:14px 0 2px}
  #rjNP .tm{display:flex;justify-content:space-between;width:100%;font-size:.78rem;opacity:.7;direction:ltr}
  #rjNP .ct{display:flex;width:100%;justify-content:space-between;align-items:center;direction:ltr;margin-top:10px}
  #rjNP .ct button{width:50px;height:50px;padding:11px;background:transparent;border:0;color:#fff;opacity:.9}
  #rjNP .ct .big{width:76px;height:76px;padding:20px;background:#fff;color:#7d1a39;border-radius:50%;box-shadow:0 10px 30px rgba(0,0,0,.4)}
  #rjNP .ct .off{opacity:.4}
  #rjNP .sp{display:flex;gap:8px;margin-top:14px;direction:ltr}
  #rjNP .sp button{padding:7px 14px;border-radius:999px;border:0;background:rgba(255,255,255,.12);color:#fff;font-weight:700;font-size:.8rem}
  #rjNP .sp .on{background:#fff;color:#7d1a39}`;
  document.head.appendChild(st);

  const mini = document.createElement('div'); mini.id = 'rjMini';
  mini.innerHTML = `<div class="th" id="rjMT"></div><div class="tx"><div class="t1" id="rjM1"></div><div class="t2" id="rjM2"></div></div><button id="rjMP" class="pp" aria-label="play"></button><button id="rjMN" aria-label="next">${svg(I.nx)}</button><div class="bar" id="rjMB"></div>`;
  document.body.appendChild(mini);
  const np = document.createElement('div'); np.id = 'rjNP';
  np.innerHTML = `<div class="hd"><button id="rjNC" aria-label="close">${svg(I.dn)}</button><span>RAJAUDIO</span><button id="rjNH" aria-label="like"></button></div>
  <div class="cv" id="rjNV"></div><div class="ti"><b id="rjN1"></b><i id="rjN2"></i></div>
  <input id="rjNS" type="range" min="0" max="1000" value="0"><div class="tm"><span id="rjNa">0:00</span><span id="rjNb">0:00</span></div>
  <div class="ct"><button id="rjNR"></button><button id="rjNPv">${svg(I.pv)}</button><button class="big" id="rjNPl"></button><button id="rjNNx">${svg(I.nx)}</button><button id="rjNSh">${svg(I.sh)}</button></div>
  <div class="sp" id="rjNSp">${[0.75, 1, 1.25, 1.5].map(v => `<button data-r="${v}">${v}x</button>`).join('')}</div>`;
  document.body.appendChild(np);

  const playing = () => !activeMedia.paused;
  function art() { const a = g('artPreview'); return a && a.getAttribute('src') && a.naturalWidth ? a.src : null; }
  function color(src) {
    if (!src) { np.style.removeProperty('--rjc'); return; }
    const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0, w = 0; for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), k = .2 + (mx - mn) / 255; r += d[i] * k; gg += d[i + 1] * k; b += d[i + 2] * k; w += k; } np.style.setProperty('--rjc', `rgb(${r / w * .8 | 0},${gg / w * .8 | 0},${b / w * .8 | 0})`); } catch (e) { } }; im.src = src;
  }
  let lastArt = null;
  function sync() {
    const t = cur(), on = !!t;
    mini.classList.toggle('on', on); document.body.classList.toggle('rj-has-mini', on);
    const title = g('nowTitle').textContent, artist = g('nowArtist').textContent, a = art();
    g('rjM1').textContent = g('rjN1').textContent = title; g('rjM2').textContent = artist; g('rjN2').textContent = artist;
    const img = a ? `<img src="${a}" style="width:100%;height:100%;border-radius:inherit;object-fit:cover">` : svg(I.mu);
    g('rjMT').innerHTML = img; g('rjNV').innerHTML = a ? img : svg(I.mu);
    if (a !== lastArt) { lastArt = a; color(a); }
    const p = playing(); np.classList.toggle('pl', p);
    g('rjMP').innerHTML = svg(p ? I.pa : I.pl); g('rjNPl').innerHTML = svg(p ? I.pa : I.pl);
    const like = g('nowLikeBtn'); g('rjNH').textContent = like ? like.textContent : '♡'; g('rjNH').style.fontSize = '1.4rem';
    const ri = g('repeatIcon'); g('rjNR').innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" width="100%" height="100%">${ri ? ri.innerHTML : ''}</svg>`;
    g('rjNR').classList.toggle('off', !g('repeatBtn').classList.contains('active-mode'));
    g('rjNSh').classList.toggle('off', !g('shuffleBtn').classList.contains('active-mode'));
    np.querySelectorAll('#rjNSp button').forEach(b => b.classList.toggle('on', +b.dataset.r === activeMedia.playbackRate));
  }
  let drag = false;
  function prog() {
    const m = activeMedia, d = m.duration, c = m.currentTime;
    if (d > 0) { g('rjMB').style.width = (c / d * 100) + '%'; if (!drag) g('rjNS').value = c / d * 1000; }
    g('rjNa').textContent = fmt(c); g('rjNb').textContent = fmt(d);
  }
  [audioPlayer, videoPlayer].forEach(e => { ['play', 'pause', 'loadedmetadata'].forEach(n => e.addEventListener(n, sync)); e.addEventListener('timeupdate', () => { if (e === activeMedia) prog(); }); });
  new MutationObserver(sync).observe(g('nowTitle'), { childList: true, characterData: true, subtree: true });
  new MutationObserver(sync).observe(g('artPreview'), { attributes: true, attributeFilter: ['src'] });
  const like = g('nowLikeBtn'); if (like) new MutationObserver(sync).observe(like, { childList: true, characterData: true, subtree: true });
  const click = id => g(id).click();
  g('rjMP').onclick = e => { e.stopPropagation(); click('playPauseBtn'); setTimeout(sync, 80); };
  g('rjMN').onclick = e => { e.stopPropagation(); click('nextBtn'); };
  g('rjNPl').onclick = () => { click('playPauseBtn'); setTimeout(sync, 80); };
  g('rjNPv').onclick = () => click('prevBtn'); g('rjNNx').onclick = () => click('nextBtn');
  g('rjNR').onclick = () => { click('repeatBtn'); setTimeout(sync, 60); }; g('rjNSh').onclick = () => { click('shuffleBtn'); setTimeout(sync, 60); };
  g('rjNH').onclick = () => { if (like) like.click(); setTimeout(sync, 60); };
  g('rjNSp').onclick = e => { const r = +(e.target.dataset && e.target.dataset.r); if (!r) return; playbackRate = r; audioPlayer.playbackRate = r; videoPlayer.playbackRate = r; sync(); };
  const s = g('rjNS'); s.addEventListener('input', () => { drag = true; const d = activeMedia.duration; if (d > 0) g('rjNa').textContent = fmt(s.value / 1000 * d); });
  s.addEventListener('change', () => { const d = activeMedia.duration; if (d > 0) activeMedia.currentTime = s.value / 1000 * d; drag = false; });
  const open = () => { sync(); prog(); np.style.transform = ''; np.classList.add('on'); }, close = () => { np.style.transform = ''; np.classList.remove('on'); };
  mini.onclick = open; g('rjNC').onclick = close;
  let y0 = null; np.addEventListener('touchstart', e => { y0 = e.target.closest('input') ? null : e.touches[0].clientY; }, { passive: true });
  np.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) { np.style.transition = 'none'; np.style.transform = `translateY(${dy}px)`; } }, { passive: true });
  np.addEventListener('touchend', e => { if (y0 == null) return; np.style.transition = ''; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (dy > 120) close(); else np.style.transform = ''; });
  sync();

  // ---------- icons for small buttons (heart, move, delete, queue)
  const M = (p, fill) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${fill ? '#000' : 'none'}" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`)}")`;
  const HEART = 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.6 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z';
  const mk = (sel, mask, extra = '') => `${sel}{font-size:0!important;display:inline-flex;align-items:center;justify-content:center;min-width:38px;min-height:38px;padding:0!important;${extra}}${sel}::before{content:"";width:21px;height:21px;background:currentColor;-webkit-mask:${mask} center/contain no-repeat;mask:${mask} center/contain no-repeat}`;
  const s3 = document.createElement('style');
  s3.textContent = mk('.row-heart-btn:not(.rj-q)', M(`<path d="${HEART}"/>`)) + '.row-heart-btn.liked::before{background:#e0467a;-webkit-mask-image:' + M(`<path d="${HEART}"/>`, 1) + ';mask-image:' + M(`<path d="${HEART}"/>`, 1) + '}'
    + mk('.row-heart-btn.rj-q', M('<path d="M4 7h12M4 12h8M4 17h8M18 13v8M14 17h8"/>'))
    + mk('.remove-btn:not(.danger)', M('<path d="M7 8h13l-3-3M17 16H4l3 3"/>')) + mk('.remove-btn.danger', M('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'))
    + mk('#nowLikeBtn', M(`<path d="${HEART}"/>`)) + '#nowLikeBtn[data-l="1"]::before{background:#e0467a;-webkit-mask-image:' + M(`<path d="${HEART}"/>`, 1) + ';mask-image:' + M(`<path d="${HEART}"/>`, 1) + '}'
    + `#rjNav{position:fixed;left:0;right:0;bottom:0;z-index:950;display:flex;justify-content:space-around;direction:ltr;padding:6px 0 calc(env(safe-area-inset-bottom) + 6px);background:rgba(19,10,14,.94);border-top:1px solid rgba(255,255,255,.07);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
    #rjNav button{flex:1;height:46px;background:transparent;border:0;color:var(--muted);padding:0;display:flex;align-items:center;justify-content:center}
    #rjNav button svg{width:25px;height:25px}#rjNav button.on{color:#e0467a}
    #rjMini{bottom:calc(env(safe-area-inset-bottom) + 64px)!important}
    body.rj-has-mini{padding-bottom:calc(env(safe-area-inset-bottom) + 150px)!important}body{padding-bottom:calc(env(safe-area-inset-bottom) + 70px)}
    #rjHome{position:fixed;inset:0;z-index:800;overflow:auto;background:var(--bg);padding:calc(env(safe-area-inset-top) + 14px) 0 calc(env(safe-area-inset-bottom) + 150px);display:none}
    #rjHome.on{display:block}#rjHome h2{margin:18px 16px 10px;font-size:1.15rem}
    #rjHome .row{display:flex;gap:12px;overflow-x:auto;padding:0 16px;scroll-snap-type:x mandatory;direction:rtl}
    #rjHome .cd{flex:0 0 132px;scroll-snap-align:start;background:var(--card);border-radius:16px;padding:8px;border:1px solid var(--border)}
    #rjHome .cd .im{width:100%;aspect-ratio:1;border-radius:11px;background:linear-gradient(135deg,#9b2247,#3a0f1f);overflow:hidden;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.55)}
    #rjHome .cd .im img{width:100%;height:100%;object-fit:cover}#rjHome .cd .im svg{width:40%}
    #rjHome .cd b{display:block;margin-top:7px;font-size:.82rem;line-height:1.35;max-height:2.7em;overflow:hidden}
    #rjQ{position:fixed;inset:0;z-index:1100;background:rgba(10,4,7,.97);overflow:auto;padding:calc(env(safe-area-inset-top) + 14px) 16px calc(env(safe-area-inset-bottom) + 20px);display:none;color:#fff}
    #rjQ.on{display:block}#rjQ .r{display:flex;align-items:center;gap:6px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.07)}#rjQ .r span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    #rjQ button{background:rgba(255,255,255,.1);border:0;color:#fff;border-radius:10px;min-width:38px;height:36px}#rjQ h3{color:#e0467a;margin:16px 0 4px}
    #rjToast{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 150px);transform:translateX(-50%);z-index:1200;background:#fff;color:#7d1a39;padding:8px 16px;border-radius:999px;font-weight:700;font-size:.85rem;opacity:0;transition:opacity .25s;pointer-events:none}#rjToast.on{opacity:1}`;
  document.head.appendChild(s3);
  const origSync = sync;
  const likeEl = g('nowLikeBtn'); const setL = () => { if (likeEl) likeEl.dataset.l = likeEl.textContent.trim() === '♥' ? '1' : ''; g('rjNH').innerHTML = svg(likeEl && likeEl.dataset.l ? `<path d="${HEART}" fill="#e0467a" stroke="#e0467a" stroke-width="1.6"/>` : `<path d="${HEART}" fill="none" stroke="#fff" stroke-width="2"/>`); };
  if (likeEl) { new MutationObserver(setL).observe(likeEl, { childList: true, characterData: true, subtree: true }); setL(); }
  setInterval(setL, 1500);

  // ---------- queue
  const Q = [];
  const toast = m => { let t = g('rjToast'); if (!t) { t = document.createElement('div'); t.id = 'rjToast'; document.body.appendChild(t); } t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1600); };
  const tn = t => (t.meta && t.meta.title) || t.name || '';
  const _gn = window.getNextTrackCandidate, _pt = window.playTrackByUid;
  window.getNextTrackCandidate = function (auto = true) {
    while (Q.length && Q[0] === playingTrackUid) Q.shift();
    if (Q.length && !(auto && repeatMode === 2)) { const t = allTracks.find(x => x.uid === Q[0]); if (t) return t; Q.shift(); }
    return _gn.call(this, auto);
  };
  window.playTrackByUid = function (uid, ...r) { if (Q[0] === uid) Q.shift(); return _pt.call(this, uid, ...r); };
  window.rjQueueAdd = uid => { Q.push(uid); toast('أُضيفت إلى التشغيل التالي'); };
  const qv = document.createElement('div'); qv.id = 'rjQ'; document.body.appendChild(qv);
  const X = '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
  function renderQ() {
    const list = getTracksForPlaylist(playingPlaylistId || activePlaylistId) || [], ci = list.findIndex(x => x.uid === playingTrackUid), up = list.slice(ci + 1, ci + 11);
    qv.innerHTML = `<div class="r"><b style="flex:1">قائمة الانتظار</b><button id="rjQX" aria-label="close">${svg(X)}</button></div>
    <h3>التشغيل التالي</h3>${Q.map((u, i) => { const t = allTracks.find(x => x.uid === u); return t ? `<div class="r"><span>${tn(t)}</span><button data-u="${i}">▲</button><button data-d="${i}">▼</button><button data-x="${i}">${'✕'}</button></div>` : ''; }).join('') || '<div class="r"><span style="opacity:.6">فارغة — أضف بزر + بجانب أي أغنية</span></div>'}
    <h3>التالي في القائمة</h3>${up.map(t => `<div class="r"><span>${tn(t)}</span></div>`).join('')}`;
    g('rjQX').onclick = () => qv.classList.remove('on');
    qv.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const i = +b.dataset.u; if (i > 0) [Q[i - 1], Q[i]] = [Q[i], Q[i - 1]]; renderQ(); });
    qv.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const i = +b.dataset.d; if (i < Q.length - 1) [Q[i + 1], Q[i]] = [Q[i], Q[i + 1]]; renderQ(); });
    qv.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { Q.splice(+b.dataset.x, 1); renderQ(); });
  }
  const qb = document.createElement('button'); qb.setAttribute('aria-label', 'queue'); qb.innerHTML = svg('<path d="M4 7h12M4 12h8M4 17h8M18 13v8M14 17h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'); qb.style.cssText = 'width:38px;height:38px;padding:7px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff';
  qb.onclick = () => { renderQ(); qv.classList.add('on'); }; g('rjNSp').appendChild(qb);

  // ---------- home + bottom nav
  const home = document.createElement('div'); home.id = 'rjHome'; document.body.appendChild(home);
  const nav = document.createElement('div'); nav.id = 'rjNav';
  const NI = { h: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', s: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', l: '<path d="M5 4v16M10 4v16M15 6l4 13"/>' };
  nav.innerHTML = Object.keys(NI).map(k => `<button data-n="${k}" aria-label="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${NI[k]}</svg></button>`).join('');
  document.body.appendChild(nav);
  const mark = k => nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.n === k));
  let F = {}; try { F = JSON.parse(localStorage.getItem('rj_feat_v1') || '{}'); } catch (e) { }
  const card = t => `<div class="cd" data-u="${t.uid}"><div class="im">${t.meta && t.meta.coverUrl ? `<img src="${t.meta.coverUrl}">` : svg(I.mu)}</div><b>${tn(t)}</b></div>`;
  const rowH = (title, arr) => arr.length ? `<h2>${title}</h2><div class="row">${arr.map(card).join('')}</div>` : '';
  function buildHome() {
    try { F = JSON.parse(localStorage.getItem('rj_feat_v1') || '{}'); } catch (e) { }
    const P = (F.st && F.st.p) || {}, byFp = new Map(allTracks.map(t => [getTrackFingerprint(t), t]));
    const top = Object.entries(P).sort((a, b) => b[1].n - a[1].n).map(([k]) => byFp.get(k)).filter(Boolean).slice(0, 10);
    const last = byFp.get(localStorage.getItem('rj_last')), recent = allTracks.slice(-10).reverse();
    const fresh = allTracks.filter(t => !P[getTrackFingerprint(t)]).sort(() => Math.random() - .5).slice(0, 10);
    home.innerHTML = `<h2 style="font-size:1.5rem">RajAudio</h2>` + rowH('تابع من حيث توقفت', last ? [last] : []) + rowH('الأكثر تشغيلاً', top) + rowH('أُضيف حديثاً', recent) + rowH('مقترحات لم تسمعها', fresh) + (allTracks.length ? '' : '<p style="margin:20px 16px;opacity:.6">أضف أغانٍ من المكتبة لتظهر هنا</p>');
    home.querySelectorAll('.cd').forEach(c => c.onclick = () => { playTrackByUid(c.dataset.u, true); go('l'); });
  }
  function go(k) {
    mark(k); home.classList.remove('on');
    if (k === 'h') { buildHome(); home.classList.add('on'); }
    else if (k === 's') { window.scrollTo({ top: 0, behavior: 'smooth' }); const i = g('globalSearchInput'); if (i) setTimeout(() => i.focus(), 250); }
    else { const pc = document.querySelector('.playlist-card'); if (pc) pc.scrollIntoView({ behavior: 'smooth' }); }
  }
  nav.querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.n)); mark('l');
  new MutationObserver(() => { const t = cur(); if (t) localStorage.setItem('rj_last', getTrackFingerprint(t)); }).observe(g('nowTitle'), { childList: true, characterData: true, subtree: true });
})();
