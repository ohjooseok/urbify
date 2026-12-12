"""v28 화면 정리(교수님 말씀 2026-12-13 01:50: 두 앱의 인터페이스를 비슷한 느낌으로, 배경색은 서로 다르게 두고 아이콘·메뉴 구성·폰트는
UDSim+를 기준으로, 한국어 인터페이스는 유지; urbify도 about을 만들어줘)
- 넓은 화면: 왼쪽 메뉴가 위아래 끝까지(이름 → 프로젝트·도구 단추 열 개 → 묶음 → 아래 메뉴), 메뉴 막대 대신 단추
- 위 막대의 계획 이름을 누르면 프로젝트 메뉴, '보기' 단추는 보기 메뉴, 내보내기·초기화는 각자의 메뉴
- 'Urbify 소개' 창: 무엇을 하는지, 시작·이름·첫 공개 날짜, 자료 출처, 저작권
- 고른 것은 잉크(다크에서는 밝은) 원, 글꼴 굵기는 700까지(800 없음), 좁은 화면과 휴대폰은 그대로"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import URL, LAUNCH, OUTD
from playwright.async_api import async_playwright
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)

BOX = """(s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e);
  return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vis: c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH())
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        box = lambda s: pg.evaluate(BOX, s)

        # 1. 넓은 화면의 짜임
        pal, top, side, mbar = await box('#palette'), await box('.top'), await box('#side'), await box('.top .mbar')
        check('the left menu runs from the top of the screen to its foot, the top bar only over the views',
              pal['y'] == 0 and pal['h'] == 900 and top['x'] >= pal['x'] + pal['w'] - 1 and top['x'] + top['w'] <= side['x'] + 1, (pal, top, side))
        check('no menu bar on a wide screen: its menus are in the buttons', not mbar['vis'], mbar)
        brand = await pg.evaluate("(() => { const e = document.querySelector('.phd .pbrand b'); const c = getComputedStyle(e); return [e.textContent, c.fontSize, c.fontWeight]; })()")
        check("the name at the top left is words alone, 19 px, as UDSim+'s", brand == ['Urbify', '19px', '700'], brand)
        hub = await pg.evaluate("[...document.querySelectorAll('.hub .tool.hb')].map((e) => [e.dataset.act + (e.dataset.arg ? ':' + e.dataset.arg : '') + (e.dataset.pal ? ':' + e.dataset.pal : ''), e.innerText.trim(), !!e.querySelector('.ic-c svg.uic'), Math.round(e.getBoundingClientRect().top)])")
        names = [h[1] for h in hub]
        check('ten buttons under the name, in two rows, each a line icon in a round over its Korean name',
              names == ['새로 만들기', '열기', '저장', '내보내기', '초기화', '선택', '이동', '지우개', '되돌리기', '다시 하기'] and all(h[2] for h in hub) and len(set(h[3] for h in hub)) == 2, hub)
        feet = await pg.evaluate("[...document.querySelectorAll('.pfoot .nav-i')].map((e) => [e.dataset.act, e.innerText.trim()])")
        check('online saving, how to use, keys and About at the foot of the left menu', [f[0] for f in feet] == ['online', 'help', 'keys', 'about'], feet)
        fonts = await pg.evaluate("[...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch (e) { return []; } }).filter((r) => r.style && r.style.fontWeight === '800').length")
        check('no weight of 800 left in the styles (Noto Sans KR at 400 to 700, as UDSim+)', fonts == 0, fonts)

        # 2. 위 막대의 계획 이름 → 프로젝트 메뉴
        cr = await pg.evaluate("document.querySelector('#crumb').innerText.replace(/\\s+/g, ' ').trim()")
        check("the top bar names the plan and its size", '도시(가상)' in cr and '420 × 300 m' in cr, cr)
        await pg.click('#crumb'); await pg.wait_for_timeout(200)
        acts = await pg.evaluate("[...document.querySelectorAll('#pop .mm')].map((e) => e.dataset.act)")
        exp = await pg.evaluate("document.querySelector('#crumb').getAttribute('aria-expanded')")
        check("the plan's name opens the project menu: new, open, save, export, reset", all(a in acts for a in ['newproject', 'openfile', 'savefile', 'exportsvg', 'resetscene', 'clearall']) and exp == 'true', (acts, exp))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        exp = await pg.evaluate("document.querySelector('#crumb').getAttribute('aria-expanded')")
        check('closing the menu lets go of the name', exp == 'false', exp)

        # 3. 내보내기·초기화·보기
        await pg.click('.hub [data-arg="export"]'); await pg.wait_for_timeout(200)
        acts = await pg.evaluate("[...document.querySelectorAll('#pop .mm')].map((e) => e.dataset.act)")
        check('Export lists the drawings, the 3D model and the work file', acts[:6] == ['exportsvg', 'exportsecsvg', 'exportsec', 'export3d', 'airender', 'exportmodel'] and 'savefile' in acts, acts)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        await pg.click('.hub [data-arg="reset"]'); await pg.wait_for_timeout(200)
        acts = await pg.evaluate("[...document.querySelectorAll('#pop .mm')].map((e) => e.dataset.act)")
        check('Reset offers the plan as it began or a clean site', acts == ['resetscene', 'clearall'], acts)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        await pg.click('.top .vmb'); await pg.wait_for_timeout(200)
        acts = await pg.evaluate("[...document.querySelectorAll('#pop .mm')].map((e) => e.dataset.act)")
        check("'보기' in the top bar opens the view menu", 'viewsw' in acts and 'present' in acts and 'theme' in acts, acts)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)

        # 4. 단추가 하는 일: 이동 도구가 눌리고, 되돌리기는 할 일이 없으면 꺼져 있음
        await pg.click('.hub [data-pal="tool:move"]'); await pg.wait_for_timeout(150)
        tl = await pg.evaluate("[UDS.app.state.tool, document.querySelector('.hub [data-pal=\"tool:move\"]').getAttribute('aria-pressed'), document.querySelector('.hub .ub').disabled]")
        check('Move in the hub takes up the move tool and shows it pressed; Undo is off with nothing to undo', tl == ['move', 'true', True], tl)
        rings = await pg.evaluate("""(() => { const c = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
          return [c('.hub [data-pal="tool:move"] .ic-c'), c('.hub [data-pal="tool:select"] .ic-c')]; })()""")
        check('the tool in use is a filled round, the others grey (dark theme: a light round)', rings[0] != rings[1] and rings[0] in ('rgb(231, 233, 236)',), rings)
        await pg.evaluate("UDS.TH.set('light')"); await pg.wait_for_timeout(300)
        rings = await pg.evaluate("""(() => { const c = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
          return [c('.hub [data-pal="tool:move"] .ic-c'), c('.hub [data-pal="tool:select"] .ic-c'), getComputedStyle(document.querySelector('#palette')).backgroundColor]; })()""")
        check('in the light theme the tool in use is an ink round, as in UDSim+, the menu white', rings[0] == 'rgb(38, 36, 34)' and rings[2] == 'rgb(255, 255, 255)', rings)
        await pg.screenshot(path=OUTD + '/v28_light.png')
        await pg.evaluate("UDS.TH.set('dark')"); await pg.wait_for_timeout(300)
        await pg.click('.hub [data-pal="tool:select"]'); await pg.wait_for_timeout(100)

        # 5. 소개
        await pg.click('.pfoot [data-act="about"]'); await pg.wait_for_timeout(300)
        ab = await pg.evaluate("(() => { const m = document.querySelector('#dialog .about'); return m ? m.innerText : ''; })()")
        check('About tells what Urbify does, when it was begun, named and first published, the map data and the copyright',
              '도로를 그리면' in ab and '2026년 11월 11일' in ab and '2026년 11월 15일' in ab and '2026년 11월 16일' in ab and 'OpenStreetMap' in ab and 'All rights reserved' in ab and 'vv' not in ab, ab[:120])
        await pg.screenshot(path=OUTD + '/v28_about.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150)
        gone = await pg.evaluate("!document.querySelector('#dialog .about') || document.querySelector('#dialog').hidden")
        check('Esc closes About', gone, gone)
        await pg.screenshot(path=OUTD + '/v28_wide.png')

        # 6. 좁은 화면(1000)은 메뉴 막대 그대로
        await pg.set_viewport_size({'width': 1000, 'height': 760}); await pg.wait_for_timeout(400)
        mbar, crumb, foot = await box('.top .mbar'), await box('#crumb'), await box('.pfoot')
        check('below 1121 px the menu bar stays and the wide parts hide', mbar['vis'] and not crumb['vis'] and not foot['vis'], (mbar, crumb, foot))
        await pg.screenshot(path=OUTD + '/v28_narrow.png')
        await ctx.close()

        # 7. 휴대폰은 그대로(아래 도구 막대)
        mctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = await mctx.new_page()
        mp.on('pageerror', lambda e: errs.append(str(e)))
        await mp.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await mp.goto(URL); await mp.wait_for_timeout(1500)
        hubm = await mp.evaluate(BOX, '.hub')
        tb = await mp.evaluate("document.querySelectorAll('.ptools .tl').length")
        check("a phone keeps its own bar of tools; the hub is the wide screen's", not hubm['vis'] and tb > 0, (hubm, tb))
        await mctx.close()
        check('no script errors', not errs, errs[:3])
        await b.close()
    print('ALL PASSED' if not fails else f'{len(fails)} FAILED: {fails}')
    sys.exit(1 if fails else 0)

asyncio.run(main())
