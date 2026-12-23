"""Junta num arquivo só os dados que o site mostra, lendo os projetos de origem.

Rodar no ambiente do Pergunte ao Atlas (tem DuckDB):
    cd C:/pergunte-ao-atlas && uv run python -X utf8 C:/site-pessoal/preparar/gerar_dados.py
"""
import json
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
sys.path.insert(0, "C:/pergunte-ao-atlas/nucleo")
import motor  # noqa: E402

SERIES = {"loja_44_bread_bakery": "Padaria", "loja_44_produce": "Hortifrúti", "loja_45_meats": "Carnes", "loja_44_dairy": "Laticínios",
          "loja_45_grocery_i": "Mercearia", "loja_45_cleaning": "Limpeza"}
TIPOS = ["Todas", "Negação de serviço", "Fraude", "Invasão", "Outros", "Varredura", "Web"]


def cidades(con):
    """Eleitores, faltas e segundo turno de presidente, na ordem de municípios do mapa."""
    linhas = con.execute("""
        with v as (select cod_ibge, max(pct) filter (numero = 13) lula, max(pct) filter (numero = 22) flavio
                   from placar_municipio where cargo = 'presidente' and turno = 2 group by 1)
        select municipio, aptos, faltaram, round(lula, 2), round(flavio, 2)
        from comparecimento join v using (cod_ibge) where cargo = 'presidente' and turno = 2""").fetchall()
    assert len(linhas) == 92 and all(abs(l[3] + l[4] - 100) < 0.02 for l in linhas)
    # uma casa, e o segundo é o que falta para 100: arredondar os dois separados dá 100,1
    return {l[0]: [l[1], l[2], round(l[3], 1), round(100 - round(l[3], 1), 1)] for l in linhas}


def aparar(anel, tolerancia=0.0004):
    """Douglas-Peucker: tira ponto que desvia menos de ~40 m da linha."""
    manter, pilha = {0, len(anel) - 1}, [(0, len(anel) - 1)]
    while pilha:
        a, b = pilha.pop()
        (xa, ya), (xb, yb) = anel[a], anel[b]
        dx, dy = xb - xa, yb - ya
        comp = (dx * dx + dy * dy) ** 0.5
        pior, onde = 0, None
        for i in range(a + 1, b):
            x, y = anel[i]
            desvio = abs(dx * (y - ya) - dy * (x - xa)) / comp if comp else ((x - xa) ** 2 + (y - ya) ** 2) ** 0.5
            if desvio > pior:
                pior, onde = desvio, i
        if pior > tolerancia:
            manter.add(onde)
            pilha += [(a, onde), (onde, b)]
    return [[round(anel[i][0], 4), round(anel[i][1], 4)] for i in sorted(manter)]


def contornos(con, municipios):
    """Malha municipal do IBGE, qualidade máxima (preparar/malha_ibge.json, baixada da API de malhas)."""
    nome = dict(con.execute("select cod_ibge, municipio from municipios").fetchall())
    saida = []
    for f in json.loads((SITE / "preparar/malha_ibge.json").read_text(encoding="utf-8"))["features"]:
        i, g = municipios.index(nome[int(f["properties"]["codarea"])]), f["geometry"]
        for poligono in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
            anel = aparar(poligono[0])
            if len(anel) > 3:
                saida.append([i, anel])
    assert {i for i, _ in saida} == set(range(92))
    return saida


def previsao():
    r = json.loads(Path("C:/previsao-reposicao/saidas/resultado_completo.json").read_text(encoding="utf-8"))
    por_id = {s["id"]: s for s in r["series_exemplo"]}
    faltam = [i for i in SERIES if i not in por_id]
    assert not faltam, (faltam, list(por_id)[:12])
    series = []
    for i, nome in SERIES.items():
        s = por_id[i]
        perfil = r["perfis_economicos"][s["perfil"]]
        pontos = [[p["data"], *(round(p[c]) for c in ("real", "baseline", "p50", "p70", "p80", "p90", "p95"))] for p in s["pontos"] if p["janela"] == "janela_3"]
        assert len(pontos) == 14
        series.append({"nome": nome, "loja": s["loja_id"], "faltar": perfil["custo_ruptura"], "sobrar": perfil["custo_excesso"], "dias": pontos})
    politicas = {}
    for f in r["financeiro_politicas"]:
        politicas.setdefault(f["politica"], {})[f["perfil"]] = f
    return series, politicas


def certbr():
    c = json.loads(Path("C:/radar-ciberataques/dados/apuracao.json").read_text(encoding="utf-8"))["cert"]
    assert all(len(m) == 11 and all(len(x) == 7 for x in m) for m in c.values())
    assert all(x[0] == sum(x[1:]) for m in c.values() for x in m), "o total do mês não é a soma dos tipos"
    return {"tipos": TIPOS, "anos": c}


if __name__ == "__main__":
    con = motor.abrir()
    rj = json.loads((SITE / "preparar/locais.json").read_text(encoding="utf-8"))  # [lon, lat, eleitores, município], do Atlas Eleitoral
    rj["poligonos"] = contornos(con, rj["municipios"])
    cid = cidades(con)
    assert set(cid) == set(rj["municipios"]), set(cid) ^ set(rj["municipios"])
    rj["cidades"] = [cid[m] for m in rj["municipios"]]
    series, politicas = previsao()
    for nome, perfis in politicas.items():
        print(nome, {k: v for k, v in list(perfis.items())[0][1].items() if "cus" in k}, list(perfis))
    saida = SITE / "dados"
    gravar = lambda n, d: (saida / f"{n}.js").write_bytes(f"window.{n}={json.dumps(d, ensure_ascii=False, separators=(chr(44), chr(58)))};".encode())  # .js abre com dois cliques, sem servidor
    print(gravar("RJ", rj), gravar("PREVISAO", series), gravar("CERTBR", certbr()))
