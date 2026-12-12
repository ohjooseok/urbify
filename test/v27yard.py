"""v27 외부공간 추정(시범, yard.js; 처음에는 꺼 둠, 왼쪽 [외부공간 추정] 스위치): 지도에서 삽입한 현황 건물 둘레의 빈 땅을 주차장·광장·마당·조경으로 채우기.
브이월드 꼴 가상 자료 두 곳(gen_vworld.py: 건물+지적 400m, 작은 집이 빽빽한 지역 네 조각)으로 대상지를 만들고 확인한다:
겹침(현황 건물·도로·가구 밖·갈래끼리), 주차면·차량·수목의 자리, 같은 결과(결정성), 레이어 체크박스 세 개,
가구에 건물을 놓으면 그 획지를 뺌·되돌리기, 저장 후 다시 열기, 3D·선 도면, 계산 시간, 오류 없음"""
import asyncio, json, os, sys, pathlib, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import URL, LAUNCH, OUTD, TESTD
from playwright.async_api import async_playwright
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files"]
D = pathlib.Path(TESTD, 'data')
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)

# 겹침 검사: 외부공간 다각형마다 안쪽 점을 격자로 뽑아(구멍 제외) 현황 건물·도로 띠·다른 갈래 안으로 깊이(>0.6m) 들어간 점을 센다
AUDIT = r"""() => {
  const a = UDS.app, Dd = a.D, U = UDS.U, X = UDS.Ctx, Y = Dd.yard, cx = a.ctxData(), V = Dd.ctxV;
  if (!Y) return { none: true };
  const inPoly = (p, o, h) => U.pointInPoly(p, o) && !(h || []).some((q) => U.pointInPoly(p, q));
  const depth = (p, P) => { let d = Infinity; for (let i = 0; i < P.length; i++) d = Math.min(d, U.distPointSeg(p, P[i], P[(i + 1) % P.length]).d); return d; };
  const blds = cx.bld.filter((b) => X.shown(V, b.id)).map((b) => ({ parts: b.parts, bb: U.polyBounds([].concat(...b.parts.map((q) => q.o))) }));
  const bands = []; (Dd.arms || []).forEach((r) => r.geo.bands.forEach((bp) => { if (bp.poly && bp.poly.length >= 3) bands.push({ P: bp.poly, bb: U.polyBounds(bp.poly) }); }));
  const blocks = Dd.blocks.map((b) => ({ P: b.poly, bb: U.polyBounds(b.poly) }));
  const hit = (p, bb) => p[0] >= bb.minx && p[0] <= bb.maxx && p[1] >= bb.miny && p[1] <= bb.maxy;
  const inBld = (p) => blds.some((b) => hit(p, b.bb) && b.parts.some((q) => inPoly(p, q.o, q.h) && depth(p, q.o) > 0.6));
  const inRoad = (p) => bands.some((b) => hit(p, b.bb) && U.pointInPoly(p, b.P) && depth(p, b.P) > 0.6);
  const inBlock = (p) => blocks.some((b) => hit(p, b.bb) && (U.pointInPoly(p, b.P) || depth(p, b.P) < 0.6));
  const pts = (o, h, n) => { const bb = U.polyBounds(o), out = []; const st = Math.max(0.8, Math.sqrt(((bb.maxx - bb.minx) * (bb.maxy - bb.miny)) / n));
    for (let x = bb.minx + st / 2; x < bb.maxx; x += st) for (let y = bb.miny + st / 2; y < bb.maxy; y += st) { const p = [x, y]; if (inPoly(p, o, h) && depth(p, o) > 0.6 && !(h || []).some((q) => depth(p, q) < 0.6)) out.push(p); } return out; };
  const kinds = {}, area = {}, under = {}; let n = 0, bad = { road: 0, out: 0, cross: 0 }, ex = [];
  const byKind = {}; Y.polys.forEach((q) => { (byKind[q.k] = byKind[q.k] || []).push(q); });
  Y.polys.forEach((q) => {
    kinds[q.k] = (kinds[q.k] || 0) + 1;
    area[q.k] = (area[q.k] || 0) + Math.abs(U.polyArea(q.o)) - (q.h || []).reduce((t, h) => t + Math.abs(U.polyArea(h)), 0);
    pts(q.o, q.h, 40).forEach((p) => {
      n++;
      if (inBld(p)) under[q.k] = (under[q.k] || 0) + 1; // 바닥 갈래는 건물 아래로 들어가도 된다(건물을 나중에 그림): 수만 적는다
      if (inRoad(p)) { bad.road++; if (ex.length < 6) ex.push(['road', q.k, p.map((v) => +v.toFixed(1))]); }
      if (!inBlock(p)) { bad.out++; if (ex.length < 6) ex.push(['out', q.k, p.map((v) => +v.toFixed(1))]); }
      Object.keys(byKind).forEach((k) => { if (k !== q.k && byKind[k].some((r) => inPoly(p, r.o, r.h) && depth(p, r.o) > 0.6)) bad.cross++; });
    });
  });
  // 주차면(네 꼭짓점 R)·주차 차량·외부공간 수목
  const pk = byKind.pk || [];
  let sIn = 0, sBld = 0, sRoad = 0;
  Y.stalls.forEach((s) => { const c = [(s.R[0][0] + s.R[2][0]) / 2, (s.R[0][1] + s.R[2][1]) / 2]; if (pk.some((q) => inPoly(c, q.o, q.h))) sIn++; if (inBld(c)) sBld++; if (inRoad(c)) sRoad++; });
  let cBld = 0, cRoad = 0; Y.cars.forEach((c) => { if (inBld([c.x, c.y])) cBld++; if (inRoad([c.x, c.y])) cRoad++; });
  const yt = Dd.trees.filter((t) => t.kind === 'yard'); let tBld = 0, tRoad = 0; yt.forEach((t) => { if (inBld([t.x, t.y])) tBld++; if (inRoad([t.x, t.y])) tRoad++; });
  const blocksWith = [...Y.blocks.values()];
  const share = blocksWith.reduce((m, s) => { m.open += s.open; m.pk += s.pk; m.gr += s.gr; m.pz += s.pz; m.pv += s.pv; m.unk += s.unk || 0; return m; }, { open: 0, pk: 0, gr: 0, pz: 0, pv: 0, unk: 0 });
  const sig = U.hashStr(JSON.stringify([Y.polys.map((q) => [q.k, q.o.length, Math.round(Math.abs(U.polyArea(q.o)))]), Y.stalls.length, Y.cars.length, Y.lines.length, yt.length]));
  return { under, kinds, area: Object.fromEntries(Object.entries(area).map(([k, v]) => [k, Math.round(v)])), samples: n, bad, ex,
    stalls: Y.stalls.length, stallsInPk: sIn, stallsBld: sBld, stallsRoad: sRoad, cars: Y.cars.length, carsBld: cBld, carsRoad: cRoad,
    trees: yt.length, treesBld: tBld, treesRoad: tRoad, lines: Y.lines.length, blocks: blocksWith.length, allBlocks: Dd.blocks.length,
    share: Object.fromEntries(Object.entries(share).map(([k, v]) => [k, Math.round(v)])), sig, show: Y.show };
}"""

TIME = r"""() => { const a = UDS.app; UDS.Yard.clear(); const t0 = performance.now(); a.derive(); const t1 = performance.now(); a.derive(); const t2 = performance.now();
  const L = a.state.layers; L.yardPk = L.yardPz = L.yardGr = false; const t3 = performance.now(); a.derive(); const t4 = performance.now(); L.yardPk = L.yardPz = L.yardGr = true; a.derive();
  return { cold: Math.round(t1 - t0), cached: Math.round(t2 - t1), without: Math.round(t4 - t3) }; }"""


async def area(pg, name, files, strict=True):
    ev = pg.evaluate
    st = "(document.querySelector('#rlSt')||{}).innerText"
    async def paste(text):
        await ev("""(t) => { const ta = document.querySelector('#rlPaste'); const dt = new DataTransfer(); dt.setData('text/plain', t); ta.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""", text)
        await pg.wait_for_timeout(250)
    await ev("UDS.ui.realDialog()"); await pg.wait_for_timeout(400)
    await pg.fill('#rlLoc', files['loc'])
    await pg.locator(f'[data-rl-size="{files["size"]}"]').click()
    await pg.fill('#rlKey', 'TESTKEY-1234'); await pg.fill('#rlDom', 'http://localhost'); await pg.wait_for_timeout(200)
    for f in files['paste']:
        await paste((D / f).read_text(encoding='utf-8'))
    if files.get('par'):
        await pg.locator('#rlFile').set_input_files(str(D / files['par'])); await pg.wait_for_timeout(600)
    await pg.locator('#rlGo').click(); await pg.wait_for_timeout(3000)
    info = await ev("(() => { const a = UDS.app, cx = a.ctxData(); return { bld: cx && cx.bld.length, par: cx && cx.par.length, roads: a.P.roads.length, blocks: a.D.blocks.length, layers: [a.state.layers.yardPk, a.state.layers.yardPz, a.state.layers.yardGr], yard: a.state.layers.yard, est: !!a.D.yard }; })()")
    print(name, 'project:', info)
    check(f'{name}: real area made with the three open-space kinds ready', info['bld'] and info['bld'] > 20 and info['layers'] == [True, True, True], info)
    if not info['yard']:
        # 시범 기능이라 처음에는 꺼 둠: 왼쪽 [외부공간 추정]의 스위치로 켠다
        check(f'{name}: the open-space estimate is off at first', info['est'] is False, info)
        sw = pg.locator('#palette .psw[data-act="xsw"][data-arg="yard"]')
        check(f'{name}: a switch for it in the left panel', await sw.count() == 1)
        await sw.click(); await pg.wait_for_timeout(1500)
        on = await ev("[UDS.app.state.layers.yard, !!UDS.app.D.yard, document.querySelector('#palette .psw[data-arg=\"yard\"]').getAttribute('aria-checked'), document.querySelectorAll('#palette [data-xbody=\"yard\"] input[data-layer]:not([disabled])').length, !!document.querySelector('#palette [data-xbody=\"yard\"] .ynote')]")
        check(f'{name}: the switch turns it on and opens its three kinds with a note', on == [True, True, 'true', 3, True], on)
    r = await ev(AUDIT)
    print(name, 'yard:', json.dumps({k: r[k] for k in r if k != 'ex'}, ensure_ascii=False))
    if r.get('ex'): print(name, 'examples:', r['ex'])
    check(f'{name}: open space estimated (parking, plaza/yard, landscape)', not r.get('none') and r['blocks'] > 0 and all(r['kinds'].get(k, 0) > 0 for k in ('pk', 'gr')) and (r['kinds'].get('pz', 0) + r['kinds'].get('pv', 0)) > 0, r.get('kinds'))
    s = r['samples']
    print(f'{name}: ground of the open space under existing buildings (drawn before them, so hidden), samples by kind:', r['under'])
    check(f'{name}: open space does not run onto roads', r['bad']['road'] <= max(2, s * 0.002), (r['bad']['road'], s))
    check(f'{name}: open space stays inside blocks', r['bad']['out'] <= max(2, s * 0.002), (r['bad']['out'], s))
    if strict: check(f'{name}: kinds do not overlap one another', r['bad']['cross'] <= max(2, s * 0.002), (r['bad']['cross'], s))
    else: print(f'{name}: overlapping kinds (synthetic tiny houses, reported only):', r['bad']['cross'], 'of', s)
    check(f'{name}: parking stalls lie in parking areas, not in buildings or on roads', r['stalls'] > 0 and r['stallsInPk'] >= r['stalls'] * 0.95 and r['stallsBld'] == 0 and r['stallsRoad'] == 0,
          (r['stalls'], r['stallsInPk'], r['stallsBld'], r['stallsRoad']))
    check(f'{name}: parked cars and yard trees are not inside buildings or on roads', r['carsBld'] == 0 and r['carsRoad'] == 0 and r['treesBld'] == 0 and r['treesRoad'] == 0,
          (r['cars'], r['carsBld'], r['carsRoad'], r['trees'], r['treesBld'], r['treesRoad']))
    sh = r['share']
    check(f'{name}: shares add up to the open land', sh['open'] > 0 and abs(sh['pk'] + sh['gr'] + sh['pz'] + sh['pv'] - sh['open']) <= sh['open'] * 0.06, sh)
    t = await ev(TIME)
    print(name, 'derive ms:', t)
    check(f'{name}: computing open space stays quick', t['cold'] < 15000 and t['cached'] < max(1500, t['without'] * 4 + 400), t)
    r2 = await ev(AUDIT)
    check(f'{name}: same result when computed again', r2['sig'] == r['sig'] and r2['stalls'] == r['stalls'], (r['sig'], r2['sig']))
    return r


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH(ARGS))
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        pg = await ctx.new_page()
        logs, warns = [], []
        pg.on("console", lambda m: (warns.append(m.text) if '외부공간' in m.text else None) or (logs.append(m.type + ": " + m.text) if m.type == "error" and "GPU stall" not in m.text and "fonts.g" not in m.text and "ERR_FAILED" not in m.text and "net::" not in m.text and "sites.json" not in m.text else None))
        pg.on("pageerror", lambda e: logs.append("PAGEERROR: " + str(e)))
        for host in ('fonts.googleapis.com', 'fonts.gstatic.com'):
            await pg.route(f'**/{host}/**', lambda r: r.abort())
        await pg.goto(URL)
        await pg.wait_for_timeout(1200)
        ev = pg.evaluate
        check('version', (await ev("UDS.VERSION")) >= 'v27', await ev("UDS.VERSION"))

        # ---------- 1) 건물+지적 400m (성북구 꼴 수업 자료) ----------
        r = await area(pg, 'A', {'loc': 'https://www.google.com/maps/@37.5894,127.0323,17z', 'size': 400, 'paste': ['vw_bld.js'], 'par': 'vw_par.json'})
        await ev("UDS.app.fitAll(); UDS.app.invalidate(7)"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUTD + '/v27yard_A_plan.png')
        # 한 가구를 가까이
        big = await ev("(() => { const a = UDS.app, Y = a.D.yard; let best = null, bs = -1; Y.blocks.forEach((s, id) => { if (s.pk > bs) { bs = s.pk; best = id; } }); const blk = a.D.blocks.find((x) => x.id === best); const bb = UDS.U.polyBounds(blk.poly); const v = a.r2.view; v.cx = (bb.minx + bb.maxx) / 2; v.cy = (bb.miny + bb.maxy) / 2; const cr = a.r2.cv.getBoundingClientRect(); v.s = Math.min(cr.width / (bb.maxx - bb.minx + 20), cr.height / (bb.maxy - bb.miny + 20)); a.invalidate(7); return best; })()")
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUTD + '/v27yard_A_block.png')

        # 레이어 체크박스: 하나씩 끄기, 셋 다 끄기, 다시 켜기. 계산은 그대로 두고 그리는 것만 고르므로 평면 SVG에 그려진 색으로 본다
        DRAWN = """() => { const s = UDS.app.r2.exportSVG(), K = UDS.Yard.KIND, n = (c) => (s.match(new RegExp('fill="' + c + '"', 'gi')) || []).length;
          return { pk: n(K.pk.color), pz: n(K.pz.color), pv: n(K.pv.color), gr: n(K.gr.color), trees: UDS.app.D.trees.filter((t) => t.kind === 'yard').length, cars: (UDS.app.D.yard && UDS.app.D.yard.show.pk) ? UDS.app.D.yard.cars.length : 0 }; }"""
        async def layers(pk, pz, gr):
            await ev(f"(() => {{ const L = UDS.app.state.layers; L.yardPk = {str(pk).lower()}; L.yardPz = {str(pz).lower()}; L.yardGr = {str(gr).lower()}; UDS.app.derive(); UDS.app.rebuild3d(); UDS.app.invalidate(7); }})()")
            await pg.wait_for_timeout(300)
            return await ev(DRAWN)
        base = await layers(False, False, False)   # 같은 색을 쓰는 다른 것(공원 광장 등)
        await layers(True, True, True)
        allon = await ev(DRAWN)
        print('drawn with all on:', allon)
        check('all three drawn', allon['pk'] > 0 and allon['gr'] > 0 and allon['pz'] + allon['pv'] > 0 and allon['trees'] > 0, allon)
        off = await layers(False, True, True)
        check('parking off: no parking areas drawn and no parked cars', off['pk'] == base['pk'] and off['cars'] == 0 and off['gr'] == allon['gr'], off)
        off = await layers(True, True, False)
        check('landscape off: no landscape areas or yard trees', off['gr'] == base['gr'] and off['trees'] == 0 and off['pk'] == allon['pk'], off)
        off = await layers(True, False, True)
        check('plaza/yard off: no plaza or yard areas drawn', off['pz'] == base['pz'] and off['pv'] == base['pv'] and off['pk'] == allon['pk'], (off, base))
        none = await layers(False, False, False)
        check('all three off: no open-space estimate at all', (await ev("!UDS.app.D.yard")) and none['trees'] == 0, none)
        await layers(True, True, True)
        back = await ev(AUDIT)
        check('on again: the same result as before', back['sig'] == r['sig'], (r['sig'], back['sig']))
        # 화면의 체크박스로도(레이어 팝오버 또는 패널)
        n_boxes = await ev("document.querySelectorAll('input[data-layer^=\"yard\"]').length")
        if n_boxes == 0:
            await ev("(() => { const b = document.querySelector('[data-act=\"layers\"], [data-pal=\"layers\"], .top [data-arg=\"layers\"]'); if (b) b.click(); })()"); await pg.wait_for_timeout(300)
            n_boxes = await ev("document.querySelectorAll('input[data-layer^=\"yard\"]').length")
        print('layer boxes on screen:', n_boxes)
        if n_boxes:
            await pg.locator('input[data-layer="yardPk"]').first.click(); await pg.wait_for_timeout(500)
            st = await ev("[UDS.app.state.layers.yardPk, (" + DRAWN + ")().pk]")
            check('the parking checkbox on screen switches parking off', st[0] is False and st[1] == 0, st)
            await pg.locator('input[data-layer="yardPk"]').first.click(); await pg.wait_for_timeout(500)
            check('and on again', await ev("UDS.app.state.layers.yardPk === true && (" + DRAWN + ")().pk > 0"))
            await pg.keyboard.press('Escape')

        # 왼쪽 스위치로 끄고 다시 켜기
        await pg.locator('#palette .psw[data-act="xsw"][data-arg="yard"]').click(); await pg.wait_for_timeout(800)
        offsw = await ev("[UDS.app.state.layers.yard, !!UDS.app.D.yard, UDS.app.D.trees.filter((t) => t.kind === 'yard').length, (" + DRAWN + ")().pk]")
        check('the left switch turns the whole estimate off (no ground, trees or parked cars)', offsw[0] is False and offsw[1] is False and offsw[2] == 0 and offsw[3] == base['pk'], offsw)
        await pg.locator('#palette .psw[data-act="xsw"][data-arg="yard"]').click(); await pg.wait_for_timeout(800)
        check('and on again, the same', (await ev(AUDIT))['sig'] == r['sig'])
        # 가구에 건물을 놓으면: 그 획지는 외부공간에서 빠지고, 되돌리면 돌아온다
        before = await ev(f"(() => {{ const s = UDS.app.D.yard.blocks.get('{big}'); return s ? Math.round(s.open) : null; }})()")
        lot = await ev(f"""(() => {{ const a = UDS.app; const L = a.D.lots.filter((l) => l.blockId === '{big}' && l.use === 'vacant'); L.sort((p, q) => Math.abs(UDS.U.polyArea(q.poly)) - Math.abs(UDS.U.polyArea(p.poly))); const l = L[0];
          a.setTool('build', 'mixed'); const c = UDS.U.interiorPoint(l.poly), r = a.r2.cv.getBoundingClientRect(), s = a.r2.w2s(c); return {{ id: l.id, x: r.left + s[0], y: r.top + s[1], c }}; }})()""")
        await pg.mouse.click(lot['x'], lot['y']); await pg.wait_for_timeout(800)
        await ev("UDS.app.setTool('select')")
        after = await ev(f"""(() => {{ const a = UDS.app, U = UDS.U, s = a.D.yard.blocks.get('{big}'); const l = a.D.lots.find((x) => x.blockId === '{big}' && x.use !== 'vacant' && U.pointInPoly({json.dumps(lot['c'])}, x.poly));
          const inside = l ? a.D.yard.polys.filter((q) => q.k !== 'pv' && U.pointInPoly(U.interiorPoint(q.o), l.poly) && !(q.h || []).some((h) => U.pointInPoly(U.interiorPoint(q.o), h))).length : -1;
          return {{ open: s ? Math.round(s.open) : null, built: !!l, use: l && l.use, inside, design: a.D.buildings.length }}; }})()""")
        print('build on a lot:', before, '→', after)
        check('a design building on a lot takes that lot out of the open space', after['built'] and after['open'] is not None and after['open'] < before and after['inside'] == 0, (before, after))
        await pg.screenshot(path=OUTD + '/v27yard_A_built.png')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(800)
        undo = await ev(f"(() => {{ const s = UDS.app.D.yard.blocks.get('{big}'); return s ? Math.round(s.open) : null; }})()")
        check('undo brings the open space back', undo == before, (before, undo))

        # 저장 후 다시 열기
        js = await ev("JSON.stringify(UDS.app.exportProject())")
        await ev("UDS.app.load(UDS.Model.scenes.standard.make())"); await pg.wait_for_timeout(500)
        check('a scene without existing buildings has no open-space estimate and no switch for it', await ev("!UDS.app.D.yard && !document.querySelector('#palette .psw[data-arg=\"yard\"]')"))
        await ev("(t) => UDS.app.load(JSON.parse(t))", js); await pg.wait_for_timeout(1200)
        again = await ev(AUDIT)
        check('saved and opened again: the same open space', again.get('sig') == r['sig'], (r['sig'], again.get('sig')))

        # 3D·나란히·선 도면
        for view in ('3d', 'split'):
            await ev(f"(() => {{ const a = UDS.app; a.state.view = '{view}'; document.querySelector('#app').dataset.view = '{view}'; UDS.ui.top && UDS.ui.top(); a.resize && a.resize(); a.rebuild3d(); a.invalidate(7); }})()")
            await pg.wait_for_timeout(1500)
            await pg.screenshot(path=OUTD + f'/v27yard_A_{view}.png')
        g3 = await ev("(() => { const r = UDS.app.r3; return r ? { tags: r.ground && r.ground.tags ? [...new Set(r.ground.tags)].length : null } : null; })()")
        print('3d:', g3)
        await ev("UDS.ui.setMode('line')"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUTD + '/v27yard_A_line.png')
        await ev("UDS.ui.setMode('color')")
        await ev("(() => { const a = UDS.app; a.state.view = '2d'; document.querySelector('#app').dataset.view = '2d'; UDS.ui.top && UDS.ui.top(); a.resize && a.resize(); a.invalidate(7); })()")
        svg = await ev("(() => { const s = UDS.app.r2.exportSVG(); return [s.length, s.includes('외부공간')]; })()")
        check('SVG export carries the open-space layer', svg[1], svg)

        # ---------- 2) 빽빽한 지역 네 조각 ----------
        await area(pg, 'B', strict=False, files={'loc': 'https://www.google.com/maps/@37.5894,127.0323,17z', 'size': 400, 'paste': [f'vw_dense_t{k}.json' for k in range(4)]})
        await ev("UDS.app.fitAll(); UDS.app.invalidate(7)"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUTD + '/v27yard_B_plan.png')
        await ev("(() => { const a = UDS.app; a.state.view = '3d'; document.querySelector('#app').dataset.view = '3d'; UDS.ui.top && UDS.ui.top(); a.resize && a.resize(); a.rebuild3d(); a.invalidate(7); })()")
        await pg.wait_for_timeout(1800)
        await pg.screenshot(path=OUTD + '/v27yard_B_3d.png')

        print('warnings about open space:', warns[:5])
        check('no failed open-space computation', not [w for w in warns if '실패' in w], warns[:3])
        print('LOGS:', logs[:10])
        check('no page errors', not [l for l in logs if 'PAGEERROR' in l or l.startswith('error')], logs[:5])
        await b.close()
    print('ALL PASS' if not fails else 'SOME FAILED: ' + ', '.join(fails))
    sys.exit(0 if not fails else 1)

asyncio.run(main())
