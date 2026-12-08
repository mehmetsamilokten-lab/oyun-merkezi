#!/usr/bin/env python3
"""Oyun Merkezi analiz botu – veri toplayıcı.
Her oyunu başsız Chrome'da açar: hata, FPS, %100 hedef sayısı, ekran görüntüsü, kod boyutu, GitHub geri bildirimleri.
Çıktı: tools/rapor/veri.json + tools/rapor/<oyun>.png
Kullanım: python3 tools/analiz.py   (repo kökünden)
Gerekenler: python playwright, google-chrome, node+npm (ilk çalıştırmada three/peerjs/peer kurar)."""
import asyncio, json, pathlib, re, subprocess, sys, time, os, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS = ROOT / 'tools'; OUT = TOOLS / 'rapor'; CACHE = TOOLS / '.cache'
OUT.mkdir(exist_ok=True)
NM = CACHE / 'node_modules'
if not (NM / 'three').exists():
    CACHE.mkdir(exist_ok=True)
    subprocess.run(['npm', 'i', '--silent', '--prefix', str(CACHE), 'three@0.160.0', 'peerjs@1.5.4', 'peer@1'], check=True)

games = re.findall(r"id: '(\w[\w-]*)',\s+ad: '([^']+)'.*?url: '([^']*)'.*?hazir: (true|false)", (ROOT / 'games.js').read_text())
games = [(i, a, u) for i, a, u, h in games if h == 'true' and u.startswith('games/')]

srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8799'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
env = dict(os.environ, NODE_PATH=str(NM))
peer = subprocess.Popen(['node', str(TOOLS / 'ps.js')], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)

async def route(r):
    u = r.request.url
    if 'three@0.160.0/' in u: p = NM / 'three' / u.split('three@0.160.0/')[1]
    elif 'peerjs' in u and u.endswith('.js'): p = NM / 'peerjs/dist/peerjs.min.js'
    else: return await r.abort()
    await r.fulfill(path=str(p), content_type='application/javascript')

def issues():
    if not shutil.which('gh'): return []
    try:
        r = subprocess.run(['gh', 'api', 'repos/mehmetsamilokten-lab/oyun-merkezi/issues?state=open&per_page=100'], capture_output=True, text=True, timeout=60)
        return [{'no': i['number'], 'baslik': i['title'], 'metin': (i.get('body') or '')[:800], 'etiket': [l['name'] for l in i.get('labels', [])]} for i in json.loads(r.stdout) if 'pull_request' not in i]
    except Exception as e:
        return [{'hata': str(e)}]

async def main():
    from playwright.async_api import async_playwright
    res = {'tarih': time.strftime('%Y-%m-%d %H:%M'), 'oyunlar': {}, 'geri_bildirim': issues()}
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=chrome, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for gid, ad, url in games:
            pg = await b.new_page(viewport={'width': 1280, 'height': 720})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None)
            await pg.route('https://cdn.jsdelivr.net/**', route)
            t0 = time.time()
            try:
                await pg.goto(f'http://localhost:8799/{url}?room=analiz&name=Bot', timeout=60000); await pg.wait_for_timeout(5000)
                await pg.evaluate('document.getElementById("kitpop")?.remove(); document.querySelectorAll(".overlay").forEach(e=>e.classList.add("hidden")); 1')
                fps = await pg.evaluate('new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++; if(performance.now()-t<4000) requestAnimationFrame(f); else r(Math.round(n/4))};requestAnimationFrame(f)})')
                kit = await pg.evaluate('(()=>{try{return JSON.parse(localStorage.getItem("ogm-basari-' + gid + '"))}catch{return null}})()')
                await pg.screenshot(path=str(OUT / f'{gid}.png'))
            except Exception as e:
                errs.append('YÜKLENEMEDİ: ' + str(e)[:200]); fps = 0; kit = None
            code = sum(len(p.read_text().splitlines()) for p in (ROOT / url).glob('*.js'))
            res['oyunlar'][gid] = {'ad': ad, 'url': url, 'hatalar': sorted(set(e for e in errs if 'GPU stall' not in e and 'agent-proxy' not in e))[:12], 'fps_swiftshader': fps, 'hedef_sayisi': (kit or {}).get('total'), 'kod_satiri': code, 'yukleme_sn': round(time.time() - t0, 1)}
            await pg.close()
        await b.close()
    (OUT / 'veri.json').write_text(json.dumps(res, ensure_ascii=False, indent=1))
    print(json.dumps(res, ensure_ascii=False, indent=1)[:6000])

try: asyncio.run(main())
finally: srv.terminate(); peer.terminate()
