# luca-neves.github.io

Site pessoal de Luca Neves, analista de dados e IA. HTML, CSS e JavaScript sem build: abra `index.html` com dois cliques.

As três demonstrações fazem a conta no navegador, com dados públicos do TSE, do IBGE, do CERT.br e da Corporación Favorita.

| Para | Comando |
|---|---|
| Conferir o site no Chrome | `python -X utf8 testes/conferir.py` |
| Provar que a conferência pega erro | `python -X utf8 testes/conferir.py --sabotar` |
| Refazer a imagem de compartilhamento | `python -X utf8 preparar/gerar_pecas.py` |

`dados/` sai de `preparar/gerar_dados.py`, que lê os projetos de origem.
