// Every picture is drawn dot by dot on a small canvas and rounded to a few colours with a Bayer grid.
const Scene = (() => {
  const W = 288, TAU = Math.PI * 2;
  const M = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21].map(v => (v + .5) / 64);
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const rnd = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };

  class Plate {
    constructor(cv) { this.cv = cv; this.x = cv.getContext('2d'); this.size(360); }
    size(h) { h = Math.max(80, Math.round(h)); if (h === this.h) return; this.h = h; this.cv.width = W; this.cv.height = h; this.img = this.x.createImageData(W, h); this.px = new Uint32Array(this.img.data.buffer); this.lum = new Float32Array(W * h); this.z = new Float32Array(W * h); }
    dot(x, y, v) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= this.h) return; const i = y * W + x; if (v > this.lum[i]) this.lum[i] = v; }
    blob(x, y, r, v) { for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) if (i*i + j*j <= r*r) this.dot(x + i, y + j, v); }
    ink() { const { lum, px, h } = this; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < W; x++, i++) px[i] = lum[i] > M[(y & 7) * 8 + (x & 7)] ? 0xffdee6e8 : 0xff0b0807; this.x.putImageData(this.img, 0, 0); }
  }

  // ---------------------------------------------------------------- the Moon
  const TW = 2048, TH = 512, R = 1737, ALT = 760, F = 260;   // texture covers latitudes -45 to 45 degrees
  const shade = new Float32Array(TW * TH);
  (() => {
    const hgt = new Float32Array(TW * TH), alb = new Float32Array(TW * TH), r = rnd(27);
    // soft value noise that wraps around the Moon
    const layer = (n, amp, out) => { const m = Math.max(2, Math.round(n * TH / TW)) + 2, g = Array.from({ length: n * m }, r);
      for (let y = 0; y < TH; y++) { const fy = y / TH * (m - 2), iy = fy | 0, ty = smooth(0, 1, fy - iy);
        for (let x = 0; x < TW; x++) { const fx = x / TW * n, ix = fx | 0, tx = smooth(0, 1, fx - ix), jx = (ix + 1) % n;
          const a = g[iy*n+ix], b = g[iy*n+jx], c = g[(iy+1)*n+ix], d = g[(iy+1)*n+jx];
          out[y*TW+x] += amp * (a + (b-a)*tx + (c-a)*ty + (a-b-c+d)*tx*ty - .5); } } };
    layer(14, .5, alb); layer(36, .22, alb); layer(300, .16, alb); layer(60, 4, hgt); layer(240, 1.5, hgt);
    for (let k = 0; k < 1500; k++) {
      const cx = r() * TW, cy = r() * TH, q = 2 + 44 * r() ** 4.2, d = q * .32, n = Math.ceil(q * 1.6), fresh = r() < .2;
      for (let j = -n; j <= n; j++) { const y = Math.round(cy + j); if (y < 0 || y >= TH) continue;
        for (let i = -n; i <= n; i++) { const e = Math.hypot(i, j) / q; if (e > 1.6) continue; const o = y * TW + ((Math.round(cx + i) % TW) + TW) % TW;
          hgt[o] += (e < 1 ? d * (e * e - 1) : 0) + d * .35 * Math.exp(-(((e - 1) / .22) ** 2)); if (fresh && e < 1.3) alb[o] += .16 * (1 - e / 1.3); } } }
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const l = hgt[y*TW+(x+TW-1)%TW], q = hgt[y*TW+(x+1)%TW], u = hgt[Math.max(0,y-1)*TW+x], b = hgt[Math.min(TH-1,y+1)*TW+x];
      shade[y*TW+x] = clamp((.52 + alb[y*TW+x]) * (1 + .85 * clamp((l - q) * .32 + (u - b) * .12, -.8, 1.1)), .03, 1.1); }
  })();

  // ---------------------------------------------------------------- the spacecraft, as a cloud of points
  const craft = [];
  (() => {
    const p = (x, y, z, n, v) => craft.push([x, y, z, n, v]);
    const bar = (a, b, v, s = .05) => { const n = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]) / s); for (let i = 0; i <= n; i++) p(...a.map((q, k) => q + (b[k] - q) * i / n), null, v); };
    const tube = (a, b, r, v) => { const d = unit(b.map((q, k) => q - a[k])), e = unit(cross(d, Math.abs(d[2]) < .9 ? [0,0,1] : [1,0,0])), f = cross(d, e), len = Math.hypot(...b.map((q, k) => q - a[k]));
      for (let s = 0; s <= len; s += .05) for (let t = 0; t < TAU; t += .05 / r) { const n = e.map((q, k) => q * Math.cos(t) + f[k] * Math.sin(t)); p(...a.map((q, k) => q + d[k] * s + n[k] * r), n, v); } };
    const mast = (a, b, r, v) => { const d = unit(b.map((q, k) => q - a[k])), e = unit(cross(d, [0,0,1])), f = cross(d, e), len = Math.hypot(...b.map((q, k) => q - a[k])), at = (s, k) => a.map((q, i) => q + d[i]*s + r*(e[i]*Math.cos(k*TAU/3) + f[i]*Math.sin(k*TAU/3)));
      for (let k = 0; k < 3; k++) { bar(at(0,k), at(len,k), v); for (let s = 0; s < len - .3; s += .5) bar(at(s,k), at(s + .5, k + 1), v * .7, .07); } };
    // dish
    for (let r = .05; r <= 1.85; r += .04) for (let t = 0; t < TAU; t += .04 / r) { const c = Math.cos(t), s = Math.sin(t); p(r*c, r*s, r*r/5, unit([-r*c/2.5, -r*s/2.5, 1]), Math.abs(Math.sin(t * 6)) < .06 && r > .3 ? 1.25 : 1); }
    for (let t = 0; t < TAU; t += .02) p(1.86*Math.cos(t), 1.86*Math.sin(t), .7, null, 1);
    for (let k = 0; k < 3; k++) { const t = k * TAU / 3 + .5; bar([1.1*Math.cos(t), 1.1*Math.sin(t), .24], [.15*Math.cos(t), .15*Math.sin(t), 1.15], .9); }
    for (let r = .03; r < .24; r += .04) for (let t = 0; t < TAU; t += .04 / r) p(r*Math.cos(t), r*Math.sin(t), 1.15, null, .95);
    // ten-sided body
    for (let k = 0; k < 10; k++) { const a = k*TAU/10, b = (k+1)*TAU/10, n = [Math.cos((a+b)/2), Math.sin((a+b)/2), 0]; for (let i = 0; i <= 12; i++) for (let z = -.55; z <= 0; z += .05) { const f = i/12; p(.95*(Math.cos(a)*(1-f)+Math.cos(b)*f), .95*(Math.sin(a)*(1-f)+Math.sin(b)*f), z, i ? n : null, i ? (k % 2 ? .8 : 1) : .95); } }
    mast([.9,0,-.25], [3.1,0,-.25], .11, .9); tube([3.3,-.3,-.25], [3.3,.35,-.25], .27, .95); tube([3.35,.15,-.4], [3.6,.15,-1.2], .13, .85); tube([3.3,-.2,-.4], [3.45,-.2,-.9], .1, .8);
    mast([-.9,0,-.25], [-1.9,0,-.25], .1, .9); for (let k = 0; k < 3; k++) { tube([-2-k*.55,0,-.25], [-2.45-k*.55,0,-.25], .2, .85); for (let j = 0; j < 6; j++) { const c = .38*Math.cos(j*TAU/6), s = .38*Math.sin(j*TAU/6); bar([-2-k*.55,c,s-.25], [-2.45-k*.55,c,s-.25], .7); } }
    mast([-.7,.55,-.2], [-9.5,7.2,.3], .14, .95);
    bar([0,0,-.5], [-4.8,-6.2,-5], .55, .07); bar([0,0,-.5], [3.4,-6.8,-5], .55, .07);
  })();
  const AZ = unit([.4,.34,.85]), AX = unit(cross([-.55,.83,.1], AZ)), AY = cross(AZ, AX), LIGHT = unit([-.72,.5,.48]);
  const cloud = craft.map(([x, y, z, n, v]) => { const t = (a, b, c) => [0,1,2].map(k => AX[k]*a + AY[k]*b + AZ[k]*c); return [...t(x, y, z).map(q => q * 11.5), n ? t(...n) : null, v]; });
  const sr = rnd(365), stars = Array.from({ length: 1500 }, (_, i) => { const z = sr()*2 - 1, a = sr()*TAU, s = Math.sqrt(1 - z*z); return [s*Math.cos(a), s*Math.sin(a), z, .3 + .7*sr(), sr()*6, i < 22]; });

  function moon(P, t, cam, visible, boot) {
    const { lum, z, h } = P, cy = visible * .47, cx = W * .52, RR = R + ALT, horizon = Math.acos(R / RR);
    const pitch = clamp(horizon - Math.atan(visible * .2 / F) + cam.pitch, -1.2, 1.4), yaw = cam.yaw + .16 * Math.sin(t * .08);
    const fw = [-Math.cos(pitch)*Math.sin(yaw), -Math.sin(pitch), -Math.cos(pitch)*Math.cos(yaw)], rt = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross(rt, fw);
    const roll = t * .022; lum.fill(0); z.fill(1e9);
    const place = d => { const c = dot(d, fw); return c > .05 ? [cx + F*dot(d, rt)/c, cy - F*dot(d, up)/c] : null; };
    for (const s of stars) { const q = place(s); if (!q) continue; const v = s[3] * (.75 + .25*Math.sin(t*1.7 + s[4])); P.dot(q[0], q[1], v); if (s[5]) for (let k = 1; k < 5; k++) { const w = (1 - k/5) ** 2; P.dot(q[0]+k,q[1],w); P.dot(q[0]-k,q[1],w); P.dot(q[0],q[1]+k,w); P.dot(q[0],q[1]-k,w); } }
    // Earth
    const e = place(unit([-.42, .1, -1]));
    if (e) { const r = 25; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = (i*i + j*j) / (r*r), x = e[0]+i|0, y = e[1]+j|0; if (q > 1 || x < 0 || y < 0 || x >= W || y >= h) continue;
      const nz = Math.sqrt(1 - q), n = [i/r, -j/r, nz], lit = clamp(n[0]*-.75 + n[1]*.5 + nz*.3), a = Math.atan2(n[0], nz) + t*.05, land = Math.sin(a*2.3+1) + Math.sin(a*4.1+n[1]*3.7) + Math.cos(n[1]*6+a) > .7, sky = Math.sin(a*5+n[1]*13) + Math.sin(a*9-n[1]*8) > 1.1;
      lum[y*W+x] = lit * (sky || Math.abs(n[1]) > .88 ? 1.05 : land ? .75 : .3) + (q > .88 ? lit*.5 : 0); } }
    // ground
    for (let y = 0, i = 0; y < h; y++) { const b = (cy - y - .5) / F; for (let x = 0; x < W; x++, i++) {
      const a = (x + .5 - cx) / F; let dx = rt[0]*a + up[0]*b + fw[0], dy = up[1]*b + fw[1], dz = rt[2]*a + up[2]*b + fw[2]; if (dy >= 0) continue;
      const l = 1 / Math.sqrt(dx*dx + dy*dy + dz*dz); dx *= l; dy *= l; dz *= l; const g = RR*dy, q = g*g - RR*RR + R*R; if (q < 0) continue;
      const s = -g - Math.sqrt(q), nx = dx*s/R, ny = (RR + dy*s)/R, nz = dz*s/R; let u = (Math.atan2(nx, ny) / TAU + roll/TAU) * TW; u -= Math.floor(u / TW) * TW;
      const v = clamp((.5 - Math.asin(clamp(nz, -1, 1)) / (Math.PI/2)) * TH, 0, TH - 1.01), u0 = u|0, v0 = v|0, fu = u-u0, fv = v-v0, u1 = (u0+1)%TW, A = shade[v0*TW+u0], B = shade[v0*TW+u1], C = shade[v0*TW+TW+u0], D = shade[v0*TW+TW+u1];
      lum[i] = (A + (B-A)*fu + (C-A)*fv + (A-B-C+D)*fu*fv) * (.35 + .75*smooth(-.15, .75, .62 - nx*.75 + nz*.1)) + (q < 9000 ? .35 : 0); } }
    // spacecraft
    for (const [x, y, zz, n, v] of cloud) { const X = x*rt[0] + zz*rt[2], Y = x*up[0] + y*up[1] + zz*up[2], Z = 255 + x*fw[0] + y*fw[1] + zz*fw[2]; if (Z < 20) continue; const sx = cx + F*X/Z | 0, sy = cy - F*Y/Z | 0; if (sx < 0 || sy < 0 || sx >= W || sy >= h) continue; const i = sy*W + sx; if (Z >= z[i]) continue; z[i] = Z;
      if (!n) { lum[i] = v; continue; } const face = n[0]*fw[0] + n[1]*fw[1] + n[2]*fw[2] > 0 ? -1 : 1; lum[i] = v * (.14 + .86*clamp(face * dot(n, LIGHT))); }
    if (boot < 1) { const edge = boot * (h + 20) | 0; for (let y = Math.max(0, edge); y < h; y++) lum.fill(y < edge + 3 ? .9 : 0, y*W, y*W + W); }
    P.ink();
  }

  // ---------------------------------------------------------------- the gold disc
  const GOLD = ['#0a0603','#1d1105','#38210a','#5a3710','#825316','#aa751f','#cd9a34','#e6bd58','#f6dc8c','#fdf3c8'].map(c => 0xff000000 | parseInt(c.slice(5,7),16) << 16 | parseInt(c.slice(3,5),16) << 8 | parseInt(c.slice(1,3),16)).map(v => v >>> 0);
  const BANDS = [[.79,.95],[.63,.77],[.51,.61],[.37,.49]];
  function disc(P, t, tilt, visible, tracks) {
    const { px, h } = P, cx = W/2, cy = visible*.53, r = Math.min(W*.44, visible*.42), ca = Math.cos(tilt.x), sa = Math.sin(tilt.x), cb = Math.cos(tilt.y), sb = Math.sin(tilt.y);
    px.fill(0xff050202);
    for (let k = 0; k < 170; k++) { const s = stars[k*7], x = (s[0]*.5+.5)*W|0, y = (s[1]*.5+.5)*h|0; px[y*W+x] = s[3]*(.7+.3*Math.sin(t*2+s[4])) > .6 ? 0xffb8b0a8 : 0xff4a4440; }
    // u and v axes of the tilted disc, seen from straight ahead
    const ux = cb, uy = -sa*sb, vx = 0, vy = ca, det = ux*vy - uy*vx, spin = t*.12;
    for (const [off, body] of [[4,0],[0,1]]) for (let y = Math.max(0, cy-r-1|0); y < Math.min(h, cy+r+6); y++) for (let x = cx-r-1|0; x <= cx+r+1; x++) {
      const X = (x+.5-cx)/r, Y = (cy+off*(.3+Math.abs(sa))-y-.5)/r, u = (X*vy - Y*vx)/det, v = (ux*Y - uy*X)/det, q = Math.sqrt(u*u + v*v); if (q > 1 || q < .025) continue;
      if (!body) { px[y*W+x] = GOLD[3]; continue; }
      const a = Math.atan2(v, u), th = ((a + spin) / TAU % 1 + 1) % 1; let g;
      const glint = Math.pow(Math.abs(Math.cos(a - .9 - tilt.y*1.6)), 14) + .55*Math.pow(Math.abs(Math.cos(a + .75 + tilt.x)), 26);
      if (q < .33) g = .6 + .16*Math.sin(q*70) + .25*glint - (q > .3 || (q < .09 && q > .075) ? .3 : 0);
      else { g = .32; for (let k = 0; k < 4; k++) { const [lo, hi] = BANDS[k]; if (q < lo || q > hi) continue; const d = tracks[k], f = th*d.length, n = d[f|0], edge = (f%1)*TAU*q*r/d.length; g = n < 0 ? 1.05 : [.2,.5,.66,.84][n] + (n ? .05*Math.sin(q*r*2.4) : .035*Math.sin(q*r*2.4)); if (edge < 1 && n >= 0) g -= .13; break; } g += glint*.34; if (q > .975) g += .3; }
      px[y*W+x] = GOLD[clamp(g*9 + M[(y&7)*8+(x&7)] - .5, 0, 9) + .5 | 0];
    }
    P.x.putImageData(P.img, 0, 0);
  }

  // ---------------------------------------------------------------- the year as an orbit
  const ring = (P, visible) => ({ cx: W/2, cy: visible*.53, r: Math.min(W/2 - 24, visible*.47 - 20) });
  function year(P, t, visible, days, sel, today) {
    P.lum.fill(0); const { cx, cy, r } = ring(P, visible), at = (i, k) => { const a = i/days.length*TAU - Math.PI/2; return [cx + Math.cos(a)*r*k, cy + Math.sin(a)*r*k]; };
    for (let i = 0; i < 240; i++) { const s = stars[i*5]; P.dot((s[0]*.5+.5)*W, (s[1]*.5+.5)*P.h, .15 + .45*s[3]*(.7+.3*Math.sin(t*1.4+s[4]))); }
    P.blob(cx, cy, 5, 1); for (let k = 7; k < 13; k++) { const v = 1-(k-6)/8; P.dot(cx+k,cy,v); P.dot(cx-k,cy,v); P.dot(cx,cy+k,v); P.dot(cx,cy-k,v); }
    for (const k of [.4,.6,.8,1]) for (let i = 0; i < 240; i++) { const a = i/240*TAU; P.dot(cx+Math.cos(a)*r*k, cy+Math.sin(a)*r*k, .28); }
    days.forEach((d, i) => { const q = at(i, d.orbit); P.blob(q[0], q[1], d.lived ? 1.5 : 0, i < today && !d.lived ? .5 : 1); });
    const s = at(sel, 1), L = r*1.04; for (let k = 14; k < L; k += 3) { const f = k/r, hot = Math.abs(f - (t*.35 % 1.1)) < .06; P.dot(cx+(s[0]-cx)*f, cy+(s[1]-cy)*f, hot ? 1 : .42); }
    if (today >= 0) { const q = at(today, 1.07); P.blob(q[0], q[1], 2, 1); }
    const q = at(sel, days[sel].orbit), b = .55 + .45*Math.sin(t*4); P.blob(q[0], q[1], 2.4, 1); for (let k = 5; k < 10; k++) { P.dot(q[0]+k,q[1],b); P.dot(q[0]-k,q[1],b); P.dot(q[0],q[1]+k,b); P.dot(q[0],q[1]-k,b); }
    P.ink();
  }
  return { W, M, Plate, moon, disc, year, ring };
})();
