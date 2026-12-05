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
})();
