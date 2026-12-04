/* RajAudio extras: labels toggle, stage mode, song tools (markers, A-B clips, notes, speed trainer), resume.
   Uses only the normal audio/video elements (no Web Audio). Does not touch crossfade. */
(function () {
  const KEY = 'rj_feat_v1';
  let S = {}; try { S = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  S.labels = !!S.labels; S.songs = S.songs || {}; S.pos = S.pos || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const $ = (s, r = document) => r.querySelector(s);
  const cur = () => allTracks.find(x => x.uid === playingTrackUid);
  const fp = tr => tr ? getTrackFingerprint(tr) : null;
  const tn = tr => tr ? (tr.title || tr.name || (tr.meta && tr.meta.title) || tr.fileName || '') : '';
  const song = () => { const k = fp(cur()); if (!k) return null; return S.songs[k] = S.songs[k] || { m: [], c: [], n: '' }; };
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const css = document.createElement('style');
  css.textContent = `
  .rj-ov{position:fixed;inset:0;z-index:999;display:none;background:var(--bg);color:var(--text);padding:calc(env(safe-area-inset-top) + 16px) 18px calc(env(safe-area-inset-bottom) + 18px);flex-direction:column;overflow:auto}
  .rj-ov.on{display:flex}
  .rj-stage{background:radial-gradient(circle at 50% 30%,#4a1428,#130a0e 70%);text-align:center;justify-content:space-between;touch-action:pan-y}
  .rj-stage h2{font-size:clamp(1.8rem,8vw,3.2rem);margin:20px 0 6px;font-weight:800}
  .rj-stage .nx{color:var(--muted);font-size:1.1rem}
  .rj-big{display:flex;gap:14px;justify-content:center;direction:ltr}
  .rj-big button{flex:1;padding:28px 0;font-size:1.6rem;border-radius:22px}
  .rj-row{display:flex;gap:8px;align-items:center;margin:6px 0;flex-wrap:wrap}
  .rj-row .g{flex:1;min-width:0;text-align:start}
  .rj-ov h3{margin:16px 0 6px;font-size:.95rem;color:var(--accent-2)}
  .rj-ov textarea{width:100%;min-height:80px;background:var(--card-2);color:var(--text);border:1px solid var(--border);border-radius:12px;padding:10px;font:inherit}`;
  document.head.appendChild(css);

  // header buttons
  const top = $('.actions-top');
  const mk = (t, f, id) => { const b = document.createElement('button'); b.id = id; b.title = t; b.onclick = f; top.insertBefore(b, top.firstChild); return b; };
  const ov = h => { const e = document.createElement('div'); e.className = 'rj-ov'; document.body.appendChild(e); return e; };

  // ---- stage mode
  const stage = ov(); stage.classList.add('rj-stage');
  stage.innerHTML = '<div><button id="rjSX" style="float:left">✕</button><h2 id="rjT"></h2><div class="nx" id="rjN"></div></div><div class="rj-big"><button id="rjP">⏮</button><button class="primary" id="rjPl">⏯</button><button id="rjNx">⏭</button></div><div class="nx">اضغط مرتين يمين/يسار: ±10 ثوانٍ · اسحب للتغيير</div>';
  let wl = null;
  const refresh = () => { $('#rjT', stage).textContent = nowTitle.textContent; const n = getNextTrackCandidate(true); $('#rjN', stage).textContent = n ? 'التالي: ' + tn(n) : ''; };
  const open = async () => { refresh(); stage.classList.add('on'); try { wl = await navigator.wakeLock.request('screen'); } catch (e) {} };
  const close = () => { stage.classList.remove('on'); try { wl && wl.release(); } catch (e) {} };
  $('#rjSX', stage).onclick = close;
  $('#rjP', stage).onclick = () => $('#prevBtn').click();
  $('#rjPl', stage).onclick = () => $('#playPauseBtn').click();
  $('#rjNx', stage).onclick = () => $('#nextBtn').click();
  new MutationObserver(refresh).observe(nowTitle, { childList: true, characterData: true, subtree: true });
  let lt = 0, sx = 0;
  stage.addEventListener('click', e => { if (e.target.closest('button')) return; const n = Date.now(); if (n - lt < 350) { activeMedia.currentTime += (e.clientX > innerWidth / 2 ? 10 : -10); } lt = n; });
  stage.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
  stage.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 90) $(dx < 0 ? '#nextBtn' : '#prevBtn').click(); });
  mk('وضع المسرح', open, 'rjStageBtn');

  // ---- song tools
  const tools = ov();
  const lyr = ov(); lyr.innerHTML = '<button id="rjLX" style="align-self:flex-start">✕</button><div id="rjLyT" style="white-space:pre-wrap;font-size:1.7rem;line-height:2.1;text-align:center;padding:10px 0"></div>';
  $('#rjLX', lyr).onclick = () => lyr.classList.remove('on');
  const names = ['مقدمة', 'كوبليه', 'لازمة', 'ختام'];
  let trainer = null;
  const render = () => {
    const s = song(); if (!s) { tools.innerHTML = '<button id="rjTX">✕</button><p>شغّل أغنية أولاً</p>'; $('#rjTX', tools).onclick = () => tools.classList.remove('on'); return; }
    const ab = window.__ab ? window.__ab.get() : [null, null];
    tools.innerHTML = `<div class="rj-row"><b class="g">${esc(nowTitle.textContent)}</b><button id="rjTX">✕</button></div>
    <h3>علامات</h3><div class="rj-row">${names.map((n, i) => `<button data-mk="${i}">+ ${n}</button>`).join('')}</div>
    ${s.m.map((m, i) => `<div class="rj-row"><button class="g" data-go="${m.t}">${esc(m.n)} · ${fmt(m.t)}</button><button class="danger" data-dm="${i}">حذف</button></div>`).join('')}
    <h3>مقاطع A-B محفوظة</h3><div class="rj-row"><button id="rjSaveAB">حفظ المقطع الحالي (A-B)</button></div>
    ${s.c.map((c, i) => `<div class="rj-row"><button class="g" data-clip="${i}">${esc(c.n)} · ${fmt(c.a)}–${fmt(c.b)}</button><button class="danger" data-dc="${i}">حذف</button></div>`).join('')}
    <h3>مدرّب السرعة</h3><div class="rj-row"><button id="rjTr">${trainer ? 'إيقاف المدرّب' : 'ابدأ: 0.8 ← 0.9 ← 1.0 (30 ثانية لكل خطوة)'}</button></div>
    <h3>الكلمات</h3><textarea id="rjLy" style="min-height:120px">${esc(s.l||'')}</textarea><div class="rj-row"><button id="rjShowLy">عرض الكلمات بخط كبير</button></div>
    <h3>ملاحظات (مقام، إيقاع، تونية...)</h3><textarea id="rjNote">${esc(s.n)}</textarea>`;
    const q = x => tools.querySelectorAll(x);
    $('#rjTX', tools).onclick = () => tools.classList.remove('on');
    q('[data-mk]').forEach(b => b.onclick = () => { s.m.push({ n: names[b.dataset.mk], t: activeMedia.currentTime }); s.m.sort((a, b) => a.t - b.t); save(); render(); });
    q('[data-go]').forEach(b => b.onclick = () => { activeMedia.currentTime = +b.dataset.go; tools.classList.remove('on'); });
    q('[data-dm]').forEach(b => b.onclick = () => { s.m.splice(+b.dataset.dm, 1); save(); render(); });
    $('#rjSaveAB', tools).onclick = () => { const [a, b] = window.__ab.get(); if (a == null || b == null) { alert('حدّد A و B أولاً من لوحة التحكم'); return; } const n = prompt('اسم المقطع', 'مقطع ' + (s.c.length + 1)); if (n) { s.c.push({ n, a, b }); save(); render(); } };
    q('[data-clip]').forEach(b => b.onclick = () => { const c = s.c[+b.dataset.clip]; window.__ab.set(c.a, c.b); activeMedia.currentTime = c.a; tools.classList.remove('on'); });
    q('[data-dc]').forEach(b => b.onclick = () => { s.c.splice(+b.dataset.dc, 1); save(); render(); });
    $('#rjTr', tools).onclick = () => { if (trainer) { clearInterval(trainer); trainer = null; setRate(1); } else { const st = [0.8, 0.9, 1]; let i = 0; setRate(st[0]); trainer = setInterval(() => { i++; if (i >= st.length) { clearInterval(trainer); trainer = null; } else setRate(st[i]); }, 30000); } render(); };
    $('#rjLy', tools).oninput = e => { s.l = e.target.value; save(); };
    $('#rjShowLy', tools).onclick = () => { tools.classList.remove('on'); $('#rjLyT', lyr).textContent = s.l || 'لا توجد كلمات'; lyr.classList.add('on'); };
    $('#rjNote', tools).oninput = e => { s.n = e.target.value; save(); };
  };
  const setRate = r => { playbackRate = r; audioPlayer.playbackRate = r; videoPlayer.playbackRate = r; };
  mk('أدوات الأغنية', () => { render(); tools.classList.add('on'); }, 'rjToolsBtn');

  // ---- resume long tracks
  let lastSave = 0;
  [audioPlayer, videoPlayer].forEach(e => {
    e.addEventListener('timeupdate', () => { const n = Date.now(); if (e !== activeMedia || n - lastSave < 3000 || !(e.duration >= 480)) return; lastSave = n; const k = fp(cur()); if (k) { S.pos[k] = e.currentTime; save(); } });
    e.addEventListener('ended', () => { const k = fp(cur()); if (k) { delete S.pos[k]; save(); } });
    e.addEventListener('loadedmetadata', () => { if (e !== activeMedia || isCrossfading || !(e.duration >= 480)) return; const p = S.pos[fp(cur())]; if (p > 5 && p < e.duration - 10 && e.currentTime < 0.5) e.currentTime = p; });
  });

  // ---- stats
  S.st = S.st || { p: {}, sec: 0 };
  let lastT = 0;
  new MutationObserver(() => { const t = cur(); if (!t) return; const k = fp(t); const e = S.st.p[k] = S.st.p[k] || { n: 0, name: '' }; e.n++; e.name = tn(t) || nowTitle.textContent; save(); tint(); }).observe(nowTitle, { childList: true, characterData: true, subtree: true });
  [audioPlayer, videoPlayer].forEach(e => e.addEventListener('timeupdate', () => { if (e !== activeMedia) return; const d = e.currentTime - lastT; if (d > 0 && d < 2) S.st.sec += d; lastT = e.currentTime; }));
  setInterval(save, 15000);
  const st = ov();
  mk('إحصائيات', () => { const top = Object.values(S.st.p).sort((a, b) => b.n - a.n).slice(0, 10); st.innerHTML = `<div class="rj-row"><b class="g">إحصائيات الاستماع</b><button id="rjSTX">✕</button></div><h3>إجمالي الاستماع</h3><div style="font-size:1.6rem;font-weight:800">${Math.floor(S.st.sec / 3600)} س ${Math.floor(S.st.sec % 3600 / 60)} د</div><h3>الأكثر تشغيلاً</h3>${top.map((x, i) => `<div class="rj-row"><span>${i + 1}</span><span class="g">${esc(x.name)}</span><b>${x.n}</b></div>`).join('') || '<p>لا توجد بيانات بعد</p>'}`; $('#rjSTX', st).onclick = () => st.classList.remove('on'); st.classList.add('on'); }, 'rjStatsBtn');

  // ---- cover-based colors
  function tint() {
    const t = cur(), u = t && t.meta && t.meta.coverUrl;
    if (!u) { document.body.style.background = ''; return; }
    const im = new Image(); im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 8, 8);
        const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), k = 0.2 + (mx - mn) / 255; r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k; }
        document.body.style.background = `linear-gradient(180deg, rgba(${r / w | 0},${g / w | 0},${b / w | 0},.55) 0, var(--bg) 340px)`;
        document.body.style.backgroundColor = 'var(--bg)';
      } catch (e) { document.body.style.background = ''; }
    }; im.src = u;
  }

  // ---- icons (CSS masks, so language changes never overwrite them)
  const L = (p, o = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${o}>${p}</svg>`;
  const F = p => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#000" fill-rule="evenodd">${p}</svg>`;
  const LT = c => L('<circle cx="12" cy="12" r="9.5"/>').replace('</svg>', `<text x="12" y="16.5" text-anchor="middle" font-size="11" font-weight="800" font-family="-apple-system,Arial" fill="#000" stroke="none">${c}</text></svg>`);
  const N = (a, mir) => L(`<path d="M12 5V2L7 6l5 4V7a6 6 0 11-6 6"/><path d="M4 13a8 8 0 018-8" opacity="0"/>`, mir ? 'transform="scale(-1 1)"' : '').replace('</svg>', `<text x="12" y="17" text-anchor="middle" font-size="7.5" font-weight="800" font-family="-apple-system,Arial" fill="#000" stroke="none">10</text></svg>`);
  const IC = {
    quickLangBtn: L('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
    settingsBtn: L('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'),
    pickBtn: L('<path d="M12 5v14M5 12h14"/>').replace('stroke-width="2"','stroke-width="2.8"'),
    rewind10Btn: N(0, 0), forward10Btn: N(0, 1),
    pipSecondaryBtn: L('<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12" y="11" width="7" height="5" rx="1.2" fill="#000"/>'),
    pipBtn: L('<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12" y="11" width="7" height="5" rx="1.2" fill="#000"/>'),
    fsSecondaryBtn: L('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    fsBtn: L('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    abA: LT('A'), abB: LT('B'),
    clearBtn: L('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    deletePlBtn: L('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    renamePlBtn: L('<path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/>'),
    plCoverBtn: L('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'),
    exportBackupBtn: L('<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>'),
    importBackupBtn: L('<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>'),
    restoreAutoBackupBtn: L('<path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.5M3 4v4h4M12 8v4l3 2"/>'),
    closeSettingsBtn: L('<path d="M6 6l12 12M18 6L6 18"/>'), closeMoveModalBtn: L('<path d="M6 6l12 12M18 6L6 18"/>'),
    closeInfoModalBtn: L('<path d="M6 6l12 12M18 6L6 18"/>'), closeGlobalResultsBtn: L('<path d="M6 6l12 12M18 6L6 18"/>'),
    globalSearchClearBtn: L('<path d="M6 6l12 12M18 6L6 18"/>'),
    trackInfoBtn: L('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
    rjSX: L('<path d="M6 6l12 12M18 6L6 18"/>'), rjTX: L('<path d="M6 6l12 12M18 6L6 18"/>'), rjLX: L('<path d="M6 6l12 12M18 6L6 18"/>'), rjSTX: L('<path d="M6 6l12 12M18 6L6 18"/>'),
    abX: L('<path d="M6 6l12 12M18 6L6 18"/>'),
    rjStageBtn: L('<path d="M3 20h18M5 20V9l7-5 7 5v11"/><path d="M10 20v-5h4v5"/>'),
    rjToolsBtn: L('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
    rjStatsBtn: L('<path d="M5 20V11M12 20V4M19 20v-6"/>').replace('stroke-width="2"','stroke-width="2.8"')
  };
  const sty = document.createElement('style');
  sty.textContent = `.ic{font-size:0!important;width:44px;height:44px;padding:0!important;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
  .skip-controls .ic{width:auto;flex:1;border-radius:14px}
  .ic[hidden],.global-search-clear.ic:not(.visible){display:none}
  .global-search-clear.ic{width:32px;height:32px}
  .ic::before{content:"";width:22px;height:22px;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
  .ic.on-ic::before{filter:drop-shadow(0 0 4px var(--accent))}
  .transport-btn span{display:none!important}
  .spotify-transport{direction:ltr}
  #repeatBtn{order:1}#prevBtn{order:2}#playPauseBtn{order:3}#nextBtn{order:4}#shuffleBtn{order:5}
  .transport-btn svg{width:26px;height:26px}
  .spotify-play-btn{box-shadow:0 8px 24px rgba(155,34,71,.5)}`;
  document.head.appendChild(sty);
  const applyIcons = () => Object.keys(IC).forEach(id => { const el = document.getElementById(id); if (el && !el.classList.contains('ic')) { el.classList.add('ic'); el.style.setProperty('--ic', `url("data:image/svg+xml;utf8,${encodeURIComponent(IC[id])}")`); el.setAttribute('aria-label', el.title || id); } });
  applyIcons();

  // captions -> icons
  const CAP = { speedLabel: L('<path d="M4 17a8 8 0 1116 0M12 17l4-6"/><circle cx="12" cy="17" r="1.2" fill="#000"/>'), sleepLabel: L('<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>'), rjAbCap: L('<path d="M4 8h12l-3-3M20 16H8l3 3"/>') };
  const ab = document.querySelector('#abGroup .control-label'); if (ab) ab.id = 'rjAbCap';
  Object.keys(CAP).forEach(id => { const el = document.getElementById(id); if (el) { el.classList.add('ic-cap'); el.style.setProperty('--ic', `url("data:image/svg+xml;utf8,${encodeURIComponent(CAP[id])}")`); } });
  const s2 = document.createElement('style');
  s2.textContent = `.ic-cap{font-size:0!important;display:inline-flex}.ic-cap::before{content:"";width:22px;height:22px;background:var(--muted);-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
  .skip-controls{direction:ltr}#repeatBtn:not(.active-mode){opacity:.5}#repeatBtn.active-mode{filter:drop-shadow(0 0 6px var(--accent))}`;
  document.head.appendChild(s2);
  // repeat icon per mode: off (dim) / all (glow) / one (with 1)
  const rpt = document.getElementById('repeatBtn'), ri = document.getElementById('repeatIcon');
  const paintRepeat = () => { if (!ri) return; const one = typeof repeatMode !== 'undefined' && repeatMode === 2; ri.innerHTML = '<path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/>' + (one ? '<circle cx="12" cy="12" r="4.6" fill="var(--bg)"/><text x="12" y="15.4" text-anchor="middle" font-size="8.5" font-weight="800" font-family="-apple-system,Arial" fill="currentColor">1</text>' : ''); };
  if (rpt) { rpt.addEventListener('click', () => setTimeout(paintRepeat, 0)); paintRepeat(); }
  // re-apply icons to buttons created later
  let raf = 0; new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(applyIcons); }).observe(document.body, { childList: true, subtree: true });
})();
