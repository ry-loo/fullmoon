from playwright.sync_api import sync_playwright as P
from PIL import Image
import http.server,threading,json,re,sys,urllib.request
mail=[]
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s): mail.append(json.loads(s.rfile.read(int(s.headers['content-length'])))); s.send_response(200); s.end_headers(); s.wfile.write(b'{}')
    def log_message(s,*a): pass
threading.Thread(target=http.server.HTTPServer(('127.0.0.1',9911),H).serve_forever,daemon=True).start()
U='http://localhost:8787/'
with P() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    shots=[]
    def visit(w,h,me,you,note):
        c=b.new_context(viewport={'width':w,'height':h}); g=c.new_page(); g.on('pageerror',lambda e:print('ERR',e)); g.on('console',lambda m:print('LOG',m.text) if m.type=='error' else 0)
        S=lambda:(g.wait_for_timeout(1900),shots.append(Image.open(__import__('io').BytesIO(g.screenshot()))))
        g.goto(U); S(); g.click('#begin'); g.fill('#to',you[0]); 
        if note: g.fill('#note',note)
        g.click('#f1 .go'); g.fill('#theirs',you[1]); g.click('#f2 .go'); g.fill('#me',me[0]); g.fill('#mine',me[1]); S(); g.click('#f3 .go')
        g.wait_for_selector('[data-step=code]:visible'); S(); g.fill('#code','111111'); g.click('#f4 .go'); g.wait_for_timeout(1200); print('wrong code:',g.inner_text('[data-step=code] .err'))
        g.fill('#code',re.search(r'\d{6}',[m for m in mail if m['to'][0]==me[1]][-1]['text'])[0]); g.click('#f4 .go'); g.wait_for_selector('[data-step=up]:visible'); S(); return g,S
    g,S=visit(1000,760,('Alex','alex@pg.co'),('Sam','sam@pg.co'),'I still think about that drive home.')
    g.click('[data-step=up] [data-close]'); S()
    h,T=visit(390,780,('Sam','sam@pg.co'),('Alex','alex@pg.co'),'')
    print([m['to'][0]+': '+m['subject'] for m in mail])
    moon=json.load(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(U+'api/moon'))['next']
    urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'{U}cdn-cgi/handler/scheduled?cron=*/5+*+*+*+*&time={moon+36*10000}').read()
    print(mail[-1]['to'],mail[-1]['text'])
    h.context.clear_cookies(); h.goto(U); h.wait_for_timeout(800); h.click('#back'); h.fill('#again','sam@pg.co'); h.click('#f5 .go'); h.wait_for_selector('[data-step=code]:visible')
    h.fill('#code',re.search(r'\d{6}',mail[-1]['text'])[0]); h.click('#f4 .go'); h.wait_for_selector('[data-step=match]:visible'); T(); print(h.inner_text('[data-step=match]'))
    c=Image.new('RGB',(2010,1500),'#444')
    for i,m in enumerate(shots[:5]): c.paste(m.resize((660,502)),((i%3)*668,(i//3)*508))
    for i,m in enumerate(shots[5:]): c.paste(m.resize((235,470)),(i*242,1022))
    c.save('/home/claude/shots/all.png')
