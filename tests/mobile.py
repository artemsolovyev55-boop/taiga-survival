"""Optional regression tests. Run with Python Playwright and a local Chromium."""
import os
from pathlib import Path
import shutil
import subprocess
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
PORT = int(os.environ.get("TEST_PORT", 14293))
URL = f"http://127.0.0.1:{PORT}/"
MOBILE = dict(viewport={"width": 800, "height": 375}, has_touch=True, is_mobile=True)


def open_page(context, errors, address=URL):
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(error))
    page.set_default_timeout(25000)
    page.goto(address)
    return page


def test_saves(browser, errors):
    context = browser.new_context(**MOBILE)
    main = open_page(context, errors)
    main.tap("#go")
    main.evaluate("world.z=[];p.wood=8")
    main.tap("#pause")
    idle = open_page(context, errors)
    assert idle.evaluate("p.wood===8")
    main.tap("#go")
    main.evaluate("p.wood=22")
    main.tap("#pause")
    idle.reload()
    assert idle.evaluate("p.wood===22")
    main.tap("#go")
    main.evaluate("p.wood=26")
    main.tap("#pause")
    idle.set_viewport_size({"width": 390, "height": 844})
    idle.wait_for_function("portrait")
    assert idle.evaluate("JSON.parse(localStorage.getItem(saveKey)).p.wood===26")
    idle.set_viewport_size(MOBILE["viewport"])
    idle.wait_for_function("!portrait")
    idle.tap("#go")
    assert idle.evaluate("p.wood===26")
    idle.tap("#pause")
    idle.close()
    main.tap("#yardStart")
    main.tap("#bookClose")
    main.evaluate("""world.z=[];p.veg=6;
        world.zone.beds.push({x:1200,y:1215,growth:60});save()""")
    main.reload()
    main.tap("#yardStart")
    main.evaluate("yardCommand('harvest:0')")
    main.reload()
    main.tap("#yardStart")
    assert main.evaluate("p.veg===9 && world.zone.harvest===1")
    main.tap("#pause")
    main.tap("#story")
    assert main.evaluate("p.wood===26")
    context.close()
    print("Сохранения двух вкладок, поворот экрана и урожай проверены.")


def test_rejoin(browser, errors):
    host = open_page(browser.new_context(**MOBILE), errors)
    host.tap("#network")
    host.tap("#arena")
    host.evaluate("document.querySelector('#limit').value='2'")
    host.tap("#host")
    host.fill("#nick", "Лис")
    host.tap("#play")
    host.wait_for_function("net?.playing && world.arena")
    guest = open_page(browser.new_context(**MOBILE), errors, URL + "#" + host.evaluate("net.code"))
    guest.fill("#nick", "Сова")
    guest.tap("#play")
    guest.wait_for_function("net?.playing && others.length===1")
    guest.tap("#fire")
    guest.wait_for_function("p.ammo===13 && !p.shot")
    state = "[net.id,p.nick,p.ammo,world.seed]"
    before = guest.evaluate(state)
    guest.context.set_offline(True)
    host.tap("#channel")
    host.wait_for_function("document.querySelector('#roomHint').textContent.includes('Ждём')")
    assert host.evaluate("net.data.occupied===2 && net.data.players.length===1")
    guest.context.set_offline(False)
    guest.reload()
    guest.wait_for_function("net?.playing && world.arena")
    assert guest.evaluate(state) == before
    host.wait_for_function("net.data.players.length===2")
    guest.tap("#channel")
    guest.tap("#back")
    host.wait_for_function("net.data.occupied===1")
    host.tap("#back")
    print("Обрыв связи в Ангаре, восстановление игрока и освобождение места проверены.")


def test_latency(browser, errors):
    """Impose the same 200 ms delay on replies from both real transports."""
    medians = []
    for realtime in (False, True):
        context = browser.new_context(**MOBILE)
        context.add_init_script("""
        window.samples = []
        const request = window.fetch
        window.fetch = async (path, opts) => {
          if (path !== '/room' || JSON.parse(opts.body).op !== 'sync')
            return request(path, opts)
          samples.push(['http',performance.now()])
          const res = await request(path, opts)
          await new Promise(resolve=>setTimeout(resolve,200))
          return res
        }
        window.WebSocket = """ + ("""class extends WebSocket {
          set onmessage(fn) { super.onmessage = event => setTimeout(()=>fn(event),200) }
          send(msg) { samples.push(['ws',performance.now()]);super.send(msg) }
        }""" if realtime else "undefined"))
        page = open_page(context, errors)
        page.tap("#network")
        page.tap("#arena")
        page.tap("#host")
        page.fill("#nick", "Связист")
        page.tap("#play")
        kind = "ws" if realtime else "http"
        page.wait_for_function("k=>samples.filter(([t])=>t===k).length>=15", arg=kind)
        times = page.evaluate("k=>samples.filter(([t])=>t===k).map(s=>s[1])", kind)
        intervals = sorted(b-a for a,b in zip(times,times[1:]))
        medians.append(round(intervals[len(intervals)//2]))
        assert page.evaluate("net.ping>=195")
        if realtime:
            assert page.evaluate("net.sent.length>=2 && net.sent.length<=10")
            page.evaluate("net.ws.close()")
            page.wait_for_function("!net.ws && samples.at(-1)[0]==='http'")
            page.tap("#lamp")
            page.wait_for_function("net.ack===1 && !p.light && !net.offline")
            page.evaluate("net.retryAt=1")
            page.wait_for_function("net.ws?.readyState===1 && !net.data.websocket && !p.light")
        page.tap("#channel")
        page.tap("#back")
        context.close()
    print("Интервал отправки при задержке ответа 200 мс · HTTP / WebSocket, мс", medians)
    assert medians[1] < medians[0] * .7


def main():
    server = subprocess.Popen(["node", "server.js"], cwd=ROOT, env={**os.environ, "PORT": str(PORT)})
    try:
        for _ in range(60):
            if server.poll() is not None:
                raise RuntimeError("Тестовый сервер не запустился")
            try:
                with urlopen(URL + "healthz", timeout=1) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(.1)
        else:
            raise TimeoutError("Нет ответа от тестового сервера")
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            errors = []
            test_saves(browser, errors)
            test_latency(browser, errors)
            test_rejoin(browser, errors)
            browser.close()
            assert not errors, errors
    finally:
        server.terminate()
        server.wait()


if __name__ == "__main__":
    main()
