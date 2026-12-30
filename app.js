{
  const $ = id => document.getElementById(id), KEY = 'el-plan.2027', DAY = 864e5, W = Scene.W;
  const MON = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' '), WD = 'SUN MON TUE WED THU FRI SAT'.split(' '), AREAS = ['Work', 'Health', 'Learning', 'Family'], TABS = ['today', 'disc', 'year', 'log'];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const free = { moon: 300, disc: 300, map: 300 };
  let D = [], cur = 0, tab = 0, wide = false, cw = 300, sheet = 'days', month = 0, lived = {}, canSave = true;

  // ---- what you've ticked and written, kept in this browser
  const clean = o => { const out = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (/^\d\d-\d\d$/.test(k) && v && typeof v === 'object') { const r = {}; for (const f of 'twa') if (v[f]) r[f] = 1; if (typeof v.n === 'string' && v.n.trim()) r.n = v.n.slice(0, 600); if (Object.keys(r).length) out[k] = r; } return out; };
  const load = () => { try { lived = clean(JSON.parse(localStorage.getItem(KEY))); } catch { lived = {}; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(lived)); canSave = true; } catch { canSave = false; } $('warn').textContent = canSave ? '' : "THIS BROWSER ISN'T SAVING. USE LOG › GUIDE › SAVE A COPY."; };
  try { localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test'); } catch { canSave = false; }
  load();
  const id = i => D[i].date.slice(5), rec = i => lived[id(i)] || {}, count = i => { const r = rec(i); return (r.t|0) + (r.w|0) + (r.a|0); };
  const put = (i, o) => { const r = { ...rec(i), ...o }; for (const k in r) if (!r[k]) delete r[k]; if (Object.keys(r).length) lived[id(i)] = r; else delete lived[id(i)]; save(); };

  // ---- dates
  const when = i => new Date(2027, 0, 1 + i), raw = () => { const n = new Date(); return Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12) - new Date(2027, 0, 1, 12)) / DAY); };
  const today = () => Math.max(0, Math.min(364, raw()));
  const stamp = i => { const d = when(i); return `${WD[d.getDay()]} · ${MON[d.getMonth()]} ${d.getDate()}, 2027`; };

  // ---- today's page
  function show(i, hash = true) {
    cur = Math.max(0, Math.min(364, i)); const x = D[cur], r = rec(cur);
    $('e-when').textContent = `Day ${cur + 1} · ` + (x.page ? `read page ${x.page}` : 'reread a favourite');
    $('e-theme').textContent = x.theme.toUpperCase(); $('e-t').textContent = x.thought.toUpperCase(); $('e-w').textContent = x.word.toUpperCase(); $('e-a').textContent = x.action.toUpperCase(); $('e-area').textContent = 'Do · ' + x.area;
    for (const k of 'twa') $('c-' + k).setAttribute('aria-pressed', !!r[k]);
    $('note').value = r.n || ''; $('entry').scrollTop = 0; snug();
    $('date').textContent = stamp(cur).slice(6); $('prev').disabled = !cur; $('next').disabled = cur === 364;
    $('cr').textContent = `DAY ${String(cur + 1).padStart(3, '0')} OF 365`; month = when(cur).getMonth();
    if (hash) history.replaceState(null, '', '#' + id(cur)); stats(); if (tab === 3 && sheet === 'days') print();
  }
  const grow = () => { const n = $('note'); n.style.height = ''; if (n.value) n.style.height = Math.min(n.scrollHeight + 2, 140) + 'px'; };
  // long days shrink a little so the whole page fits its panel
  function snug() {
    const e = $('entry'); for (let k = 1; k > .74; k -= .04) { e.style.setProperty('--u', cw * k / 100 + 'px'); grow(); if (e.scrollHeight <= e.clientHeight + 1) break; }
    const H = $('vp').clientHeight; free.moon = (wide ? H : H - e.offsetHeight) * W / cw;
  }
  for (const k of 'twa') $('c-' + k).onclick = () => { put(cur, { [k]: rec(cur)[k] ? 0 : 1 }); $('c-' + k).setAttribute('aria-pressed', !!rec(cur)[k]); stats(); };
  $('note').oninput = () => { put(cur, { n: $('note').value }); snug(); };
  $('prev').onclick = () => show(cur - 1); $('next').onclick = () => show(cur + 1); $('date').onclick = () => { show(today()); go(0); };

  // ---- numbers
  let tracks = [[], [], [], []], dots = [];
  function stats() {
    tracks = [[], [], [], []]; dots = D.map((x, i) => { const k = AREAS.indexOf(x.area), n = count(i); tracks[k].push(i === cur ? -1 : n); return { orbit: 1 - k * .2, lived: n > 0 }; });
    $('bands').replaceChildren(...AREAS.map((a, k) => { const all = D.map((x, i) => [x, i]).filter(([x]) => x.area === a), n = all.filter(([, i]) => count(i)).length, e = document.createElement('div'); e.className = 'band'; const s = document.createElement('span'), b = document.createElement('i'), c = document.createElement('span'); s.textContent = a.toUpperCase(); b.style.setProperty('--w', n / all.length * 100 + '%'); c.textContent = `${n}/${all.length}`; e.append(s, b, c); return e; }));
    $('m-when').textContent = stamp(cur) + ' · ' + D[cur].area; $('m-open').textContent = D[cur].theme.toUpperCase(); $('m-day').textContent = `${cur + 1} / 365`; $('m-lived').textContent = D.filter((_, i) => count(i)).length; $('m-left').textContent = 364 - cur;
    document.querySelectorAll('.ml').forEach((e, i) => e.classList.toggle('on', i === when(cur).getMonth()));
  }
  const pad = n => String(n).padStart(2, '0');
  function clock() { const n = new Date(), to = raw() < 0 ? new Date(2027, 0, 1) : new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); let s = Math.max(0, Math.floor((to - n) / 1000)); const d = Math.floor(s / 86400); s %= 86400; $('m-cl').textContent = raw() < 0 ? 'Until day one' : 'Until midnight'; $('m-clock').textContent = (d ? d + 'D ' : '') + [s / 3600, s / 60 % 60, s % 60].map(v => pad(v | 0)).join(':'); }
  $('m-open').onclick = () => go(0);

  // ---- the printout
  const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  function print() {
    const S = $('sheet'); if (sheet === 'guide') return S.replaceChildren($('guide').content.cloneNode(true));
    if (!$('q')) { const q = el('input'); q.id = 'q'; q.type = 'search'; q.placeholder = 'SEARCH THE YEAR'; q.setAttribute('aria-label', 'Search the year'); q.oninput = rows; const m = el('div'); m.id = 'months'; MON.forEach((n, i) => { const b = el('button', '', n); b.onclick = () => { month = i; q.value = ''; rows(); }; m.append(b); }); const l = el('div'); l.id = 'rows'; S.replaceChildren(q, m, l); }
    rows();
  }
  function rows() {
    const q = $('q').value.trim().toLowerCase(), hit = D.map((_, i) => i).filter(i => { const x = D[i]; return q ? [x.theme, x.thought, x.word, x.action, x.area, rec(i).n || ''].join(' ').toLowerCase().includes(q) : when(i).getMonth() === month; });
    [...$('months').children].forEach((b, i) => b.classList.toggle('on', !q && i === month));
    $('rows').replaceChildren(...hit.map(i => { const b = el('button', 'lent' + (i === cur ? ' live' : '')), s = el('small'), n = count(i); s.append(el('span', '', stamp(i).slice(0, -6)), el('span', '', (n ? n + '/3 · ' : '') + D[i].area.toUpperCase())); b.append(s, el('b', '', D[i].theme.toUpperCase())); if (rec(i).n) b.append(el('em', '', rec(i).n)); b.onclick = () => { show(i); go(0); }; return b; }), el('p', '', hit.length ? '· · ·' : 'NOTHING MATCHES. TRY ANOTHER WORD.'));
  }
  const pick = k => { sheet = k; $('i-days').classList.toggle('on', k === 'days'); $('i-guide').classList.toggle('on', k === 'guide'); $('sheet').scrollTop = 0; print(); if (!still) $('sheet').animate([{ transform: `translateY(${k === 'guide' ? 60 : -60}%)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.1,.4,1)' }); };
  $('i-days').onclick = () => sheet !== 'days' && pick('days'); $('i-guide').onclick = () => sheet !== 'guide' && pick('guide');
  $('sheet').onscroll = () => document.querySelectorAll('.feed').forEach(f => f.style.setProperty('--fy', -$('sheet').scrollTop + 'px'));
  $('sheet').addEventListener('click', e => { if (e.target.id !== 'copy') return; const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ plan: 'el-plan', year: 2027, days: lived }, null, 1)], { type: 'application/json' })); a.download = 'el-plan-2027.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); $('said').textContent = 'COPY SAVED TO YOUR DOWNLOADS.'; });
  $('sheet').addEventListener('change', async e => { if (e.target.id !== 'back') return; const f = e.target.files[0]; if (!f) return; let msg = "THAT FILE ISN'T A COPY OF EL PLAN."; try { const j = JSON.parse(await f.text()); if (j.plan === 'el-plan') { const add = clean(j.days); for (const k in add) lived[k] = { ...lived[k], ...add[k] }; save(); show(cur); msg = (n => `${n} DAY${n === 1 ? '' : 'S'} ADDED.`)(Object.keys(add).length); } } catch { /* keep the message */ } $('said').textContent = msg; e.target.value = ''; });

  // ---- tabs, with a marker that dissolves into dots
  const fx = $('segfx'), fc = fx.getContext('2d'); let glow = [], from = 0, pos = 0, t0 = -1e9;
  const HINT = ['DRAG TO ORBIT · DOUBLE-TAP TO RESET', 'DRAG TO TILT', 'DRAG TO PICK A DAY', 'TAP A DAY TO OPEN IT'];
  function go(i) { if (i === tab) return; tab = i; from = pos; t0 = performance.now(); $('track').style.transform = `translateX(${-25 * i}%)`; TABS.forEach((n, k) => { $('t-' + n).classList.toggle('on', k === i); $('t-' + n).setAttribute('aria-selected', k === i); $('p-' + n).classList.toggle('away', k !== i); }); $('hint').textContent = HINT[i]; if (i === 3) print(); }
  TABS.forEach((n, i) => { $('t-' + n).onclick = () => go(i); $('p-' + n).classList.toggle('away', i > 0); }); $('hint').textContent = HINT[0];
  addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !D.length || e.metaKey || e.ctrlKey || e.altKey) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; if (e.target.closest('#seg')) { go(Math.max(0, Math.min(3, tab + d))); $('t-' + TABS[tab]).focus(); } else show(cur + d); });
  function marker(now, dt) {
    const w = fx.width, h = fx.height, k = still ? 1 : Math.min(1, (now - t0) / 380); pos = from + (tab - from) * (1 - (1 - k) ** 4); const a = Math.round(pos * w / 4) + 1, b = Math.round((pos + 1) * w / 4) - 1; fc.clearRect(0, 0, w, h); fc.fillStyle = '#e8e6de';
    for (let x = 0; x < w; x++) { glow[x] = x >= a && x < b ? 1 : (glow[x] || 0) * Math.exp(-dt * 6.5); if (glow[x] < .02) continue; if (glow[x] === 1) fc.fillRect(x, 1, 1, h - 2); else for (let y = 1; y < h - 1; y++) if (glow[x] > Scene.M[(y & 7) * 8 + (x & 7)]) fc.fillRect(x, y, 1, 1); }
  }

  // ---- pictures
  const plate = { moon: new Scene.Plate($('moon')), disc: new Scene.Plate($('disc')), map: new Scene.Plate($('map')) }, cam = { yaw: 0, pitch: 0, vy: 0, vp: 0, back: false }, tilt = { x: .5, y: -.35 };
  const drag = (cv, move, tap) => { let p = null, last = 0; cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); p = [e.clientX, e.clientY]; const n = performance.now(), twice = n - last < 320; last = n; tap?.(e, twice); }); cv.addEventListener('pointermove', e => { if (!p) return; move((e.clientX - p[0]) / cw, (e.clientY - p[1]) / cw, e); p = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => p = null); };
  drag($('moon'), (x, y) => { cam.yaw -= x * 3.4; cam.pitch = Math.max(-1.6, Math.min(1.2, cam.pitch + y * 3.4)); cam.vy = -x * 60; cam.vp = y * 40; cam.back = false; }, (_, twice) => { cam.vy = cam.vp = 0; cam.back = twice; });
  drag($('disc'), (x, y) => { tilt.y = Math.max(-1.2, Math.min(1.2, tilt.y + x * 2.6)); tilt.x = Math.max(-1.2, Math.min(1.2, tilt.x + y * 2.6)); });
  const orbit = e => { const b = $('map').getBoundingClientRect(), s = W / b.width, g = Scene.ring(plate.map, free.map), x = (e.clientX - b.left) * s - g.cx, y = (e.clientY - b.top) * s - g.cy; if (Math.hypot(x, y) < 12 || y > g.r + 30) return; const i = Math.min(364, Math.floor(((Math.atan2(y, x) / Math.PI / 2 + 1.25) % 1) * 365)); if (i !== cur) show(i); };
  drag($('map'), (_, __, e) => orbit(e), orbit);
  MON.forEach(m => $('labels').append(el('span', 'ml', m)));

  // ---- fit everything to the screen
  function fit() {
    const de = document.documentElement, b = document.body, vw = de.clientWidth, vh = b.clientHeight, cs = getComputedStyle(b), aw = vw - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const desk = vw / innerHeight >= 1.25 && vw >= 860; if (desk !== wide) { wide = desk; b.classList.toggle('desk', desk); (desk ? $('wide') : $('p-today')).append($('entry')); }
    const cs2 = getComputedStyle(b), ah = vh - parseFloat(cs2.paddingTop) - parseFloat(cs2.paddingBottom), set = v => de.style.setProperty('--cw', (cw = v) + 'px'); let h;
    if (desk) { set(Math.max(240, Math.min((ah - 24) / 1.32, (vw - 80 - 12) / 1.99))); h = cw * 1.27 + 12; $('comp').style.height = h + $('credit').offsetHeight + 'px'; }
    else { $('comp').style.height = ''; const rest = () => ['title', 'sub', 'seg', 'foot', 'credit'].reduce((s, n) => s + $(n).offsetHeight, 0) + cw * .026; set(aw - 12); h = ah - rest(); if (h < cw * 1.3) { for (let k = 0; k < 8 && h < cw * 1.3; k++) { set(Math.max(230, cw * .92)); h = ah - rest(); } } h = Math.max(260, h); }
    $('flip').style.cssText = `width:${cw + 12}px;height:${h}px`; const H = h - 12, s = W / cw;
    for (const k in plate) plate[k].size(H * s);
    for (const [k, p] of [['disc', 'p-disc'], ['map', 'p-year']]) free[k] = (H - $(p).querySelector('.panel').offsetHeight) * s;
    const g = Scene.ring(plate.map, free.map); [...$('labels').children].forEach((e, i) => { const a = (i + .5) / 12 * 2 * Math.PI - Math.PI / 2; e.style.left = (g.cx + Math.cos(a) * (g.r + 14)) / s + 'px'; e.style.top = (g.cy + Math.sin(a) * (g.r + 12)) / s + 'px'; });
    fx.width = Math.max(8, Math.round($('seg').clientWidth * s)); fx.height = Math.max(6, Math.round($('seg').clientHeight * s)); glow = []; if (D.length) snug();
  }
  let typing = 0; addEventListener('resize', () => { if (document.activeElement === $('note') || document.activeElement?.id === 'q') { typing = 1; return; } fit(); });
  addEventListener('focusout', () => { if (typing) { typing = 0; setTimeout(fit, 300); } });

  // ---- opening titles
  const letters = (n, s) => { $(n).replaceChildren(...[...s].map((c, i) => { const b = el(n === 'sub' ? 'b' : 'span', '', c === ' ' ? '\u2003' : c); b.style.setProperty('--i', i); return b; })); };
  letters('title', 'EL PLAN'); letters('sub', 'DAY BY DAY');
  let born = 0;
  function boot() {
    document.body.classList.remove('boot'); born = performance.now(); if (still) { born = -1e9; return; }
    const G = 'ABCDEFGHJKLMNPRSTUVXYZ0123456789', all = [...$('title').children, ...$('sub').children].map((e, i) => ({ e, c: e.textContent, a: 80 + i * 70 })).filter(o => o.c !== '\u2003'); all.forEach(o => { o.e.style.width = o.e.offsetWidth + 'px'; o.e.style.textAlign = 'center'; o.e.style.opacity = 0; });
    const roll = () => { const t = performance.now() - born; let on = false; for (const o of all) { if (o.done) continue; on = true; if (t < o.a) continue; o.e.style.opacity = 1; if (t > o.a + 380) { o.e.textContent = o.c; o.e.style.cssText = `--i:${o.e.style.getPropertyValue('--i')}`; o.done = true; } else o.e.textContent = G[Math.random() * G.length | 0]; } if (on) requestAnimationFrame(roll); }; roll();
    const flick = [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .15, offset: .4 }, { opacity: 1, offset: .6 }, { opacity: .5, offset: .8 }, { opacity: 1 }];
    [['seg', 700], ['flip', 900], ['wide', 1300], ['foot', 1700], ['credit', 1900]].forEach(([n, delay]) => $(n).animate(flick, { delay, duration: 380, fill: 'backwards' }));
    const left = -raw(), text = ['MOON LINK · LOCKED', '365 DAYS LOADED', left > 0 ? `DAY ONE IN ${left} DAY${left > 1 ? 'S' : ''}` : `DAY ${today() + 1} OF 365`].join('\n'), log = $('bootlog'); let n = 0; setTimeout(() => { const k = setInterval(() => { log.textContent = text.slice(0, n += 2); if (n >= text.length) { clearInterval(k); setTimeout(() => log.style.opacity = 0, 1800); } }, 28); }, 1000);
  }

  let last = 0, seen = today(), tick = 0;
  function frame(now) {
    requestAnimationFrame(frame); if (now - last < 30) return; const dt = Math.min(.1, (now - last) / 1000); last = now; const t = still ? 20 : now / 1000; marker(now, dt);
    if (cam.back) { cam.yaw *= .86; cam.pitch *= .86; if (Math.abs(cam.yaw) + Math.abs(cam.pitch) < .004) cam.back = false; } else { cam.yaw += cam.vy * dt; cam.pitch = Math.max(-1.6, Math.min(1.2, cam.pitch + cam.vp * dt)); cam.vy *= Math.exp(-3 * dt); cam.vp *= Math.exp(-3 * dt); }
    const sliding = now - t0 < 850, was = Math.round(from), on = i => tab === i || (sliding && was === i);
    if (on(0)) Scene.moon(plate.moon, t, cam, free.moon, Math.max(0, (now - born - 1300) / 900)); if (on(1)) Scene.disc(plate.disc, t, tilt, free.disc, tracks); if (on(2)) Scene.year(plate.map, t, free.map, dots, cur, raw() < 0 ? -1 : today());
    if (now - tick > 1000) { tick = now; clock(); const n = today(); if (n !== seen) { if (cur === seen && document.activeElement !== $('note')) show(n); seen = n; } }
  }

  // ---- music: slow chords and bells, made as it plays
  let ac = null, out, timer = 0, beat = 0, next = 0;
  const CH = [[41,57,60,64,67],[38,57,60,65,69],[45,55,60,64,71],[43,57,59,62,67]], hz = m => 440 * 2 ** ((m - 69) / 12);
  const tone = (m, at, len, vol, ratio, depth, rise, pan) => { const c = ac.createOscillator(), o = ac.createOscillator(), d = ac.createGain(), g = ac.createGain(), p = ac.createStereoPanner(); c.frequency.value = hz(m); o.frequency.value = hz(m) * ratio; d.gain.setValueAtTime(hz(m) * depth, at); d.gain.exponentialRampToValueAtTime(hz(m) * .05, at + len * .7); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + rise); g.gain.exponentialRampToValueAtTime(.0001, at + len); p.pan.value = pan; o.connect(d); d.connect(c.frequency); c.connect(g); g.connect(p); p.connect(out); c.start(at); o.start(at); c.stop(at + len); o.stop(at + len); };
  const play = () => { while (next < ac.currentTime + .6) { const c = CH[(beat >> 4) % 4]; if (beat % 16 === 0) { c.slice(1).forEach((m, i) => tone(m, next, 7.6, .035, 1, .8, 1.6, i % 2 ? .5 : -.5)); tone(c[0], next, 5, .13, 1, 1.2, .03, 0); } if (beat % 2 === 0 || Math.random() < .3) tone(c[1 + (beat * 3 % 7) % 4] + (beat % 8 > 4 ? 24 : 12), next, 1.9, .045, 3.5, 1.6, .005, beat % 4 ? .45 : -.45); beat++; next += .4; } };
  $('snd').onclick = () => { const on = !$('snd').classList.contains('on-air'); if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); const e = ac.createDelay(2), f = ac.createGain(); e.delayTime.value = .6; f.gain.value = .4; out.connect(ac.destination); out.connect(e); e.connect(f); f.connect(e); f.connect(ac.destination); } $('snd').classList.toggle('on-air', on); $('snd').setAttribute('aria-pressed', on); $('snd').lastElementChild.textContent = on ? 'PAUSE MUSIC' : 'PLAY MUSIC'; clearInterval(timer); if (on) { ac.resume(); next = ac.currentTime + .1; play(); timer = setInterval(play, 200); } else ac.suspend(); };

  const fromHash = () => /^#\d\d-\d\d$/.test(location.hash) ? D.findIndex(x => x.date.slice(5) === location.hash.slice(1)) : -1;
  addEventListener('hashchange', () => { const i = fromHash(); if (i >= 0 && i !== cur) show(i, false); });
  addEventListener('storage', e => { if (e.key === KEY) { load(); if (document.activeElement !== $('note')) show(cur, false); } });
  fetch('days.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { D = j; const h = fromHash(); show(h >= 0 ? h : today(), h >= 0); if (!canSave) save(); fit(); boot(); requestAnimationFrame(frame); document.fonts?.ready.then(fit); }).catch(e => { console.error(e); document.body.classList.remove('boot'); fit(); $('e-theme').textContent = "THE YEAR DIDN'T LOAD. REFRESH THE PAGE."; });
}
