"""계정·온라인 저장(연구실 서버, 2026-12-12): 프로젝트 메뉴의 '계정·온라인 저장…'이 연구실의 /apps/client.js를 불러
Urbify의 작업(작업 파일과 같은 내용)을 넘기고 되받는지, 과제 링크(?a=)로 그 과제를 골라 여는지, 옛 주소(github.io)에서
새 주소를 알리는지. /apps/client.js는 대역(무엇을 받았는지 적어 두는 스크립트)으로 바꿔 끼운다."""
import asyncio, os, sys, json, pathlib, functools, threading, http.server
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import LAUNCH, ROOT
from playwright.async_api import async_playwright

DOCS = ROOT / 'docs'
STUB = """window.UrbanApps = { mounted: null, opened: [], mount(a) { this.mounted = a; return this; }, open(o) { this.opened.push(o || null); } };"""
FAIL = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg)
    if not ok: FAIL.append(msg)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(DOCS)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}'
    async with async_playwright() as p:
        b = await p.chromium.launch(**LAUNCH())
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        for host in ('fonts.googleapis.com', 'fonts.gstatic.com'):
            await pg.route(f'**/{host}/**', lambda r: r.abort())
        await pg.route('**/apps/client.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=STUB))
        await pg.goto(base + '/index.html')
        await pg.wait_for_timeout(1500)
        await pg.locator('[data-act="menu"][data-arg="project"]:visible').click(); await pg.wait_for_timeout(300)
        item = pg.locator('#pop [data-act="online"]')
        check(await item.count() == 1 and '계정·온라인 저장' in await item.inner_text(), "프로젝트 메뉴에 '계정·온라인 저장…'")
        await item.click(); await pg.wait_for_timeout(500)
        got = await pg.evaluate("(() => { const U = window.UrbanApps; return U && U.mounted ? { app: U.mounted.app, opened: U.opened.length, title: U.mounted.title(), same: JSON.stringify(U.mounted.getWork()) === JSON.stringify(UDS.app.exportProject()) } : null; })()")
        check(got and got['app'] == 'urbify' and got['opened'] == 1 and got['same'], f'연구실 창을 불러 Urbify의 작업을 넘김: {got}')
        moved = await pg.evaluate("(() => { const W = JSON.parse(JSON.stringify(UDS.app.exportProject())); W.meta.title = '온라인에서 연 계획'; window.UrbanApps.mounted.setWork(W); return UDS.app.P.meta.title; })()")
        check(moved == '온라인에서 연 계획', f'서버의 작업을 받아 엶: {moved}')
        bad = await pg.evaluate("(() => { try { window.UrbanApps.mounted.setWork({ nope: 1 }); return 'taken'; } catch (e) { return e.message; } })()")
        check('형식' in bad, f'작업 파일 형식이 아니면 열지 않음: {bad}')
        # 과제 링크
        pg2 = await ctx.new_page()
        await pg2.route('**/apps/client.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=STUB))
        await pg2.goto(base + '/index.html?a=0123456789abcdef'); await pg2.wait_for_timeout(2200)
        got2 = await pg2.evaluate("({ opened: window.UrbanApps && window.UrbanApps.opened, search: location.search })")
        check(got2['opened'] == [{'task': '0123456789abcdef'}] and got2['search'] == '', f'과제 링크로 열면 그 과제를 골라 창을 열고 주소에서 뺌: {got2}')
        # 옛 주소
        pg3 = await ctx.new_page()
        async def gh(route):
            path = route.request.url.split('/urbify/', 1)[1].split('?')[0] or 'index.html'
            f = DOCS / path
            await route.fulfill(status=200 if f.is_file() else 404, body=f.read_bytes() if f.is_file() else b'', content_type='text/html' if path.endswith('.html') else None)
        await pg3.route('https://ohjooseok.github.io/urbify/**', gh)
        await pg3.goto('https://ohjooseok.github.io/urbify/'); await pg3.wait_for_timeout(1500)
        note = await pg3.evaluate("(() => { const n = document.querySelector('[role=note]'); return n ? { text: n.textContent, href: n.querySelector('a').href } : null; })()")
        check(note and note['href'] == 'https://urban.korea.ac.kr/urbify/' and '옮겼습니다' in note['text'], f'옛 주소에서 새 주소를 알림: {note}')
        await pg3.locator('[data-act="menu"][data-arg="project"]:visible').click(); await pg3.wait_for_timeout(300)
        await pg3.locator('#pop [data-act="online"]').click(); await pg3.wait_for_timeout(400)
        t = await pg3.evaluate("(document.querySelector('#toast') || {}).textContent")
        check('urban.korea.ac.kr/urbify' in (t or ''), f'옛 주소에서는 온라인 저장 대신 새 주소를 안내: {t}')
        check(not errs, f'스크립트 오류 없음: {errs}')
        await b.close()
    srv.shutdown()
    print('SOME FAILED' if FAIL else 'ALL OK')

asyncio.run(main())
