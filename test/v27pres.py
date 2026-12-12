"""v27 발표 화면 둘러보기(교수님 말씀 2026-12-13 01:53: 둘러보기가 너무 끊김): 시점이 움직이는 동안은 주변광 가림 없이 따로 둔 낮은
해상도의 버퍼에 그려 화면에 늘리고(캔버스 크기는 그대로), 멈추면 원래 화질로 한 장. 움직이는 장면이 느리면 화질 단계를 한 단계씩 낮춤"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import URL, LAUNCH, OUTD
from playwright.async_api import async_playwright
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files"]
fails = []
def check(name, ok, info=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
    if not ok: fails.append(name)

Q = 'UDS.Present.test.quality()'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH(ARGS))
        pg = await b.new_page(viewport={'width': 1100, 'height': 700}, device_scale_factor=2)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        await pg.evaluate('UDS.Present.open()')
        await pg.wait_for_function('UDS.Present.ready', timeout=120000)
        # 사람·차량은 끄고(장면이 저절로 움직이지 않게), 둘러보기 감속도 끈다(느린 검사 환경에서 곧 멈추게)
        await pg.click('.presBar input[data-po="agents"]')
        await pg.evaluate('UDS.Present.test.orbit().enableDamping = false')
        await pg.wait_for_function(f'(() => {{ const q = {Q}; return q && !q.fast && q.frames > 1; }})()', timeout=120000)
        q0 = await pg.evaluate(Q)
        check('it rests at full quality: ambient occlusion on, the screen\'s own pixel ratio, the light frame at most 1', not q0['fast'] and q0['ao'] and q0['pr'] == 2 and q0['prCap'] == 1, q0)
        w0 = await pg.evaluate("document.querySelector('.presCv').width")
        box = await pg.locator('.presCv').bounding_box()
        cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        await pg.mouse.move(cx, cy); await pg.mouse.down()
        qm = None
        for i in range(8):
            await pg.mouse.move(cx + 25 * (i + 1), cy - 6 * (i + 1)); await pg.wait_for_timeout(200)
            q = await pg.evaluate(Q)
            if q['fastFrames'] > q0['fastFrames'] and q['fast']: qm = q
        wm = await pg.evaluate("document.querySelector('.presCv').width")
        qu = await pg.evaluate(Q)
        await pg.mouse.up()
        still = lambda q: q['frames'] - q['fastFrames']
        check('while the view turns its frames are the light ones: no ambient occlusion, a buffer of at most one pixel to a point', qm is not None and not qm['ao'] and qm['prMove'] <= 1, qm)
        check('no full-quality frame between the moves of a drag, even with slow frames', still(qu) == still(q0), (still(q0), still(qu)))
        check('the canvas keeps its size while it turns (the light buffer is drawn over it, nothing made anew)', wm == w0, (w0, wm))
        await pg.wait_for_function(f'(() => {{ const q = {Q}; return q && !q.fast; }})()', timeout=120000)
        q1 = await pg.evaluate(Q)
        check('once it rests, a frame at full quality again: ambient occlusion on, the screen\'s pixel ratio', not q1['fast'] and q1['ao'] and q1['pr'] == 2 and qm is not None and q1['frames'] > qm['frames'], q1)
        lv = await pg.evaluate("(() => { const t = UDS.Present.test; t.level(2); const a = t.quality(); t.level(4); const c = t.quality(); t.level(0); const z = t.quality(); return [a.mlev, a.prMove, c.mlev, c.prMove, z.mlev, z.prMove]; })()")
        check('a slow device takes the moving frame down a step at a time (resolution, then without multisampling), never under half', lv == [2, 0.8, 4, 0.5, 0, 1], lv)
        await pg.screenshot(path=OUTD + '/v27pres.png')
        check('no errors', not errs, errs[:3])
        await b.close()
    print('ALL PASSED' if not fails else f'SOME FAILED: {fails}')
    sys.exit(1 if fails else 0)

asyncio.run(main())
