"""Gera a imagem que aparece ao compartilhar o link. Rodar: python -X utf8 preparar/gerar_pecas.py"""
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    c = b.new_page(viewport={"width": 1200, "height": 630}, reduced_motion="reduce")
    c.goto((SITE / "index.html").as_uri())
    c.add_style_tag(content="header,.abre .botoes,.mar,.abre p:not(.papel){display:none!important}#inicio{min-height:0!important}.abre{top:44px!important}")
    c.wait_for_timeout(700)
    c.screenshot(path=str(SITE / "img/cartao.png"))
    b.close()
