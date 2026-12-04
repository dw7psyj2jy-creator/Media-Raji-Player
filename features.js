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
  .spotify-transport{direction:ltr}
  .transport-btn span{display:none}
  body.rj-labels .transport-btn span{display:block}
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
  const applyLabels = () => document.body.classList.toggle('rj-labels', S.labels);
  applyLabels();

  // settings toggle
  const anchor = $('#autoBackupToggle'); const row = anchor && anchor.closest('.toggle-row');
  if (row) {
    const d = document.createElement('div'); d.className = 'toggle-row';
    d.innerHTML = '<div><div style="font-size:.86rem;font-weight:700">إظهار تسميات الأزرار</div><div class="setting-desc" style="margin:0">يظهر اسم الزر تحت أيقونته (عشوائي، التالي...)</div></div><label class="switch"><input type="checkbox" id="rjLabels"><span class="slider"></span></label>';
    row.parentNode.insertBefore(d, row);
    const cb = $('#rjLabels', d); cb.checked = S.labels;
    cb.onchange = () => { S.labels = cb.checked; save(); applyLabels(); };
  }

  // header buttons
  const top = $('.actions-top');
  const mk = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; top.insertBefore(b, top.firstChild); return b; };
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
  mk('مسرح', open);

  // ---- song tools
  const tools = ov();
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
    $('#rjNote', tools).oninput = e => { s.n = e.target.value; save(); };
  };
  const setRate = r => { playbackRate = r; audioPlayer.playbackRate = r; videoPlayer.playbackRate = r; };
  mk('أدوات', () => { render(); tools.classList.add('on'); });

  // ---- resume long tracks
  let lastSave = 0;
  [audioPlayer, videoPlayer].forEach(e => {
    e.addEventListener('timeupdate', () => { const n = Date.now(); if (e !== activeMedia || n - lastSave < 3000 || !(e.duration >= 480)) return; lastSave = n; const k = fp(cur()); if (k) { S.pos[k] = e.currentTime; save(); } });
    e.addEventListener('ended', () => { const k = fp(cur()); if (k) { delete S.pos[k]; save(); } });
    e.addEventListener('loadedmetadata', () => { if (e !== activeMedia || isCrossfading || !(e.duration >= 480)) return; const p = S.pos[fp(cur())]; if (p > 5 && p < e.duration - 10 && e.currentTime < 0.5) e.currentTime = p; });
  });
})();
