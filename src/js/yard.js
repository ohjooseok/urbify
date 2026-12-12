/* Urbify — 외부공간(현황 추정)
 * 지도에서 삽입한 현황 건물 주변의 빈 땅을 주차장·옥외공간(광장·마당)·조경으로 채운다. 자료에 없는 것을 어림해 그리는 '추정'이다.
 *  1) 가구에서 용도를 정한 획지(와 철도·물 지적)를 뺀 땅을 건물마다 나눈다(가상 필지). 이웃 건물 사이의 가장 가까운 두 점의
 *     한가운데를 지나는 선으로 가르므로 경계가 두 벽의 중간에 온다. 가까운 아파트·학교 건물은 한 필지(단지)로 묶는다
 *  2) 필지마다 도로에 면한 가장 긴 변을 앞으로 삼아 0.5m 격자에서 건물·앞마당 깊이·뒷경계까지 거리를 잰다
 *  3) 가구의 목표 비율(빈 땅 대비 주차·조경 %, 나머지는 옥외공간)을 건물 유형에 따라 필지에 나누어
 *     주차는 도로변 직각주차 줄 → 옆마당 세로 주차 → 너른 터의 주차장(통로 6m·주차면 2.5×5m),
 *     조경은 옆·뒤 경계의 화단 띠 → 뒷마당 정원(단독주택은 앞마당까지) 순으로 채운다. 상가·업무·공공 건물의 앞마당은 광장
 *  4) 그리는 순서대로 바닥 다각형 · 주차면 · 가상 필지 경계선 · 수목 · 주차 차량을 만들고, 넓이는 같은 순서로 격자에서 센다
 * 결과는 가구마다 기억해 두어 바뀐 가구만 다시 계산한다. 무작위는 가구 식별자(와 '다른 배치' 번호)로 씨앗을 정해 늘 같은 결과 */
(function (G) {
  'use strict';
  const UDS = G.UDS, U = UDS.U;
  const Y = (UDS.Yard = {});
  Y.VER = 4;
  const H = 0.5; // 격자 칸(m)
  const SW = 2.5, SL = 5.0, AIS = 6.0, PL = 6.0; // 주차면 너비·길이, 직각주차 통로, 세로(평행) 주차면 길이
  const NS = Math.round(SW / H), NL = Math.round(SL / H), NA = Math.round(AIS / H), NP = Math.round(PL / H);

  Y.KIND = {
    pk: { name: '주차장', color: '#C5C1BB', c3: '#B4B0AA' },
    pz: { name: '광장', color: '#E7DCC8', c3: '#DDD2BE' },
    pv: { name: '마당·통로', color: '#DFDAD2', c3: '#D1CBC1' },
    gr: { name: '조경', color: '#B7D4BC', c3: '#A3CBAB' },
  };
  Y.ORDER = ['pk', 'pz', 'pv', 'gr'];
  // 빈 땅 대비 [주차, 옥외공간, 조경](%): 가구의 주된 건물 유형별 기본값(가구마다 ±JIT%p 무작위). 구도심 상가·다세대 45·40·15(2026-12-10)
  Y.PROFILE = { shop: [45, 40, 15], multi: [45, 40, 15], house: [15, 40, 45], apt: [25, 20, 55], office: [35, 40, 25], pub: [15, 50, 35], shed: [55, 35, 10], none: [30, 40, 30] };
  Y.JIT = 10;
  const GROUP = { apt: 18, pub: 22 }; // 이 거리(m) 안의 같은 유형 건물은 한 필지(단지·학교)
  const OCC = { shop: 0.8, multi: 0.75, house: 0.6, apt: 0.7, office: 0.75, pub: 0.5, shed: 0.6, none: 0.5 }; // 주차면에 차가 있을 몫
  // 건물(묶음)에서 마당이 닿는 폭(m): k×√건축면적을 [최소, 최대]로 자른다. 띄엄띄엄한 외곽에서 가구 전체가 한 건물의 마당이 되지 않게
  const REACH = { house: [0.5, 4, 9], multi: [0.4, 4, 9], shop: [0.4, 4, 10], office: [0.5, 6, 20], apt: [0.45, 10, 30], pub: [0.8, 10, 45], shed: [0.5, 6, 20] };
  // 필지 밖에 남은 땅: GAP_PV㎡ 이하이거나 평균 폭 GAP_W m 이하면 마당·통로, EMPTY_MAX㎡까지는 건물 없는 필지(주차장·쉼터), 더 넓으면 비워 둔다(농지·공터일 수 있음)
  const GAP_PV = 250, GAP_W = 2.5, EMPTY_MAX = 1500;
  const CAR_MAX = 3000, TREE_MAX = 2500; // 대상지 전체의 주차 차량·마당 수목 상한(넘으면 고르게 덜어 낸다)
  const SPECIES = { house: ['chionanthus', 'cherry', 'pine', 'zelkova'], apt: ['zelkova', 'cherry', 'pine', 'chionanthus'], pub: ['zelkova', 'ginkgo', 'cherry'], none: ['zelkova', 'cherry'] };
  const SPEC0 = ['chionanthus', 'zelkova', 'cherry'];

  const PC = () => G.polygonClipping || null;
  const r2 = (v) => Math.round(v * 100) / 100;
  const ccw = (P) => (U.polyArea(P) < 0 ? P.slice().reverse() : P);
  const ring = (P) => { const r = P.map((p) => [p[0], p[1]]); r.push([P[0][0], P[0][1]]); return r; };
  const open = (R) => { const r = R.slice(0, -1); return r.length >= 3 ? r : null; };
  /* 다각형 연산 전에 좌표를 q(m) 격자에 맞추고 겹친 점·일직선 점을 뺀다 */
  let SNAP = 0.01;
  const snap = (P) => { const k = 1 / SNAP, q = U.cleanPoly(P.map((p) => [Math.round(p[0] * k) / k, Math.round(p[1] * k) / k]), SNAP / 2); return q.length >= 3 && Math.abs(U.polyArea(q)) > SNAP ? q : null; };
  const snapMP = (mp) => mp.map((poly) => poly.map((r) => { const o = open(r); const q = o && snap(o); return q ? ring(q) : null; })).filter((poly) => poly[0]).map((poly) => poly.filter(Boolean));
  /* 실패하면 좌표를 더 굵게 맞춰 한 번 더 */
  function tryPC(fn) {
    for (const q of [0.01, 0.05]) { SNAP = q; try { const r = fn(); SNAP = 0.01; return r; } catch (e) { /* 다음 */ } }
    SNAP = 0.01; return null;
  }

  /* ---------- 유형: 입면 추정(facade.js)의 7가지. 없으면 용도·층수·넓이로 ---------- */
  function typeOf(b, fac) {
    const f = fac && fac.get(b.id);
    if (f && f.t) return f.t;
    const X = UDS.Ctx, cat = X && X.useOf ? X.useOf(b.pc).cat : 'none', a = b.a || 0;
    if (cat === 'com') return 'shop';
    if (cat === 'off') return 'office';
    if (cat === 'pub') return 'pub';
    if (cat === 'ind') return 'shed';
    if (cat === 'res') return b.fl >= 6 ? 'apt' : b.fl >= 3 || a > 180 ? 'multi' : 'house';
    return b.fl >= 3 ? 'multi' : a > 400 ? 'shed' : 'house';
  }

  /* ---------- 가구의 목표 비율: 고친 값(S.yd) 또는 건물 유형 넓이로 가중한 기본값 ± 무작위 ---------- */
  Y.autoMix = function (blkId, items, itype) {
    let w = 0, pk = 0, gr = 0;
    items.forEach((it) => { const p = Y.PROFILE[it.t] || Y.PROFILE.none; pk += p[0] * it.a; gr += p[2] * it.a; w += it.a; });
    if (w > 0) { pk /= w; gr /= w; } else { pk = Y.PROFILE.none[0]; gr = Y.PROFILE.none[2]; }
    if (itype === 'newtown') { gr += 5; pk -= 5; }
    const r = U.rng(U.hashStr('mix:' + blkId));
    pk += (r() * 2 - 1) * Y.JIT; gr += (r() * 2 - 1) * Y.JIT;
    pk = U.clamp(Math.round(pk), 0, 95); gr = U.clamp(Math.round(gr), 0, 95);
    if (pk + gr > 100) { const k = 100 / (pk + gr); pk = Math.round(pk * k); gr = 100 - pk; }
    return { pk, gr, pz: 100 - pk - gr };
  };
  Y.mixOf = function (S, auto) {
    const y = S && S.yd;
    if (y && isFinite(y.pk) && isFinite(y.gr)) return { pk: y.pk, gr: y.gr, pz: Math.max(0, 100 - y.pk - y.gr), set: true };
    return { ...auto, set: false };
  };

  /* ---------- 다각형 연산(구멍 없는 단순 다각형 목록으로) ---------- */
  function toPolys(mp) {
    const out = [];
    const pc = PC();
    const push = (poly) => {
      if (!poly || !poly.length) return;
      if (poly.length === 1) { const o = open(poly[0]); if (o && Math.abs(U.polyArea(o)) > 1) out.push(ccw(o)); return; }
      // 구멍이 있으면 첫 구멍의 무게중심을 지나는 세로선으로 갈라 다시(구멍이 없어질 때까지)
      const h = open(poly[1]), c = U.polyCentroid(h), bb = U.polyBounds(open(poly[0]));
      const L = [[bb.minx - 1, bb.miny - 1], [c[0], bb.miny - 1], [c[0], bb.maxy + 1], [bb.minx - 1, bb.maxy + 1]];
      const Rr = [[c[0], bb.miny - 1], [bb.maxx + 1, bb.miny - 1], [bb.maxx + 1, bb.maxy + 1], [c[0], bb.maxy + 1]];
      [L, Rr].forEach((q) => { try { pc.intersection(poly, [ring(q)]).forEach(push); } catch (e) { /* 건너뜀 */ } });
    };
    mp.forEach(push);
    return out;
  }

  /* ---------- 가상 필지 ---------- */
  // 두 고리 묶음 사이의 가장 가까운 두 점
  function closest(A, B) {
    let best = { d: Infinity, p: null, q: null };
    const chk = (pts, segs, swap) => {
      for (const p of pts) for (const s of segs) {
        for (let i = 0, n = s.length; i < n; i++) {
          const a = s[i], b = s[(i + 1) % n], r = U.distPointSeg(p, a, b);
          if (r.d < best.d) { const q = [a[0] + (b[0] - a[0]) * r.t, a[1] + (b[1] - a[1]) * r.t]; best = swap ? { d: r.d, p: q, q: p } : { d: r.d, p, q }; }
        }
      }
    };
    chk([].concat(...A), B, false); chk([].concat(...B), A, true);
    return best;
  }
  function bboxOf(rings) { return U.polyBounds([].concat(...rings)); }
  const bbGap = (a, b) => Math.max(0, a.minx - b.maxx, b.minx - a.maxx, a.miny - b.maxy, b.miny - a.maxy);

  const perim = (P) => { let s = 0; for (let i = 0; i < P.length; i++) s += U.dist(P[i], P[(i + 1) % P.length]); return s; };
  function hull(pts) { // 볼록 껍질(반시계)
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up);
  }
  const reachOf = (s) => { const q = REACH[s.t] || REACH.house; return U.clamp(q[0] * Math.sqrt(Math.max(1, s.a)), q[1], q[2]); };
  /* 건물(묶음)의 둘레 폭: 건물 축(껍질의 가장 긴 변) 방향 네모로 폭만큼 키운 볼록 다각형 */
  function bufOf(s) {
    const r = reachOf(s), H0 = hull([].concat(...s.rings));
    if (H0.length < 3) return null;
    let k0 = 0, L0 = 0;
    for (let k = 0; k < H0.length; k++) { const L = U.dist(H0[k], H0[(k + 1) % H0.length]); if (L > L0) { L0 = L; k0 = k; } }
    const u = U.norm(U.sub(H0[(k0 + 1) % H0.length], H0[k0])), v = U.perpL(u);
    const off = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [(u[0] * a + v[0] * b) * r, (u[1] * a + v[1] * b) * r]);
    const q = hull([].concat(...H0.map((p) => off.map((d) => [p[0] + d[0], p[1] + d[1]]))));
    return q.length >= 3 ? q : null;
  }

  /* R(구멍 없는 다각형) 안의 건물을 묶어 필지로 나눈다. 묶음마다 둘레 폭 안의 땅을 갖고, 두 묶음의 폭이 겹치는 곳만 두 건물 사이
     한가운데 선(가장 가까운 두 점의 중점)으로 가른다. 남의 건물 자리는 빼고 제 건물 자리는 늘 제 필지에 둔다.
     반환 [{ poly, site }]: 구멍 없는 조각마다 하나(제 건물이 든 조각만). 어느 필지에도 들지 않은 땅은 부르는 쪽에서 남은 땅으로 다룬다 */
  function parcelsIn(R, blds, pcx) {
    if (!blds.length) return [];
    // 묶기(같은 유형의 아파트·학교가 가까우면)
    const par = blds.map((b, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
    const bbs = blds.map((b) => bboxOf(b.rings));
    for (let i = 0; i < blds.length; i++) for (let j = i + 1; j < blds.length; j++) {
      const g = GROUP[blds[i].t];
      if (g && blds[i].t === blds[j].t && bbGap(bbs[i], bbs[j]) < g) par[find(i)] = find(j);
    }
    const sites = new Map();
    blds.forEach((b, i) => { const k = find(i); if (!sites.has(k)) sites.set(k, { blds: [], rings: [], holes: [], t: b.t, a: 0 }); const s = sites.get(k); s.blds.push(b); s.rings.push(...b.rings); s.holes.push(...b.holes); s.a += b.a; });
    const S = Array.from(sites.values());
    S.forEach((s) => {
      s.bb = bboxOf(s.rings); s.c = [(s.bb.minx + s.bb.maxx) / 2, (s.bb.miny + s.bb.maxy) / 2];
      s.buf = bufOf(s); s.bbb = s.buf ? U.polyBounds(s.buf) : s.bb;
      s.ip = s.blds.map((b) => U.interiorPoint(b.rings[0])); // 건물마다 안쪽의 한 점(조각에 제 건물이 들었는지 볼 때)
    });
    const out = [];
    S.forEach((s, i) => {
      if (!s.buf) return;
      const lose = [], foot = []; let guard = false;
      S.forEach((o, j) => {
        if (j === i || bbGap(s.bbb, o.bbb) > 0) return;
        if (bbGap(s.bbb, o.bb) <= 0) o.rings.forEach((rg) => foot.push(rg)); // 남의 건물 자리
        if (!o.buf) return;
        const cp = closest(s.rings, o.rings);
        let n, m;
        if (cp.d > 0.05) { n = U.norm(U.sub(cp.q, cp.p)); m = U.mid(cp.p, cp.q); } else { n = U.norm(U.sub(o.c, s.c)); m = cp.p; }
        if (!isFinite(n[0])) return;
        const h = U.clipHalfPlane(o.buf, m, n); // o의 폭 가운데 o 쪽 반
        if (h.length < 3) return;
        lose.push(h);
        if (!guard) { const hb = U.polyBounds(h); guard = s.blds.some((b) => bbGap(hb, b.bb) <= 0); }
      });
      const mp = tryPC(() => {
        const r0 = snap(R), b0 = snap(s.buf); if (!r0 || !b0) return null;
        let c = pcx.intersection([ring(r0)], [ring(b0)]);
        const sub = lose.concat(foot).map(snap).filter(Boolean).map((q) => [ring(q)]);
        if (c.length && sub.length) c = pcx.difference(c, ...sub);
        if (guard) { // 나눔선이 제 건물을 지나면 건물 자리를 되돌려 놓는다(대상 땅 R 안에서)
          const own = s.rings.map(snap).filter(Boolean).map((q) => [ring(q)]);
          if (own.length) c = pcx.intersection(pcx.union(c, ...own), [ring(r0)]);
        }
        return snapMP(c);
      });
      if (!mp) return;
      toPolys(mp).forEach((q) => { if (Math.abs(U.polyArea(q)) > 2 && s.ip.some((p) => U.pointInPoly(p, q))) out.push({ poly: ccw(q), site: s }); });
    });
    return out;
  }

  /* ---------- 필지 한 곳: 격자 ---------- */
  function segD(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L > 0 ? ((x - a[0]) * dx + (y - a[1]) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = a[0] + dx * t - x, ey = a[1] + dy * t - y;
    return Math.sqrt(ex * ex + ey * ey);
  }
  /* 필지의 변 가운데 도로에 면한 것(가구의 도로·가각 변 위에 놓인 것) */
  function roadEdges(P, blkEdges) {
    const out = [];
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length], m = U.mid(a, b), L = U.dist(a, b);
      if (L < 0.3) { out.push(false); continue; }
      const d = U.norm(U.sub(b, a));
      out.push(blkEdges.some((e) => (e.roadId || e.corner) && U.distPointSeg(m, e.a, e.b).d < 0.15 && Math.abs(U.cross(d, U.norm(U.sub(e.b, e.a)))) < 0.05));
    }
    return out;
  }

  function grid(pc, blkEdges, obs) {
    const P = pc.poly, road = roadEdges(P, blkEdges);
    let k0 = -1, best = 0;
    road.forEach((r, k) => { const L = U.dist(P[k], P[(k + 1) % P.length]); if (r && L > best) { best = L; k0 = k; } });
    const blind = k0 < 0;
    if (blind) P.forEach((p, k) => { const L = U.dist(p, P[(k + 1) % P.length]); if (L > best) { best = L; k0 = k; } });
    const F = U.frameFromEdge(P, P[k0], P[(k0 + 1) % P.length]);
    const toF = (p) => { const d = U.sub(p, F.o); return [U.dot(d, F.u), U.dot(d, F.v)]; };
    const Q = P.map(toF);
    const u0 = F.umin, v0 = Math.min(0, F.vmin);
    const nu = Math.max(1, Math.ceil((F.umax - u0) / H)), nv = Math.max(1, Math.ceil((F.vmax - v0) / H));
    const N = nu * nv;
    const inside = new Uint8Array(N), bld = new Uint8Array(N), dE = new Float32Array(N);
    const site = pc.site, rings = site ? site.rings.map((r) => r.map(toF)) : [], holes = site ? site.holes.map((r) => r.map(toF)) : [];
    const rbb = rings.map((r) => U.polyBounds(r));
    const side = []; // 옆·뒤 경계(도로가 아닌 변)와 갈래: 0 뒤, 1 왼쪽, 2 오른쪽, 3 그 밖(앞쪽을 보는 변)
    for (let k = 0; k < Q.length; k++) {
      if (road[k]) continue;
      const a = Q[k], b = Q[(k + 1) % Q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; // 바깥 법선(반시계 다각형의 오른쪽)
      side.push([a, b, ny > 0.5 ? 0 : nx < -0.5 ? 1 : nx > 0.5 ? 2 : 3, k]);
    }
    const dK = [0, 1, 2, 3].map(() => new Float32Array(N).fill(99));
    dE.fill(99);
    // 안쪽 칸: 줄마다 가로지르는 점을 구해 그 사이를 채운다(칸 중심이 짝홀 규칙으로 안에 들면)
    // dst[c] = val (mask가 있으면 mask[c]인 칸만), 줄 j0~j1
    const fillRows = (Rg, dst, val, mask, j0, j1) => {
      for (let j = j0; j <= j1; j++) {
        const y = v0 + (j + 0.5) * H, xs = [];
        for (let k = 0, n = Rg.length; k < n; k++) { const a = Rg[k], b = Rg[(k + 1) % n]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])); }
        xs.sort((p, q) => p - q);
        for (let m = 0; m + 1 < xs.length; m += 2) {
          const iA = Math.max(0, Math.ceil((xs[m] - u0) / H - 0.5)), iB = Math.min(nu - 1, Math.ceil((xs[m + 1] - u0) / H - 0.5) - 1);
          for (let i = iA, c = j * nu + iA; i <= iB; i++, c++) if (!mask || mask[c]) dst[c] = val;
        }
      }
    };
    const rowsOf = (bb) => [Math.max(0, Math.floor((bb.miny - v0) / H - 0.5)), Math.min(nv - 1, Math.ceil((bb.maxy - v0) / H - 0.5))];
    fillRows(Q, inside, 1, null, 0, nv - 1);
    rings.forEach((r, k) => { const [j0, j1] = rowsOf(rbb[k]); fillRows(r, bld, 1, inside, j0, j1); });
    holes.forEach((h) => { const [j0, j1] = rowsOf(U.polyBounds(h)); fillRows(h, bld, 0, inside, j0, j1); });
    // 이 필지 것이 아닌 건물(가구 밖에 중심이 있거나, 철도·계획 획지 같은 뺀 땅에 중심이 있어 어느 필지에도 들지 않은 건물)의 자리는 땅에서 뺀다
    (obs || []).forEach((r) => { if (site && site.rings.includes(r)) return; const q = r.map(toF), bb = U.polyBounds(q); if (bb.maxx < u0 || bb.maxy < v0 || bb.minx > u0 + nu * H || bb.miny > v0 + nv * H) return; const [j0, j1] = rowsOf(bb); fillRows(q, inside, 0, null, j0, j1); });
    // 옆·뒤 경계까지 거리: 띠 폭(최대 3m)을 가늠하는 데만 쓰므로 DMAX 안쪽만 잰다(그 밖은 99)
    const DMAX = 3.6;
    for (const s of side) {
      const a = s[0], b = s[1], dk = dK[s[2]];
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - DMAX - u0) / H)), i1 = Math.min(nu - 1, Math.floor((Math.max(a[0], b[0]) + DMAX - u0) / H));
      const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - DMAX - v0) / H)), j1 = Math.min(nv - 1, Math.floor((Math.max(a[1], b[1]) + DMAX - v0) / H));
      for (let j = j0; j <= j1; j++) {
        const y = v0 + (j + 0.5) * H;
        for (let i = i0, c = j * nu + i0; i <= i1; i++, c++) {
          if (!inside[c]) continue;
          const e = segD(u0 + (i + 0.5) * H, y, a, b);
          if (e < dE[c]) dE[c] = e;
          if (e < dk[c]) dk[c] = e;
        }
      }
    }
    // 앞마당 깊이: 열마다 가장 앞의 건물 칸
    const vb = new Int16Array(nu).fill(32767);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (bld[j * nu + i]) { vb[i] = j; break; }
    // 건물까지 거리(칸, 8방향 근사)
    const dB = new Float32Array(N).fill(1e4);
    for (let c = 0; c < N; c++) if (bld[c]) dB[c] = 0;
    const relax = (c, c2, w) => { if (dB[c2] + w < dB[c]) dB[c] = dB[c2] + w; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = j * nu + i; if (i) relax(c, c - 1, 1); if (j) { relax(c, c - nu, 1); if (i) relax(c, c - nu - 1, 1.414); if (i < nu - 1) relax(c, c - nu + 1, 1.414); } }
    for (let j = nv - 1; j >= 0; j--) for (let i = nu - 1; i >= 0; i--) { const c = j * nu + i; if (i < nu - 1) relax(c, c + 1, 1); if (j < nv - 1) { relax(c, c + nu, 1); if (i < nu - 1) relax(c, c + nu + 1, 1.414); if (i) relax(c, c + nu - 1, 1.414); } }
    let free = 0, sMin = 32767;
    for (let c = 0; c < N; c++) if (inside[c] && !bld[c]) free++;
    for (let i = 0; i < nu; i++) if (vb[i] < sMin) sMin = vb[i];
    return { P, Q, F, road, blind, k0, u0, v0, nu, nv, N, inside, bld, dE, dK, side, dS: dE, sel: null, dB, vb, sMin, free, used: new Uint8Array(N), toF };
  }
  const wpt = (g, u, v) => U.fromFrame(g.F, u, v);
  const cellRect = (g, i0, j0, i1, j1) => [wpt(g, g.u0 + i0 * H, g.v0 + j0 * H), wpt(g, g.u0 + i1 * H, g.v0 + j0 * H), wpt(g, g.u0 + i1 * H, g.v0 + j1 * H), wpt(g, g.u0 + i0 * H, g.v0 + j1 * H)];
  const okCell = (g, i, j) => i >= 0 && j >= 0 && i < g.nu && j < g.nv && g.inside[j * g.nu + i] && !g.bld[j * g.nu + i] && !g.used[j * g.nu + i];
  function okRect(g, i0, j0, i1, j1) { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (!okCell(g, i, j)) return false; return true; }
  function take(g, i0, j0, i1, j1) { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) g.used[j * g.nu + i] = 1; }

  /* ---------- 주차: 놓을 수 있는 차례대로(도로변 직각 → 옆마당 세로 → 주차장) ----------
     반환 [{ kind:'row'|'side'|'lot', rect:[i0,j0,i1,j1], stalls:[[i0,j0,i1,j1,dir]] }]. lim: 최대 면 수(없으면 모두) */
  // 유형마다 주차를 놓는 차례: 상가·다세대는 도로변부터, 아파트·학교·업무는 안쪽 주차장부터, 단독주택은 옆마당부터
  const PK_ORDER = { shop: 'rpsl', multi: 'rpsl', shed: 'rlps', none: 'lrs', office: 'lrps', apt: 'lsr', pub: 'lsr', house: 'srpl' }; // r 직각 · p 평행(앞마당이 얕을 때) · s 옆마당 · l 주차장
  function parking(g, lim, t) {
    g.used.fill(0);
    const out = [];
    let n = 0;
    const full = () => lim != null && n >= lim;
    for (const step of PK_ORDER[t] || 'rsl') {
      if (full()) break;
      if (step === 'r') n = pkRow(g, out, n, lim, t === 'house' ? 2 : Infinity);
      else if (step === 'p') n = pkPar(g, out, n, lim, t === 'house' ? 1 : Infinity);
      else if (step === 's') n = pkSide(g, out, n, lim);
      else n = pkLot(g, out, n, lim);
    }
    return out;
  }
  function pkRow(g, out, n, lim, max) {
    const full = () => (lim != null && n >= lim) || n >= max;
    // 도로변 직각주차: 앞 변에서 5m, 2.5m 간격
    if (!g.blind && g.nv >= NL) {
      let run = null;
      for (let i = 0; i + NS <= g.nu && !full();) {
        if (okRect(g, i, 0, i + NS, NL)) {
          take(g, i, 0, i + NS, NL);
          if (!run) { run = { kind: 'row', rect: [i, 0, i + NS, NL], stalls: [] }; out.push(run); }
          run.rect[2] = i + NS; run.stalls.push([i, 0, i + NS, NL, 'v', 0]); n++; i += NS;
        } else { run = null; i++; }
      }
    }
    return n;
  }
  /* 도로변 평행주차: 앞마당 깊이 2.5~5m인 곳(건물 앞에 차를 길과 나란히 세움), 6m마다 한 대 */
  function pkPar(g, out, n, lim, max) {
    if (g.blind || g.nv < NS) return n;
    let run = null;
    for (let i = 0; i + NP <= g.nu && !((lim != null && n >= lim) || n >= max);) {
      if (okRect(g, i, 0, i + NP, NS)) {
        take(g, i, 0, i + NP, NS);
        if (!run) { run = { kind: 'par', rect: [i, 0, i + NP, NS], stalls: [] }; out.push(run); }
        run.rect[2] = i + NP; run.stalls.push([i, 0, i + NP, NS, 'u', 0]); n++; i += NP;
      } else { run = null; i++; }
    }
    return n;
  }
  function pkSide(g, out, n, lim) {
    const full = () => lim != null && n >= lim;
    // 옆마당 세로 주차: 앞 변에서 시작하는 너비 2.5m 이상의 띠, 6m마다 한 대
    if (!g.blind && !full()) {
      for (let i = 0; i + NS <= g.nu && !full(); i++) {
        let len = 0;
        while (len < g.nv && (() => { for (let q = i; q < i + NS; q++) if (!okCell(g, q, len)) return false; return true; })()) len++;
        if (len < NP + 2) continue;
        const k = Math.min(Math.floor((len - 2) / NP), 3);
        const seg = { kind: 'side', rect: [i, 0, i + NS, 0], stalls: [] };
        for (let s = 0; s < k && !full(); s++) { seg.stalls.push([i, 2 + s * NP, i + NS, 2 + (s + 1) * NP, 'v', -1]); n++; }
        seg.rect[3] = 2 + seg.stalls.length * NP;
        take(g, i, 0, i + NS, seg.rect[3]);
        out.push(seg); i += NS - 1;
      }
    }
    return n;
  }
  function pkLot(g, out, n, lim) {
    // 너른 터의 주차장: 빈 칸으로 된 직사각형 가운데 주차면이 가장 많이 들어가는 것(통로 + 한쪽/양쪽 주차)
    for (let rep = 0; rep < 4 && !(lim != null && n >= lim); rep++) {
      const m = bestLot(g, lim == null ? Infinity : lim - n);
      if (!m) break;
      take(g, m.rect[0], m.rect[1], m.rect[2], m.rect[3]);
      out.push(m); n += m.stalls.length;
    }
    return n;
  }
  /* 놓은 차례대로 주차면 하나가 차지하는 넓이(통로·진입 몫 포함, ㎡) */
  function stallAreas(pk) {
    const a = [];
    pk.forEach((p) => { const [i0, j0, i1, j1] = p.rect, A = (i1 - i0) * (j1 - j0) * H * H, k = p.stalls.length || 1; for (let s = 0; s < k; s++) a.push(A / k); });
    return a;
  }
  /* 직사각형 w×h(칸)에 들어가는 주차장 배치: 통로가 u 방향(가로)이면 깊이는 v, 세로면 그 반대 */
  function lotFit(w, h) {
    const rowsU = h >= 2 * NL + NA ? 2 : h >= NL + NA ? 1 : 0, rowsV = w >= 2 * NL + NA ? 2 : w >= NL + NA ? 1 : 0;
    const a = rowsU * Math.floor(w / NS), b = rowsV * Math.floor(h / NS);
    return a >= b ? { n: a, dir: 'u', rows: rowsU } : { n: b, dir: 'v', rows: rowsV };
  }
  function bestLot(g, need) {
    const nu = g.nu, nv = g.nv, hgt = new Int16Array(nu);
    let best = null;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) hgt[i] = okCell(g, i, j) ? hgt[i] + 1 : 0;
      // 막대그래프에서 최대 직사각형들(스택)
      const st = [];
      for (let i = 0; i <= nu; i++) {
        const hh = i < nu ? hgt[i] : 0;
        let start = i;
        while (st.length && st[st.length - 1][1] >= hh) {
          const [s0, h0] = st.pop();
          const w = i - s0;
          if (h0 >= NL + NA || w >= NL + NA) {
            const f = lotFit(w, h0);
            if (f.n >= 3) { const sc = Math.min(f.n, need) * 100 - w * h0 * 0.01; if (!best || sc > best.sc) best = { sc, i0: s0, j0: j - h0 + 1, w, h: h0, f }; }
          }
          start = s0;
        }
        st.push([start, hh]);
      }
    }
    if (!best) return null;
    let { i0, j0, w, h, f } = best;
    // 필요한 만큼만(주차면 줄 방향 길이를 줄임)
    const per = f.rows, want = Math.min(f.n, Math.max(3, need));
    const cols = Math.ceil(want / per);
    if (f.dir === 'u') { w = Math.min(w, cols * NS); h = f.rows === 2 ? 2 * NL + NA : NL + NA; }
    else { h = Math.min(h, cols * NS); w = f.rows === 2 ? 2 * NL + NA : NL + NA; }
    const stalls = [];
    const k = f.dir === 'u' ? Math.floor(w / NS) : Math.floor(h / NS);
    for (let s = 0; s < k; s++) {
      // 여섯째 값: 통로(또는 도로) 쪽으로 열린 변의 번호(0: 앞, 1: 오른쪽, 2: 뒤, 3: 왼쪽, -1: 사방을 그림)
      if (f.dir === 'u') { stalls.push([i0 + s * NS, j0, i0 + (s + 1) * NS, j0 + NL, 'v', 2]); if (f.rows === 2) stalls.push([i0 + s * NS, j0 + NL + NA, i0 + (s + 1) * NS, j0 + 2 * NL + NA, 'v', 0]); }
      else { stalls.push([i0, j0 + s * NS, i0 + NL, j0 + (s + 1) * NS, 'u', 1]); if (f.rows === 2) stalls.push([i0 + NL + NA, j0 + s * NS, i0 + 2 * NL + NA, j0 + (s + 1) * NS, 'u', 3]); }
    }
    return { kind: 'lot', rect: [i0, j0, i0 + w, j0 + h], stalls: stalls.slice(0, want) };
  }

  /* ---------- 조경: 옆·뒤 경계 화단 띠(폭 w) → 뒷마당(깊이 vt 뒤) → (단독주택) 앞마당 ---------- */
  function bandSides(g, t, rnd) {
    if (t === 'apt' || t === 'pub' || t === 'none') { g.sel = new Set([0, 1, 2, 3]); g.dS = g.dE; return; }
    const one = rnd() < 0.5 ? 1 : 2;
    g.sel = new Set([0, one]);
    const dS = new Float32Array(g.N);
    for (let c = 0; c < g.N; c++) dS[c] = Math.min(g.dK[0][c], g.dK[one][c]);
    g.dS = dS;
  }
  /* 조경 칸 수 세기: 띠 폭 W·앞마당 F가 같으면 줄마다 센 값을 두고, 뒷마당 선 V만 바뀔 때는 뒤쪽 줄의 합으로 바로 센다 */
  function greenCounter(g, pkMask) {
    let key = '', tot = 0, suf = null;
    return (W, V, F) => {
      const k = W + '|' + F;
      if (k !== key) {
        key = k; tot = 0; suf = new Int32Array(g.nv + 1);
        const extra = new Int32Array(g.nv);
        for (let j = 0; j < g.nv; j++) for (let i = 0, c = j * g.nu; i < g.nu; i++, c++) {
          if (!g.inside[c] || g.bld[c] || pkMask[c]) continue;
          if (g.dS[c] < W || (F && j < g.sMin)) tot++; else extra[j]++;
        }
        for (let j = g.nv - 1; j >= 0; j--) suf[j] = suf[j + 1] + extra[j];
      }
      if (!isFinite(V)) return tot;
      const j0 = Math.max(0, Math.ceil((V - g.v0) / H - 0.5));
      return tot + (j0 < g.nv ? suf[j0] : 0);
    };
  }
  function greenPlan(g, pkMask, need, t) {
    const wMax = t === 'apt' || t === 'pub' || t === 'none' ? 3 : t === 'house' ? 2 : 1.5;
    const vmax = g.v0 + g.nv * H;
    let w = 0, vt = Infinity, frontG = false, n = 0;
    if (need <= 0) return { w, vt, frontG, n };
    const steps = [];
    if (t === 'house') { for (let v = vmax - H; v > g.v0; v -= H) steps.push(['v', v]); for (let x = H; x <= wMax; x += H) steps.push(['w', x]); steps.push(['f', 1]); }
    else { for (let x = H; x <= wMax; x += H) steps.push(['w', x]); for (let v = vmax - H; v > g.v0; v -= H) steps.push(['v', v]); }
    // 뒷마당은 건물 뒤까지만(건물 앞을 넘지 않게): 앞마당 깊이의 가장 큰 값보다 뒤
    let vbMax = 0; for (let i = 0; i < g.nu; i++) if (g.vb[i] < 32767) vbMax = Math.max(vbMax, g.v0 + g.vb[i] * H);
    const greenCells = greenCounter(g, pkMask);
    for (const [k, x] of steps) {
      const W2 = k === 'w' ? x : w, V2 = k === 'v' ? Math.max(x, t === 'house' || !vbMax ? x : vbMax) : vt, F2 = k === 'f' ? true : frontG;
      const m = greenCells(W2, V2, F2);
      if (m > n) { w = W2; vt = V2; frontG = F2; n = m; }
      if (n >= need) break;
    }
    return { w, vt, frontG, n };
  }

  /* ---------- 필지 한 곳 배치 ---------- */
  function layout(g, t, nStall, nGreen) {
    const pk = parking(g, nStall, t);
    const pkMask = new Uint8Array(g.N);
    pk.forEach((p) => { const [i0, j0, i1, j1] = p.rect; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) pkMask[j * g.nu + i] = 1; });
    const gp = greenPlan(g, pkMask, nGreen, t);
    // 칸 나누기(그리는 순서대로: 주차 > 조경 > 광장(앞마당) > 마당)
    const plaza = t === 'shop' || t === 'office' || t === 'pub';
    const cnt = { pk: 0, gr: 0, pz: 0, pv: 0 };
    for (let j = 0; j < g.nv; j++) {
      const v = g.v0 + (j + 0.5) * H;
      for (let i = 0; i < g.nu; i++) {
        const c = j * g.nu + i;
        if (!g.inside[c] || g.bld[c]) continue;
        if (pkMask[c]) cnt.pk++;
        else if (g.dS[c] < gp.w || v >= gp.vt || (gp.frontG && j < g.sMin)) cnt.gr++;
        else if (plaza && !g.blind && g.sMin >= 2 && j < g.sMin) cnt.pz++;
        else cnt.pv++;
      }
    }
    return { pk, pkMask, gp, plaza, cnt, nStall: pk.reduce((s, p) => s + p.stalls.length, 0) };
  }

  /* ---------- 필지 한 곳 그리기 자료 ----------
     갈래(주차·조경·광장·마당)는 서로 겹치지 않게 다각형 연산으로 나눈다: 체크박스로 하나를 끄면 그 자리가 빈 바탕으로 보인다.
     polys: { k, o(바깥 고리), h(구멍들), f(3D용 구멍 없는 조각) } */
  function pushMP(out, k, mp, blkId) {
    mp.forEach((poly) => {
      const o = open(poly[0]); if (!o || Math.abs(U.polyArea(o)) < 0.05) return;
      const h = poly.slice(1).map(open).filter((q) => q && Math.abs(U.polyArea(q)) > 0.01);
      out.polys.push({ k, o: ccw(o), h, f: h.length ? toPolys([poly]) : [ccw(o)], b: blkId });
    });
  }
  function draw(g, L, t, out, rnd, blkId) {
    const P = g.P, pc = PC();
    const rects = L.pk.map((p) => cellRect(g, ...p.rect));
    const ok = tryPC(() => { const tmp = { polys: [] }; split(g, L, P, pc, rects, tmp, blkId); return tmp; });
    if (ok) ok.polys.forEach((q) => out.polys.push(q));
    else { // 다각형 연산이 끝내 실패한 필지: 겹쳐 그리기(마당 위에 광장·조경·주차)
      out.polys.push({ k: 'pv', o: P, h: [], f: [P], b: blkId });
      if (isFinite(L.gp.vt)) { const q = U.clipHalfPlane(P, wpt(g, 0, L.gp.vt), g.F.v); if (q.length >= 3) out.polys.push({ k: 'gr', o: q, h: [], f: [q], b: blkId }); }
      rects.forEach((r) => { const q = ccw(r); out.polys.push({ k: 'pk', o: q, h: [], f: [q], b: blkId }); });
    }
    const inner = ok ? ok.inner : null;
    drawRest(g, L, t, out, rnd, blkId, inner);
  }
  function split(g, L, P0, pc, rects0, out, blkId) {
    const P = snap(P0); if (!P) return;
    const R = (q) => { const s2 = snap(q); return s2 ? [ring(s2)] : null; };
    const rects = rects0.map(R).filter(Boolean);
    // 조경: 화단 띠(필지 − 안쪽 다각형) ∪ 뒷마당 ∪ (단독주택) 앞마당, 주차는 뺌
    const gParts = [];
    let inner = null;
    if (L.gp.w > 0) {
      const on = new Set(g.side.filter((s) => g.sel.has(s[2])).map((s) => s[3]));
      const o = U.offsetPoly(P, P.map((p, k) => (on.has(k) ? L.gp.w : 0)));
      const ri = o && R(o.pts);
      if (ri) { inner = o.pts; gParts.push(snapMP(pc.difference(R(P), ri))); } else gParts.push([R(P)]);
    }
    if (isFinite(L.gp.vt)) { const q = R(U.clipHalfPlane(P, wpt(g, 0, L.gp.vt), g.F.v)); if (q) gParts.push([q]); }
    const front0 = !g.blind && g.sMin < 32767 && g.sMin >= 2 ? U.clipHalfPlane(P, wpt(g, 0, g.v0 + g.sMin * H), U.mul(g.F.v, -1)) : null;
    const front = front0 && front0.length >= 3 ? R(front0) : null;
    if (L.gp.frontG && front) gParts.push([front]);
    let G = gParts.length ? snapMP(pc.union(...gParts)) : [];
    if (G.length && rects.length) G = snapMP(pc.difference(G, ...rects));
    // 광장(상가·업무·공공의 앞마당): 주차·조경은 뺌
    let Z = [];
    if (L.plaza && front) {
      const sub = rects.slice(); if (G.length) sub.push(G);
      Z = sub.length ? snapMP(pc.difference(front, ...sub)) : [front];
    }
    // 마당·통로: 나머지
    const subV = rects.slice(); if (G.length) subV.push(G); if (Z.length) subV.push(Z);
    const V = subV.length ? pc.difference(R(P), ...subV) : [R(P)];
    pushMP(out, 'pv', V, blkId); pushMP(out, 'pz', Z, blkId); pushMP(out, 'gr', G, blkId);
    rects.forEach((r) => { const q = ccw(open(r[0])); out.polys.push({ k: 'pk', o: q, h: [], f: [q], b: blkId }); });
    out.inner = inner;
  }
  function drawRest(g, L, t, out, rnd, blkId, inner) {
    const P = g.P;
    // 주차: 바닥과 주차면
    const occ = U.clamp((OCC[t] || 0.6) + (rnd() - 0.5) * 0.2, 0.3, 0.95);
    L.pk.forEach((p) => {
      p.stalls.forEach((s) => {
        const R = cellRect(g, s[0], s[1], s[2], s[3]);
        out.stalls.push({ R, o: s[5] });
        if (rnd() < occ) {
          const c = [(R[0][0] + R[2][0]) / 2, (R[0][1] + R[2][1]) / 2];
          let d = s[4] === 'v' ? g.F.v : g.F.u; if (rnd() < 0.5) d = U.mul(d, -1);
          const r = rnd();
          out.cars.push({ x: r2(c[0]), y: r2(c[1]), dx: d[0], dy: d[1], type: r < 0.3 ? 'suv' : r < 0.45 ? 'compact' : 'sedan', ci: Math.floor(rnd() * 64) });
        }
      });
    });
    // 수목: 조경 칸에서 건물과 2m, 경계와 0.8m 떨어진 곳, 6~8m 간격
    const sp = SPECIES[t] || SPEC0, S = t === 'house' ? 6 : t === 'apt' ? 7 : 8;
    const isG = (i, j) => { const c = j * g.nu + i; if (!g.inside[c] || g.bld[c] || L.pkMask[c]) return false; const v = g.v0 + (j + 0.5) * H; return g.dS[c] < L.gp.w || v >= L.gp.vt || (L.gp.frontG && j < g.sMin); };
    const placed = [];
    for (let v = g.v0 + S / 2; v < g.v0 + g.nv * H; v += S) {
      for (let u = g.u0 + S / 2; u < g.u0 + g.nu * H; u += S) {
        const uu = u + (rnd() - 0.5) * S * 0.5, vv = v + (rnd() - 0.5) * S * 0.5;
        const i = Math.floor((uu - g.u0) / H), j = Math.floor((vv - g.v0) / H);
        if (i < 0 || j < 0 || i >= g.nu || j >= g.nv || !isG(i, j)) continue;
        const c = j * g.nu + i;
        if (g.dB[c] * H < 2.0 || g.dE[c] < 0.8 && L.gp.w < 1.6) continue;
        const p = wpt(g, uu, vv);
        if (placed.some((q) => U.dist(p, q) < 4)) continue;
        placed.push(p);
        out.trees.push({ x: r2(p[0]), y: r2(p[1]), species: sp[Math.floor(rnd() * sp.length)] });
      }
    }
    // 화단 띠에는 띠를 따라(폭 1m 이상)
    if (L.gp.w >= 1 && inner) {
      const off = L.gp.w / 2;
      const on = new Set(g.side.filter((s) => g.sel.has(s[2])).map((s) => s[3]));
      for (let k = 0; k < P.length; k++) {
        if (!on.has(k)) continue;
        const a = P[k], b = P[(k + 1) % P.length], Lk = U.dist(a, b), d = U.norm(U.sub(b, a)), nIn = U.perpL(d);
        for (let s = 3; s < Lk - 2; s += S) {
          const p = U.add(U.add(a, U.mul(d, s + (rnd() - 0.5) * 1.5)), U.mul(nIn, off));
          const q = g.toF(p), i = Math.floor((q[0] - g.u0) / H), j = Math.floor((q[1] - g.v0) / H);
          if (i < 0 || j < 0 || i >= g.nu || j >= g.nv || !isG(i, j) || g.dB[j * g.nu + i] * H < 2.0) continue;
          if (placed.some((x) => U.dist(p, x) < 4.5)) continue;
          placed.push(p);
          out.trees.push({ x: r2(p[0]), y: r2(p[1]), species: sp[Math.floor(rnd() * sp.length)] });
        }
      }
    }
  }
  function polyDist(p, P) { let d = Infinity; for (let i = 0; i < P.length; i++) d = Math.min(d, U.distPointSeg(p, P[i], P[(i + 1) % P.length]).d); return d; }
  function isConvex(P) { let s = 0; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], c = P[(k + 2) % P.length]; const z = U.cross(U.sub(b, a), U.sub(c, b)); if (Math.abs(z) < 1e-9) continue; if (!s) s = Math.sign(z); else if (Math.sign(z) !== s) return false; } return true; }

  /* ---------- 가구 한 곳 ---------- */
  function buildBlock(blk, R, blds, mix, seed, opt, obs) {
    const rnd = U.rng(seed), pcx = PC();
    const out = { polys: [], stalls: [], lines: [], trees: [], cars: [], pcs: [] };
    // 필지: 건물(묶음)마다 둘레 폭 안의 땅(R 조각마다)
    const pcs = [];
    R.forEach((Rp) => {
      const inR = blds.filter((b) => U.pointInPoly(b.c, Rp));
      parcelsIn(Rp, inR, pcx).forEach((p) => pcs.push(p));
    });
    // 필지 밖에 남은 땅: 좁거나 작으면 마당·통로, EMPTY_MAX까지는 건물 없는 필지, 더 넓으면 비워 둔다
    let unk = 0;
    R.forEach((Rp) => {
      const inR = pcs.filter((p) => U.pointInPoly(U.interiorPoint(p.poly), Rp));
      const gap = tryPC(() => { const a = snap(Rp); if (!a) return []; const subs = inR.map((p) => snap(p.poly)).filter(Boolean).map((q) => [ring(q)]); return snapMP(subs.length ? pcx.difference([ring(a)], ...subs) : [[ring(a)]]); });
      if (!gap) return;
      const pv = [];
      gap.forEach((poly) => {
        const o = open(poly[0]); if (!o) return;
        const hs = poly.slice(1).map(open).filter(Boolean);
        const A = Math.abs(U.polyArea(o)) - hs.reduce((t, h) => t + Math.abs(U.polyArea(h)), 0);
        if (A < 0.5) return;
        const w = (2 * A) / Math.max(1e-6, [o].concat(hs).reduce((t, q) => t + perim(q), 0));
        if (A <= GAP_PV || w <= GAP_W) pv.push(poly);
        else if (A <= EMPTY_MAX) toPolys([poly]).forEach((q) => pcs.push({ poly: q, site: null }));
        else unk += A;
      });
      if (pv.length) pushMP(out, 'pv', pv, blk.id);
    });
    // 격자
    const gs = pcs.map((p) => {
      const t = p.site ? p.site.t : 'none';
      const g = grid(p, blk.edges, obs);
      bandSides(g, t, rnd);
      return { p, t, g };
    });
    const A = gs.reduce((s, x) => s + x.g.free, 0) * H * H;
    // 주차: 필지마다 둘 수 있는 면 수(모두 놓아 봄) → 가구 목표를 유형 가중으로 나눔 → 모자라면 여유 있는 곳에
    const curve = gs.map((x) => stallAreas(parking(x.g, null, x.t)));
    const cap = curve.map((c) => c.reduce((s, v) => s + v, 0));
    const needPk = (A * mix.pk) / 100;
    const wPk = gs.map((x) => (Y.PROFILE[x.t] || Y.PROFILE.none)[0] * x.g.free);
    const aPk = distribute(needPk, wPk, cap, true);
    const nPk = curve.map((c, i) => { let s = 0, k = 0; while (k < c.length && s + c[k] / 2 <= aPk[i]) { s += c[k]; k++; } return k; });
    // 조경: 주차를 놓은 뒤 남은 칸에서
    const L0 = gs.map((x, i) => layout(x.g, x.t, nPk[i], 0));
    const capG = L0.map((L) => L.cnt.gr + L.cnt.pz + L.cnt.pv);
    const needGr = (A * mix.gr) / 100 / (H * H);
    const wGr = gs.map((x, i) => (Y.PROFILE[x.t] || Y.PROFILE.none)[2] * capG[i]);
    const nGr = distribute(needGr, wGr, capG);
    const st = { open: A, pk: 0, gr: 0, pz: 0, pv: 0, n: 0, unk }; // unk: 비워 둔 넓은 땅(㎡)
    gs.forEach((x, i) => {
      const L = layout(x.g, x.t, nPk[i], nGr[i]);
      draw(x.g, L, x.t, out, rnd, blk.id);
      st.pk += L.cnt.pk; st.gr += L.cnt.gr; st.pz += L.cnt.pz; st.pv += L.cnt.pv; st.n += L.nStall;
      out.pcs.push({ poly: x.g.P, t: x.t, ids: x.p.site ? x.p.site.blds.map((b) => b.id) : [] });
    });
    ['pk', 'gr', 'pz', 'pv'].forEach((k) => { st[k] *= H * H; });
    // 가상 필지 경계선: 다른 필지와 맞닿은 변(한 번씩)과 남은 땅·비워 둔 땅에 면한 변. 도로나 뺀 땅(계획 획지·철도 등)에 면한 변은 긋지 않는다
    const inRs = (o) => R.some((Rp) => U.pointInPoly(o, Rp));
    pcs.forEach((p, i) => {
      const P = p.poly;
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length]; if (U.dist(a, b) < 0.4) continue;
        const m = U.mid(a, b), o = U.add(m, U.mul(U.perpR(U.norm(U.sub(b, a))), 0.3));
        if (!inRs(o)) continue;
        let j = -1;
        for (let q = 0; q < pcs.length; q++) if (q !== i && U.pointInPoly(o, pcs[q].poly)) { j = q; break; }
        if (j < 0 || j > i) out.lines.push([a, b]);
      }
    });
    st.mix = mix;
    out.st = st;
    return out;
  }
  /* 목표 need를 무게 w대로 나누되 한도 cap을 넘지 않게(남는 것은 여유 있는 곳에 다시) */
  function distribute(need, w, cap, raw) {
    const n = w.length, out = new Array(n).fill(0);
    let left = Math.max(0, need);
    for (let it = 0; it < 4 && left > 0.5; it++) {
      let W = 0; for (let i = 0; i < n; i++) if (out[i] < cap[i]) W += w[i];
      if (W <= 0) break;
      let used = 0;
      for (let i = 0; i < n; i++) {
        if (out[i] >= cap[i] || w[i] <= 0) continue;
        const add = Math.min(cap[i] - out[i], (left * w[i]) / W);
        out[i] += add; used += add;
      }
      left -= used;
    }
    return raw ? out : out.map((v) => Math.round(v));
  }

  /* ---------- 대상지 전체: app.derive에서 부른다 ---------- */
  const cache = new Map();
  Y.attach = function (app, P, D) {
    D.yard = null;
    const cx = D.ctxData, V = D.ctxV, X = UDS.Ctx, pc = PC();
    if (!cx || !V || !X || !pc) return;
    const Ls = (app && app.state && app.state.layers) || {};
    if (!Ls.yard) return; // 외부공간 추정(시범): 왼쪽 [외부공간 추정] 스위치·레이어로 켤 때만(처음에는 꺼 둠, 2026-12-12)
    const show = { pk: Ls.yardPk !== false, pz: Ls.yardPz !== false, gr: Ls.yardGr !== false }; // 보이는 요소: 주차장 · 옥외공간(광장·마당) · 조경
    if (!show.pk && !show.pz && !show.gr) return; // 셋 다 끄면 수목·이름표도 예전대로
    const fac = app && app.ctxFac ? app.ctxFac() : null;
    const itype = (P.meta && P.meta.importType) || 'oldtown';
    // 보이는 현황 건물(지운 것·철거된 것 제외)
    const bl = [];
    cx.bld.forEach((b) => {
      if (!X.shown(V, b.id) || !b.parts || !b.parts.length) return;
      const rings = b.parts.map((pt) => pt.o), holes = [].concat(...b.parts.map((pt) => pt.h || []));
      bl.push({ id: b.id, c: b.c, a: b.a || Math.abs(U.polyArea(rings[0])), rings, holes, t: typeOf(b, fac), bb: U.polyBounds([].concat(...rings)) });
    });
    // 빼낼 바탕(철도·물·도로 지적)
    const hard = (cx.par || []).filter((q) => { const k = X.jimokCls ? X.jimokCls(q.jm) : null; return k === 'rail' || k === 'water' || k === 'road'; });
    const Y2 = { polys: [], stalls: [], lines: [], cars: [], blocks: new Map(), trees: 0, show };
    const keep = new Set(), yt = [];
    D.blocks.forEach((blk) => {
      const lots = D.lots.filter((l) => l.blockId === blk.id);
      if (!lots.some((l) => l.use === 'vacant')) return;
      const bb = U.polyBounds(blk.poly);
      const inB = bl.filter((b) => b.c[0] >= bb.minx && b.c[0] <= bb.maxx && b.c[1] >= bb.miny && b.c[1] <= bb.maxy && U.pointInPoly(b.c, blk.poly));
      const obsB = bl.filter((b) => b.bb.maxx > bb.minx && b.bb.minx < bb.maxx && b.bb.maxy > bb.miny && b.bb.miny < bb.maxy), obs = [].concat(...obsB.map((b) => b.rings));
      const cut = lots.filter((l) => l.use !== 'vacant').map((l) => l.poly);
      hard.forEach((q) => q.parts.forEach((pt) => {
        const qb = U.polyBounds(pt.o); if (!(qb.maxx > bb.minx - 8 && qb.minx < bb.maxx + 8 && qb.maxy > bb.miny - 8 && qb.miny < bb.maxy + 8)) return;
        let o = ccw(pt.o);
        if (X.jimokCls(q.jm) === 'rail') { const e = U.offsetPoly(o, o.map(() => -6)); if (e) o = e.pts; }
        cut.push(o);
      }));
      // 가구 안으로 들어온 길(막다른 길 등)과 회전교차로 자리도 뺀다
      (D.arms || []).forEach((a) => {
        const pts = a.road.pts, ab = U.polyBounds(pts);
        if (ab.maxx < bb.minx || ab.minx > bb.maxx || ab.maxy < bb.miny || ab.miny > bb.maxy) return;
        if (!pts.some((q) => U.pointInPoly(q, blk.poly) && polyDist(q, blk.poly) > 1)) return;
        a.geo.bands.forEach((bp) => { if (bp.poly && bp.poly.length >= 3) cut.push(ccw(bp.poly)); });
      });
      (D.rabs || []).forEach((rb) => { if (rb.c[0] + rb.R2 > bb.minx && rb.c[0] - rb.R2 < bb.maxx && rb.c[1] + rb.R2 > bb.miny && rb.c[1] - rb.R2 < bb.maxy) cut.push(UDS.Derive.circle(rb.c, rb.R2 + 0.3, 1.5)); });
      const S = blk.settings;
      const auto = Y.autoMix(blk.id, inB.map((b) => ({ t: b.t, a: b.a })), itype);
      const mix = Y.mixOf(S, auto);
      const v = (S.yd && S.yd.v) || 0;
      const key = [Y.VER, blk.id, blk.poly.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), cut.map((q) => U.hashStr(q.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '))).join('.'),
        inB.map((b) => b.id + b.t).join('|'), obsB.map((b) => b.id).join('|'), mix.pk, mix.gr, v, itype].join('#');
      let res = cache.get(key);
      if (!res) {
        try {
          let R = [ccw(blk.poly)];
          if (cut.length) R = tryPC(() => toPolys(pc.difference([ring(snap(blk.poly))], ...cut.map(snap).filter(Boolean).map((q) => [ring(q)])))) || [ccw(blk.poly)];
          res = R.length ? buildBlock(blk, R, inB, mix, U.hashStr(blk.id + ':' + v), {}, obs) : null;
        } catch (e) { res = null; if (G.console) console.warn('외부공간 계산 실패', blk.id, e); }
        cache.set(key, res);
        if (cache.size > 4000) cache.delete(cache.keys().next().value);
      }
      keep.add(key);
      if (!res) return;
      // 길·회전교차로 위에 놓인 차·나무·주차면은 뺀다(가구 모양이 길과 조금 겹치는 곳)
      const near = cut.slice();
      (D.arms || []).forEach((a) => a.geo.bands.forEach((bp) => { const q = bp.poly; if (!q || q.length < 3) return; const qb = U.polyBounds(q); if (qb.maxx > bb.minx && qb.minx < bb.maxx && qb.maxy > bb.miny && qb.miny < bb.maxy) near.push(q); }));
      const onCut = (x, y) => near.some((q) => U.pointInPoly([x, y], q));
      if (near.length && !res._f) { res._f = 1; res.cars = res.cars.filter((c) => !onCut(c.x, c.y)); res.trees = res.trees.filter((t) => !onCut(t.x, t.y)); res.stalls = res.stalls.filter((s) => { const R = s.R; return !onCut((R[0][0] + R[2][0]) / 2, (R[0][1] + R[2][1]) / 2); }); }
      res.polys.forEach((q) => Y2.polys.push(q));
      res.stalls.forEach((q) => Y2.stalls.push(q));
      res.lines.forEach((q) => Y2.lines.push(q));
      res.cars.forEach((q) => Y2.cars.push(q));
      if (show.gr) res.trees.forEach((t, k) => yt.push({ x: t.x, y: t.y, species: t.species, kind: 'yard', key: 'y' + blk.id + '_' + k, blockId: blk.id }));
      Y2.blocks.set(blk.id, { ...res.st, auto, mix, pcs: res.pcs });
    });
    // 넓은 대상지: 차량·수목이 상한을 넘으면 고르게 덜어 낸다(3D가 무거워지지 않게)
    const thin = (a, n) => (a.length <= n ? a : a.filter((_, i) => Math.floor(((i + 1) * n) / a.length) > Math.floor((i * n) / a.length)));
    Y2.cars = thin(Y2.cars, CAR_MAX);
    thin(yt, TREE_MAX).forEach((t) => D.trees.push(t));
    Y2.trees = Math.min(yt.length, TREE_MAX);
    D.yard = Y2;
  };
  Y.clear = () => cache.clear();
})(typeof window !== 'undefined' ? window : globalThis);
