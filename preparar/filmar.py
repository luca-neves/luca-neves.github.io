"""Refaz o vídeo da desmontagem, as fotos do raio X e os slides da seção de skills.

Rodar: python preparar/filmar.py PASTA   (PASTA tem os clones de front-autoral e apresentacao-deck)
Precisa de playwright, pillow e imageio-ffmpeg. A cena 3D é função pura do estado: cada quadro é pedido, não gravado da tela.
"""
import pathlib,re,subprocess,sys,tempfile
from concurrent.futures import ProcessPoolExecutor
from playwright.sync_api import sync_playwright
SITE=pathlib.Path(__file__).resolve().parent.parent; FPS=30; EMENDA=12
ORDEM=['cabos','video','memoria','cooler','processador','ssd','hd','fonte','ventoinhas','placa','gabinete']
LONGAS={'video':2.1,'processador':2.0,'placa':2.0}
su=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x)))
def roteiro():
    """Lista de estados, um por quadro. As peças se sobrepõem: uma entra enquanto a anterior sai."""
    import math
    ini,ABRE,JUNTO=2.8,1.9,.36; t0=ini+ABRE; pc=[]
    for p in ORDEM: d=LONGAS.get(p,1.2); pc.append((t0,d)); t0+=d-JUNTO
    mesa0=t0-.05; monta0=mesa0+3.2; fim0=monta0+2.0; total=fim0+1.0; q=[]
    def cap(t,s,d):
        k=(t-s)/d; e,f=.45/d,1-.5/d
        return 0 if k<=0 else .56*su(k/e) if k<e else .56+.1*(k-e)/(f-e) if k<f else min(1,.66+.34*su((k-f)/(1-f)))
    for n in range(round(total*FPS)):
        t=n/FPS; k=t/ini; a=min(1,max(0,(t-ini)/ABRE)); c=[cap(t,s,d) for s,d in pc]; tit,onde='','meio'
        if t<ini: tit='Como é um computador por dentro'
        elif t<pc[0][0]: tit,onde=('São onze peças' if a>.35 else ''),'alto'
        elif t<mesa0+.35: tit=next((p for p,(s,d) in reversed(list(zip(ORDEM,pc))) if s+.2<=t<s+d-.1),'')
        elif t<monta0: tit,onde=('Tudo em cima da mesa' if t>mesa0+.6 else ''),'mesa'
        so=min(k,1)*2*math.pi
        q.append(dict(abertura=0,abrir=0 if t<ini else .76*su(a)+(.24*su((t-pc[0][0])/.5) if t>pc[0][0] else 0),mesa=min(1,max(0,(t-mesa0)/1.7)),montar=min(1,max(0,(t-monta0)/2.0)),fim=su((t-fim0)/.8) if t>fim0 else 0,cap=c,t=tit,onde=onde,
            dx=.67+.13*math.sin(so)*(k<1)+(.5-.67)*su(a),dy=.5-.2*math.sin(so+.9)*(k<1)+.2*math.sin(.9)*(k<1)))
    return q
POR="""e=>{const p=window.pc; for(const o of [p.alvo,p.S]){o.abertura=e.abertura;o.abrir=e.abrir;o.mesa=e.mesa;o.montar=e.montar;o.fim=e.fim;o.caminho=0;e.cap.forEach((c,i)=>o.cap[i]=c)}
 Object.assign(p.dedo,{usado:true,x:e.dx,y:e.dy,sx:e.dx,sy:e.dy,giro:0,tomba:0,sg:0,st:0}); p.sujar();
 const t=document.querySelector('#tit'), n=e.t&&document.getElementById(e.t); t.textContent=n?n.querySelector('h2').textContent:e.t; t.dataset.onde=e.onde;
 return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}"""
CSS="""header,main,#linhas,#rota{visibility:hidden!important}main *{visibility:hidden!important}
#tit{position:fixed;z-index:99;left:48px;top:50%;transform:translateY(-50%);width:500px;margin:0;font:800 58px/1.02 Anybody;font-stretch:125%;color:#14181a;letter-spacing:-.01em}
#tit[data-onde=alto]{top:44px;transform:none;width:900px;font-size:50px}#tit[data-onde=mesa]{top:26px;transform:none;width:900px;font-size:44px}
.noite #tit{color:#eef2f2}"""
def abrir(p,V,esc=1):
    n=p.chromium.launch(channel='chrome',args=['--use-angle=metal','--enable-gpu']); g=n.new_page(viewport={'width':1280,'height':720},device_scale_factor=esc); g.goto((V/'cena.html').as_uri()); g.wait_for_function('window.pc&&window.pc.dedo'); g.wait_for_timeout(1200)
    g.add_style_tag(content=CSS); g.evaluate("document.body.insertAdjacentHTML('beforeend','<p id=tit></p>')"); g.wait_for_timeout(200); return n,g
def fatia(a):
    k,m,V=a; q=roteiro()
    with sync_playwright() as p:
        n,g=abrir(p,V)
        for i in range(len(q)*k//m,len(q)*(k+1)//m):
            g.evaluate(POR,q[i]); g.screenshot(path=str(V/f'quadros/{i:04d}.jpg'),type='jpeg',quality=96)
        n.close()
def raio(V):
    with sync_playwright() as p:
        n,g=abrir(p,V,1.5); g.evaluate("()=>{const c=pc.cam,f=c.setViewOffset.bind(c);c.setViewOffset=(w,h,x,y,a,b)=>f(w,h,0,0,a,b)}")
        e=dict(abertura=0,abrir=0,mesa=0,montar=0,fim=0,cap=[0]*11,t='',onde='meio',dx=.5,dy=.5)
        for nome,r in (('fechado',1),('aberto',99999)):
            if nome=='fechado': g.evaluate("()=>Object.defineProperty(RX.uLigado,'value',{configurable:true,get:()=>0,set(){}})")
            else: g.evaluate("()=>Object.defineProperty(RX.uLigado,'value',{configurable:true,get:()=>1,set(){}})")
            g.evaluate(f"()=>Object.defineProperty(RX.uRaio,'value',{{configurable:true,get:()=>{r},set(){{}}}})"); g.evaluate(POR,e); g.wait_for_timeout(200); g.evaluate(POR,e); g.screenshot(path=str(V/f'{nome}.png'))
        n.close()
def slides(a):
    V,B=a
    with sync_playwright() as p:
        n=p.chromium.launch(channel='chrome'); g=n.new_page(viewport={'width':1600,'height':900},device_scale_factor=1.5); u=(B/'apresentacao-deck/docs/exemplo.html').as_uri(); g.goto(u)
        g.evaluate("document.fonts.ready")
        for i in range(4): g.wait_for_timeout(1500); g.screenshot(path=str(V/f'slide{i+1}.png')); g.keyboard.press('ArrowRight')
        n.close()
def main():
    import imageio_ffmpeg
    from PIL import Image
    B=pathlib.Path(sys.argv[1]).resolve(); img=SITE/'img'; (SITE/'video').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as pasta:
        V=pathlib.Path(pasta); (V/'quadros').mkdir()
        # expõe a lente da página, para tirar uma foto sem ela e outra com ela cobrindo tudo
        cena,n=re.subn(r'=\s*\{uPonto:','=window.RX={uPonto:',(B/'front-autoral/exemplos/por-dentro-do-computador/index.html').read_text(encoding='utf-8'))
        if n!=1: raise SystemExit(f'a página do computador mudou: achei a lente {n} vezes')
        (V/'cena.html').write_text(cena,encoding='utf-8')
        with ProcessPoolExecutor(4) as x:
            for f in [x.submit(fatia,(k,3,V)) for k in range(3)]+[x.submit(raio,V),x.submit(slides,(V,B))]: f.result()
        q=sorted((V/'quadros').glob('*.jpg')); assert len(q)==len(roteiro()),len(q)
        comeco=Image.open(q[0]).convert('RGB'); comeco.save(img/'pc-video.webp',quality=84,method=6)
        for k,f in enumerate(q[-EMENDA:],1): Image.blend(Image.open(f).convert('RGB'),comeco,k/(EMENDA+1)).save(f,quality=96)  # o fim se dissolve no começo
        cor=[y for o in ('-colorspace','-color_primaries','-color_trc') for y in (o,'bt709')]
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-loglevel','error','-framerate',str(FPS),'-i',str(V/'quadros/%04d.jpg'),'-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-color_range','tv',*cor,
                        '-c:v','libx264','-preset','veryslow','-crf','26','-an','-movflags','+faststart',str(SITE/'video/computador.mp4')],check=True)
        for a in ('fechado','aberto'): Image.open(V/f'{a}.png').convert('RGB').resize((1600,900),Image.LANCZOS).save(img/f'pc-{a}.webp',quality=84,method=6)
        for i in range(1,5):
            s=Image.open(V/f'slide{i}.png').convert('RGB'); s.save(img/f'deck-{i}.webp',quality=86,method=6); s.resize((1200,675),Image.LANCZOS).save(img/f'deck-{i}-m.webp',quality=86,method=6)
    print(len(q),'quadros,',round(len(q)/FPS,1),'s')


if __name__=='__main__':
    main()
