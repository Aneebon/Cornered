# Works out what each map has to download, by loading them and watching.
import http.server,threading,functools
from playwright.sync_api import sync_playwright
import os,json
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); H_=type('Quiet',(http.server.SimpleHTTPRequestHandler,),dict(__init__=lambda s,*a,**k:http.server.SimpleHTTPRequestHandler.__init__(s,*a,directory=root,**k),log_message=lambda s,*a:None)); srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H_); threading.Thread(target=srv.serve_forever,daemon=True).start(); URL=f'http://127.0.0.1:{srv.server_port}/'
sz=lambda f: os.path.getsize(f'{root}/{f}')
def run(p,stage,job):
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=b.new_page(viewport={'width':480,'height':300}); got=[]; bad=[]
    pg.on('requestfinished',lambda r: got.append(r.url.replace(URL,'').split('?')[0])); pg.on('pageerror',lambda e: bad.append(str(e)))
    pg.goto(URL,wait_until='load'); pg.wait_for_timeout(1500); first=set(got); got.clear()
    pg.evaluate("([s,j])=>{CORNERED.play(s,j)}",[stage,job]); pg.wait_for_function("CORNERED.mode==='play'",timeout=170000); pg.wait_for_timeout(500); b.close(); return first,set(got)-first,bad
with sync_playwright() as p:
    F=set(); R=[]; E=[]
    for k in range(8): f,x,e=run(p,k,None if k==7 else 'power'); F|=f if not k else set(); R.append(x); E+=e
    _,D,e3=run(p,0,'rescue'); E+=e3
print('errors',E); sh=set.intersection(*R); H=D-R[0]; L=lambda s:sorted([[f,sz(f)] for f in s if f and os.path.exists(f'{root}/{f}')])
S=dict(shared=L(sh),maps=[L(x-sh-H) for x in R],hostage=L(H)); open(root+'/js/sizes.js','w').write('// Made by tools/sizes.py: what each map has to download, and how big it is. Only the loading bar uses it.\nexport const SIZES = '+json.dumps(S,separators=(',',':'))+';\n')
T=lambda l:round(sum(x[1] for x in l)/1e6,1); print('front page MB',round(sum(sz(f) if f and os.path.exists(f'{root}/{f}') else os.path.getsize(root+'/index.html') for f in F)/1e6,2),sorted(F)); print('shared',T(S['shared']),'maps',[T(m) for m in S['maps']],'hostage',T(S['hostage']))
