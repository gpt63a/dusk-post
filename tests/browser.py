"""Optional Playwright checks for the game UI (uses local source by default).

Run `python -B tests/browser.py` with Playwright and Chromium installed.
A first argument may point to the generated HTML. A second argument, a
folder, saves captures for manual review. No private browser profile is used.
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = (Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root / 'index.html').as_uri()
shots = Path(sys.argv[2]) if len(sys.argv)>2 else None
errors = []

# Step the browser's animation callback without editing the game or its state.
# The test pilot sees only the current screen. All scoring belongs to the game.
frames = '''
let queue=[], now=800;
window.requestAnimationFrame=cb=>queue.push(cb);
window.tickTest=(n, ms=50)=>{
  for(let i=0;i<n;i++){
    const frames=queue;queue=[];now+=ms;
    for(const cb of frames)cb(now);
  }
};
'''
monitor = '''
const original=PostFlight.step;
window.eventsSeen=new Set();
PostFlight.step=(s,dt,held)=>{
  const events=original(s,dt,held);
  window.lastFlight=s;
  events.forEach(e=>eventsSeen.add(e.type));
  return events;
};
window.tickTest(2);
'''


def check(browser, w, h, phone):
    page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone)
    page.set_default_timeout(5500)
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.add_init_script(frames)
    page.goto(url)
    page.evaluate(monitor)
    prefix='phone' if phone else 'desktop'
    def snap(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=shots / f'{prefix}-{name}.png')
    def act(name):
        loc=page.locator('#'+name)
        if phone:
            loc.tap()
        else:
            loc.click()
    def mode():
        return page.locator('#game').get_attribute('data-scene')
    def tick(n):
        page.evaluate('(n)=>tickTest(n)', n)
    try:
        assert mode()=='title'
        snap('cover')
        act('help');assert mode()=='help'
        act('dismiss');act('sound')
        assert page.locator('#sound').get_attribute('aria-label')=='开启声音'
        act('album');page.get_by_role('button',name='星灯海').click();act('visit')
        assert mode()=='flight'
        tick(3);assert page.evaluate('lastFlight.route')==3
        act('pause');assert mode()=='pause'
        act('home');act('start')
        tick(2)
        if phone:
            dev=page.context.new_cdp_session(page)
            dev.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':w//2,'y':h//2}]})
        else:
            page.keyboard.down('Space')
        tick(12)
        assert page.evaluate('lastFlight.y')<157
        if phone:
            dev.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:
            page.keyboard.up('Space')
        tick(14)
        assert page.evaluate('lastFlight.vy')>0
        page.keyboard.press('Escape');assert mode()=='pause'
        before=page.evaluate('lastFlight.distance')
        tick(10);assert page.evaluate('lastFlight.distance')==before
        act('resume');tick(8)
        assert before<page.evaluate('lastFlight.distance')
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        assert mode()=='pause'
        act('restart');tick(1)
        for i in range(5):
            assert mode()=='flight'
            tick(1)
            assert page.evaluate('lastFlight.route')==i
            # Fly each route by sending key events, not by jumping to an end state.
            pilot='''count => {
                const s=lastFlight; let aim=s.y;
                for(let n=0;n<count && !s.finished;n++){
                  const target=s.items.find(o=>!o.used && o.type!=='cloud' && o.x-s.distance>=s.x && o.x-s.distance<s.width-13);
                  if(target)aim=target.y;
                  const press=s.y+s.vy*.14>aim;
                  window.dispatchEvent(new KeyboardEvent(press?'keydown':'keyup',{code:'Space'}));
                  tickTest(4);
                }
                return s.letters;
            }'''
            assert page.evaluate(pilot,33)>0
            snap('route'+str(i+1))
            page.evaluate(pilot,320)
            assert page.evaluate('lastFlight.finished')
            if i==0:snap('land')
            tick(20)
            assert mode()=='arrival'
            assert page.locator('#postmark').is_visible()
            assert page.evaluate('lastFlight.letters / lastFlight.total')>.8
            print(prefix,'route',i+1,page.locator('#stats').inner_text())
            if i in [0,3,4]:snap('arrived'+str(i+1))
            act('next')
        assert mode()=='album'
        assert page.locator('#tabs .done').count()==5
        assert page.evaluate("eventsSeen.has('letter') && eventsSeen.has('boost') && eventsSeen.has('finish')")
        page.reload();page.evaluate(monitor)
        assert page.locator('#album-count').inner_text()=='5/5'
        assert page.locator('#sound').get_attribute('aria-label')=='开启声音'
        act('sound');act('start');tick(3)
        old=page.evaluate('lastFlight.distance')
        page.set_viewport_size({'width':h,'height':w})
        page.evaluate("window.dispatchEvent(new Event('resize'))")
        assert page.evaluate('lastFlight.distance')==old
        tick(5);snap('rotated')
        assert page.evaluate('Math.abs(lastFlight.width - innerWidth/innerHeight * 360)')<1.1
        assert not errors,errors[:3]
    finally:
        page.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    try:
        check(browser, 1440, 900, False)
        check(browser, 390, 844, True)
    finally:
        browser.close()
        print('Browser closed:',not browser.is_connected(),'errors:',errors[:3])
