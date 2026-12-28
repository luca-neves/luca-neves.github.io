"""Confere o site no Chrome: python -X utf8 testes/conferir.py [--sabotar] [--url https://...]

Refaz por fora as contas das demonstrações, mede o layout em cinco tamanhos e procura dado que não pode ir ao ar.
"""
import argparse
import json
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

EMAIL = "lucanevesbr@gmail.com"
SITE = Path(__file__).resolve().parent.parent
a = argparse.ArgumentParser()
a.add_argument("--sabotar", action="store_true")
a.add_argument("--url")
a = a.parse_args()
FALHAS = []


def ok(certo, nome, extra=""):
    print("ok   " if certo else "FALHA", nome, "" if certo else str(extra)[:400])
    if not certo:
        FALHAS.append(nome)


def dado(nome):
    s = (SITE / f"dados/{nome}.js").read_text(encoding="utf-8")
    return json.loads(s[s.index("=") + 1:-1])


def br(n, casas=0):
    return f"{n:,.{casas}f}".translate(str.maketrans(",.", ".,"))


URL = a.url or "http://site.local/index.html"


def servir(g):
    """O antivírus da máquina corta servidor local; os arquivos vão do disco para a página."""
    if not a.url:
        g.route("http://site.local/**", lambda r: r.fulfill(path=str(SITE / unquote(urlparse(r.request.url).path).lstrip("/"))))


MEDIR = """() => { const L = innerWidth, r = [];
 document.querySelectorAll('body *').forEach(e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || !e.getClientRects().length || e.matches('.pular')) return;
   const b = e.getBoundingClientRect(), n = e.tagName + '.' + e.className + ' ' + (e.textContent || '').trim().slice(0, 30);
   if (!e.closest('.rola') && !e.closest('svg:not(:has(text))') && (b.right > L + 1 || b.left < -1)) r.push('fora ' + n);
   if (!e.closest('svg') && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && s.display !== 'inline' && e.clientWidth) r.push('vaza ' + n); });
 document.querySelectorAll('.grafico svg').forEach(g => { const t = [...g.querySelectorAll('text')].map(x => [x.textContent, x.getBoundingClientRect()]);
   t.forEach(([a, p], i) => t.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 3 && q.top < p.bottom - 3) r.push('texto sobre texto: ' + a + ' x ' + b); })); });
 return r; }"""


def layout(tam):
    w, h = tam
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        g = b.new_page(viewport={"width": w, "height": h}, reduced_motion="reduce")
        servir(g)
        erros = []
        g.on("pageerror", lambda e: erros.append(str(e)))
        g.on("response", lambda r: erros.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        g.goto(URL)
        g.wait_for_selector("#grafCidade circle")
        g.evaluate("document.querySelectorAll('img').forEach(i => i.loading = 'eager')")
        try:   # pela internet a imagem demora mais que no disco; a que não chegar em 20 s é acusada abaixo
            g.wait_for_function("[...document.images].every(i => i.closest('dialog') || i.naturalWidth)", timeout=20000)
        except Exception as e:
            if type(e).__name__ != 'TimeoutError':
                raise
        g.wait_for_timeout(500)
        ruins = g.evaluate(MEDIR)
        for i in range(7):
            g.locator("#tipos button").nth(i).click()
            ruins += [f"tipo {i}: {x}" for x in g.evaluate(MEDIR) if "texto sobre" in x]
        ruins += g.evaluate("""() => { const l = document.querySelector('#grafRadar line[stroke-dasharray]'); if (!l) return ['sem linha do mês no Radar'];
          const x = l.getBoundingClientRect().left; return [...document.querySelectorAll('#grafRadar text')].filter(t => t.textContent.length > 9 && t.getBoundingClientRect().left < x && t.getBoundingClientRect().right > x).map(t => 'rótulo cruza a linha do mês: ' + t.textContent); }""")
        if w < 700 and g.evaluate("getComputedStyle(document.querySelector('.etapa>div')).backgroundColor").startswith("rgba"):
            ruins.append("texto das etapas passa por cima do desenho")
        abre, nota = g.locator(".abre").bounding_box(), g.locator("#notaCarta").bounding_box()
        if abre["y"] + abre["height"] > nota["y"] and abre["x"] + abre["width"] > nota["x"]:
            ruins.append("a nota do mapa encosta no texto da abertura")
        if abre["y"] + abre["height"] > h:
            ruins.append("a abertura não cabe na primeira tela")
        if w < 700:  # tela de computador só se lê no celular se a imagem ampliada passar da largura e rolar
            g.locator("#telaMentat").click()
            if g.evaluate("(() => { const d = document.querySelector('#ampliar'); return d.scrollWidth < 2 * d.clientWidth || document.querySelector('#fechar').getBoundingClientRect().right > innerWidth; })()"):
                ruins.append("imagem ampliada ilegível no celular")
            g.locator("#fechar").click()
        fonte = g.evaluate("document.fonts.check('700 20px \"Encode Sans\"') && document.fonts.check('italic 20px Newsreader')")
        imgs = g.evaluate("[...document.images].filter(i => i.closest('dialog') === null && !i.naturalWidth).length")
        b.close()
        return tam, ruins, erros, fonte, imgs


def contas():
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        g = b.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        servir(g)
        if a.sabotar:
            js = (SITE / "demos.js").read_text(encoding="utf-8")
            novo = js.replace("custo: falta * razao + sobra", "custo: falta + sobra * razao").replace("CERTBR.anos[a].map(m => m[tipo])", "CERTBR.anos[a].map(m => m[0])").replace("100 * faltaram / aptos", "100 * faltaram / (aptos - faltaram)")
            assert novo != js
            g.route("**/demos.js", lambda r: r.fulfill(body=novo, content_type="text/javascript"))
        g.goto(URL)
        g.wait_for_selector("#grafCidade circle")
        rj = dado("RJ")
        ok(all(abs(c[2] + c[3] - 100) < 1e-9 for c in rj["cidades"]), "Atlas: os dois percentuais somam 100,0")
        ruins = []
        niveis = [.5, .7, .8, .9, .95]
        for i, s in enumerate(dado("PREVISAO")):
            g.locator("#secoes button").nth(i).click()
            for r in (1, 2.5, 10):
                g.evaluate("v => { const e = document.querySelector('#razao'); e.value = v; e.dispatchEvent(new Event('input')); }", r)
                q, falta, sobra, bf, bs = r / (1 + r), 0, 0, 0, 0
                for _, real, base, *v in s["dias"]:
                    k = max(j for j in range(4) if niveis[j] <= q + 1e-12)
                    dif = v[k] + (v[k + 1] - v[k]) * (q - niveis[k]) / (niveis[k + 1] - niveis[k]) - real
                    falta, sobra = falta + max(-dif, 0), sobra + max(dif, 0)
                    bf, bs = bf + max(real - base, 0), bs + max(base - real, 0)
                dif = 100 * ((falta * r + sobra) / (bf * r + bs) - 1)
                txt = g.inner_text("#lerPrevisao")
                n = [int(x.replace(".", "")) for x in re.findall(r"[\d.]*\d", txt)]
                if abs(n[1] - falta) > 1 or abs(n[2] - sobra) > 1 or abs(n[3] - abs(dif)) > .51 or (abs(dif) > .5 and ("menor" in txt) != (dif <= 0)):
                    ruins.append((s["nome"], r, txt, round(falta), round(sobra), round(dif, 1)))
        ok(not ruins, "Previsão: 18 combinações batem com a conta em Python", ruins[:2])
        ruins, cert = [], dado("CERTBR")["anos"]
        for t in range(7):
            g.locator("#tipos button").nth(t).click()
            x, y = (sum(m[t] for m in cert[k]) for k in ("2026", "2025"))
            v, txt = 100 * (x / y - 1), g.inner_text("#lerRadar")
            espera = f"{br(x / y, 1)} vezes o total" if v >= 200 else f"{br(abs(v))}% {'acima' if v >= 0 else 'abaixo'}"
            if espera not in txt or br(cert["2026"][10][t]) not in txt:
                ruins.append((t, espera, txt))
        ok(not ruins, "Radar: 7 tipos batem com a soma do CERT.br", ruins[:2])
        x, y = (sum(m[0] for m in cert[k]) for k in ("2026", "2025"))
        d = sum(m[1] for m in cert["2026"]) - sum(m[1] for m in cert["2025"])
        texto = g.inner_text("#radar .texto")
        ok(x > y and 2 * d > x - y and "maior parte da alta vem da negação de serviço" in texto, "Radar: a alta vem mesmo da negação de serviço", (x, y, d))
        ruins = []
        for i, m in enumerate(rj["municipios"]):
            g.select_option("#cidade", str(i))
            aptos, falt, lula, flavio = rj["cidades"][i]
            dds = g.locator("#numCidade dd").all_inner_texts()
            if dds != [br(aptos), br(sum(q[3] == i for q in rj["pontos"])), br(100 * falt / aptos, 1) + "%", br(lula, 1) + "%", br(flavio, 1) + "%"]:
                ruins.append((m, dds))
        ok(not ruins, "Atlas: 92 cidades batem", ruins[:2])
        tam = sorted((q[2] for q in rj["pontos"]), reverse=True)
        ruins = []
        for v in (1, 10, 37, 50):
            g.evaluate("v => { const e = document.querySelector('#equipe'); e.value = v; e.dispatchEvent(new Event('input')); }", v)
            n = int(len(tam) * v / 100 + .5)
            if not g.text_content("#decisao").startswith(f"{br(n)} locais, em magenta, reúnem {100 * sum(tam[:n]) / sum(tam):.0f}%"):
                ruins.append((v, g.text_content("#decisao")))
        ok(not ruins, "Decidir: tamanho da equipe e fatia dos eleitores", ruins)
        g.evaluate("scrollTo(0, 0)")
        p0 = g.evaluate("(() => { const q = RJ.pontos.find(q => RJ.municipios[q[3]] === 'Macaé'); return [A.pr.X(q[0]), A.pr.Y(q[1])]; })()")
        g.mouse.move(*p0)
        ok("Macaé" in g.inner_text("#lugar"), "mapa da abertura reconhece a cidade sob o mouse", g.inner_text("#lugar"))
        g.mouse.click(*p0)
        g.wait_for_timeout(300)
        ok(g.locator("#cidade option:checked").inner_text() == "Macaé" and g.locator("#demoAtlas").evaluate("e => e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0"), "clique no mapa leva à cidade")
        for i, v in enumerate(("Todas", "Análise e BI", "Ciência de dados")):
            g.locator("#areas button").nth(i).click()
        ok(g.locator("#matriz tbody th").first.inner_text().startswith("Machine learning") and g.locator("#matriz tr.dentro").count() == 5, "filtro de vaga põe a skill certa em cima")
        vistas = []
        for i in range(4):
            g.locator("#telasMentat button").nth(i).click()
            g.wait_for_function("(() => { const i = document.querySelector('#telaMentat img'); return i.complete && i.naturalWidth > 0; })()")
            vistas.append((g.locator("#telaMentat img").get_attribute("src"), g.inner_text("#legendaMentat")))
        ok(len(set(vistas)) == 4, "Mentat: quatro telas, cada uma com a sua legenda", vistas)
        cols = g.locator("#matriz thead th").count() - 1
        ok(g.locator("#matriz tbody tr", has_text="Agentes de IA no trabalho").locator("i").count() == cols == 17, "IA marcada em todos os projetos e empregos")
        ok([a.get_attribute("href") for a in g.locator("#contato a").all()] == ["mailto:" + EMAIL, "https://www.linkedin.com/in/luca-neves", "https://github.com/luca-neves"] and "vaga" not in g.inner_text("#contato").lower(), "contato só com os meios de contato")
        repos = [c.inner_text().split("/")[-1] for c in g.locator("#agentes code").all()]
        ok(len(repos) == 4 and [x.get_attribute("href") for x in g.locator("#agentes .links a").all()] == ["https://github.com/luca-neves/" + r for r in repos], "skills: comando e link do mesmo repositório", repos)
        ok(g.evaluate("SOM.volume.length === 150 && SOM.segundos === 12 && document.querySelectorAll('#ondas .tocado rect').length === 150"), "vinheta: desenho do som completo")
        g.click("#tocar")
        g.wait_for_function("document.querySelector('#vinheta').currentTime > .6", timeout=8000)
        andou = g.evaluate("[parseFloat(document.querySelector('#ondas').style.getPropertyValue('--p')), Math.abs(document.querySelector('#vinheta').duration - SOM.segundos)]")
        ok(g.inner_text("#estadoSom") == "Pausar" and 3 < andou[0] < 40 and andou[1] < .2, "vinheta toca e o desenho acompanha", andou)
        g.click("#tocar")
        g.wait_for_timeout(300)   # o rótulo troca no evento de pausa, que chega depois do clique
        ok(g.evaluate("document.querySelector('#vinheta').paused") and g.inner_text("#estadoSom") == "Ouvir", "vinheta pausa")
        g.locator("#agentes [data-copiar]").first.click()
        g.wait_for_function("document.querySelector('#agentes [data-copiar]').textContent !== 'Copiar'")
        ok(g.locator("#agentes [data-copiar]").first.inner_text() in ("Copiado", "Ctrl + C"), "botão de copiar responde")
        g.locator("#outros [data-img]").nth(1).click()
        ok(g.locator("#ampliar").is_visible(), "imagem amplia")
        g.keyboard.press("Escape")
        ok(not g.locator("#ampliar").is_visible(), "Esc fecha a imagem")
        links = set(g.eval_on_selector_all("a[href^=http]", "l => l.map(e => e.href)"))
        ancoras = g.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].filter(e => !document.querySelector(e.getAttribute('href'))).length")
        ok(ancoras == 0, "links internos existem")
        b.close()
        return links


def vivos(reduzido):
    """Skills que passam sozinhas: só na tela, com pausa, e paradas quando a pessoa pede menos movimento."""
    r = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        g = b.new_page(viewport={"width": 1707, "height": 930}, reduced_motion="reduce" if reduzido else "no-preference")
        servir(g)
        g.goto(URL)
        g.wait_for_selector("#slides button")
        g.wait_for_timeout(600)
        slide, tempo = "document.querySelector('#slides [aria-pressed=true]').textContent", "document.querySelector('#desmonte').currentTime"
        alt = "document.querySelector('#agentes').getBoundingClientRect().top + scrollY"
        r.append((g.evaluate("document.querySelector('#desmonte').networkState") != 2 and g.evaluate(tempo) == 0, "vídeo não baixa nem toca fora da tela"))
        antes = g.evaluate(alt)
        g.evaluate("document.querySelectorAll('#paineis img').forEach(i => i.loading = 'eager')")
        g.wait_for_function("[...document.querySelectorAll('#paineis img')].every(i => i.naturalWidth)", timeout=20000)
        r.append((abs(g.evaluate(alt) - antes) < 2, "painéis reservam a altura antes de carregar"))
        g.evaluate("document.querySelector('#maquina').scrollIntoView({block: 'center', behavior: 'instant'})")
        if reduzido:
            g.wait_for_timeout(4800)
            r.append((g.evaluate(tempo) == 0 and g.evaluate(slide) == "1" and g.inner_text("#pausaMaquina") == g.inner_text("#pausaDeck") == "Rodar", "movimento reduzido: nada passa sem clique"))
            g.click("#pausaMaquina")
            g.wait_for_function(tempo + " > .3", timeout=15000)
            r.append((g.inner_text("#pausaMaquina") == "Pausar", "movimento reduzido: o botão roda o vídeo"))
        else:
            g.wait_for_function(tempo + " > .5", timeout=15000)
            g.wait_for_function(slide + " === '2'", timeout=6000)
            r.append((True, "vídeo e slides passam sozinhos na tela"))
            g.click("#pausaMaquina")
            t0 = g.evaluate(tempo)
            g.click("#slides button:nth-child(4)")
            g.wait_for_timeout(4800)
            visiveis = g.evaluate("[...document.querySelectorAll('#deck img')].filter(i => getComputedStyle(i).visibility === 'visible').map(i => i.getAttribute('src'))")
            r.append((g.evaluate(tempo) == t0 and visiveis == ["img/deck-4.webp"] and g.inner_text("#pausaDeck") == "Rodar", f"pausar e escolher slide seguram {visiveis}"))
            g.click("#deck")
            r.append((g.evaluate("document.querySelector('#ampliar img').src").endswith("deck-4.webp"), "slide que amplia é o que está à vista"))
            g.keyboard.press("Escape")
            g.click("#pausaMaquina")
            g.evaluate("scrollTo({top: 0, behavior: 'instant'})")
            g.wait_for_timeout(500)
            r.append((g.evaluate("document.querySelector('#desmonte').paused"), "vídeo para ao sair da tela"))
            g.evaluate("document.querySelector('#maquina').scrollIntoView({block: 'center', behavior: 'instant'})")
        g.click("#modosMaquina button:nth-child(2)")
        q = g.locator("#raio").bounding_box()
        g.mouse.move(q["x"] + q["width"] * .62, q["y"] + q["height"] * .4)
        g.wait_for_timeout(400)
        onde = g.evaluate("(() => { const a = document.querySelector('#raio i').getBoundingClientRect(), m = document.querySelector('#raio').getBoundingClientRect(); return [(a.left + a.width / 2 - m.left) / m.width, (a.top + a.height / 2 - m.top) / m.height, a.height / m.height, getComputedStyle(document.querySelector('#raio .dentro')).clipPath]; })()")
        r.append((abs(onde[0] - .62) < .01 and abs(onde[1] - .4) < .01 and abs(onde[2] - .47) < .02 and "62%" in onde[3] and "40%" in onde[3], f"raio X segue o ponteiro {onde}"))
        b.close()
    return [(c, f"{n} ({'reduzido' if reduzido else 'normal'})") for c, n in r]


def link(u):
    r = subprocess.run(["curl", "-s", "-L", "-m", "25", "-o", os.devnull, "-w", "%{http_code}", "-A", "Mozilla/5.0", u], capture_output=True, text=True)
    return u, r.stdout


with ThreadPoolExecutor(3) as ex:
    telas = [ex.submit(layout, t) for t in ((1920, 1080), (1440, 900), (1366, 768), (1024, 768), (390, 844), (360, 740))]
    passam = [ex.submit(vivos, x) for x in (False, True)]
    links = contas()
    for v in passam:
        for certo, nome in v.result():
            ok(certo, nome)
    for t in telas:
        tam, ruins, erros, fonte, imgs = t.result()
        ok(not ruins, f"layout {tam}", ruins[:5])
        ok(not erros and fonte and not imgs, f"sem erro, fontes e imagens {tam}", (erros[:3], fonte, imgs))
    for u, cod in ex.map(link, links):
        ok(cod == "200" or ("linkedin" in u and cod in ("999", "200")), f"link {u}", cod)

publicos = [f for f in SITE.rglob("*") if f.is_file() and ".git" not in f.parts and f.suffix in (".html", ".js", ".css", ".py", ".json", ".md") and f.name not in ("AGENTS.md", "TASKS.md", "conferir.py")]
textos = {f.name: f.read_text(encoding="utf-8") for f in publicos}
textos["curriculo.pdf"] = subprocess.run(["pdftotext", "-enc", "UTF-8", str(SITE / "curriculo.pdf"), "-"], capture_output=True).stdout.decode("utf-8")
ok("Luca Neves" in textos["curriculo.pdf"] and EMAIL in textos["curriculo.pdf"] and textos["curriculo.pdf"].count("\f") == 2, "currículo tem duas páginas e o e-mail público")
privados = SITE / "testes/termos-privados.txt"  # um termo por linha, fora do git
if not privados.exists():
    print("AVISO sem testes/termos-privados.txt: nomes internos não foram procurados")
termos = [re.escape(t) for t in privados.read_text(encoding="utf-8").split("\n") if t.strip()] if privados.exists() else []
proibido = re.compile("|".join([r"9\d{4}-\d{4}", r"[\w.]+@[\w.]+\.(?:br|com)\b", r"Users[/\\]", "sk-ant", "ghp_", *termos]), re.I)
ruins = {n: m.group() for n, t in textos.items() if (m := proibido.search(t.replace(EMAIL, "")))}  # só o e-mail que ele mandou publicar
ok(not ruins, "sem telefone, outro e-mail, caminho pessoal nem sistema interno", ruins)
print(f"\n{'OK' if not FALHAS else str(len(FALHAS)) + ' FALHAS'}")
raise SystemExit(bool(FALHAS))
