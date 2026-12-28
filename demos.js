// Demonstrações dos três projetos, matriz de skills e imagens ampliadas. Dados em dados/*.js (preparar/gerar_dados.py).
const $ = s => document.querySelector(s), nf = n => Math.round(n).toLocaleString("pt-BR");
const pc = (n, c = 1) => n.toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }) + "%";
const COR = { tinta: "#14262F", mag: "#A3125B", raso: "#B4D6E2", fio: "#B9D0D9", sobra: "#C9A53C", cinza: "#A9BDC6", bruma: "#48626E" };
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov"];

/** Botões em que só um fica marcado. */
function opcoes(alvo, nomes, inicial, aoEscolher) {
  const el = $(alvo);
  el.innerHTML = nomes.map((n, i) => `<button type="button" data-i="${i}" aria-pressed="${i === inicial}">${n}</button>`).join("");
  el.onclick = e => { const b = e.target.closest("button"); if (!b) return; marcar(el, +b.dataset.i); aoEscolher(+b.dataset.i); };
  return i => marcar(el, i);
}
const marcar = (el, i) => el.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.i === i));
/** Escala com topo redondo e quatro linhas. */
function degraus(max) { const p = 10 ** Math.floor(Math.log10(max / 4)); const d = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k * 4 >= max); return [0, 1, 2, 3, 4].map(k => k * d).filter((v, i, a) => i === 0 || a[i - 1] < max); }

// ---------- Previsão: o custo escolhe o ponto da faixa ----------
let secao = 0;
const NIVEIS = [.5, .7, .8, .9, .95]; // P50, P70, P80, P90, P95 na ordem gravada
function pedidoNoNivel(dia, q) {
  const v = dia.slice(3); let k = 0; while (k < 3 && q > NIVEIS[k + 1]) k++;
  const t = Math.min(1, Math.max(0, (q - NIVEIS[k]) / (NIVEIS[k + 1] - NIVEIS[k])));
  return v[k] + (v[k + 1] - v[k]) * t;
}
function custoDe(dias, pedir, razao) {
  let falta = 0, sobra = 0; dias.forEach(d => { const dif = pedir(d) - d[1]; dif < 0 ? falta -= dif : sobra += dif; });
  return { falta, sobra, custo: falta * razao + sobra };
}
function desenharPrevisao() {
  const s = PREVISAO[secao], r = +$("#razao").value, q = r / (1 + r), pedir = d => pedidoNoNivel(d, q);
  const el = $("#grafPrevisao"), W = el.clientWidth, H = W < 600 ? 270 : 330, e = 52, b = 28;
  const max = Math.max(...s.dias.flatMap(d => [d[1], d[7], pedir(d)])), g = degraus(max), Y = v => H - b - v / g.at(-1) * (H - b - 10), passo = (W - e) / 14, larg = passo * .62;
  let o = g.map(v => `<line x1="${e}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COR.fio}"/><text x="${e - 8}" y="${Y(v) + 5}" text-anchor="end">${nf(v)}</text>`).join("");
  s.dias.forEach((d, i) => {
    const x = e + passo * i + (passo - larg) / 2, m = x + larg / 2, p = pedir(d), falta = p < d[1];
    o += `<rect x="${x}" width="${larg}" y="${Y(d[7])}" height="${Math.max(2, Y(d[3]) - Y(d[7]))}" fill="${COR.raso}"/>
      <rect x="${m - 3}" width="6" y="${Y(Math.max(p, d[1]))}" height="${Math.abs(Y(p) - Y(d[1]))}" fill="${falta ? COR.mag : COR.sobra}"/>
      <line x1="${x}" x2="${x + larg}" y1="${Y(p)}" y2="${Y(p)}" stroke="${COR.tinta}" stroke-width="3"/><circle cx="${m}" cy="${Y(d[1])}" r="4.5" fill="${COR.tinta}"/>`;
    if (W >= 600 || i % 3 === 0) o += `<text x="${m}" y="${H - 6}" text-anchor="middle">${d[0].slice(8)}/${d[0].slice(5, 7)}</text>`;
  });
  const c = custoDe(s.dias, pedir, r), antes = custoDe(s.dias, d => d[2], r), dif = 100 * (c.custo / antes.custo - 1);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Pedido e venda real de ${s.nome} em 14 dias">${o}</svg>`;
  $("#rotuloRazao").textContent = r === 1 ? "Faltar uma unidade custa o mesmo que sobrar" : `Faltar uma unidade custa ${r.toLocaleString("pt-BR")} vezes o que custa sobrar`;
  $("#lerPrevisao").innerHTML = `Em 14 dias faltam ${nf(c.falta)} unidades e sobram ${nf(c.sobra)}. O custo dos erros fica <b>${pc(Math.abs(dif), 0)} ${dif <= 0 ? "menor" : "maior"}</b> que pedindo pela média sazonal.`;
}
opcoes("#secoes", PREVISAO.map(s => s.nome), 0, i => { secao = i; $("#razao").value = (PREVISAO[i].faltar / PREVISAO[i].sobrar).toFixed(1); desenharPrevisao(); });
$("#razao").value = (PREVISAO[0].faltar / PREVISAO[0].sobrar).toFixed(1);
$("#razao").oninput = desenharPrevisao;

// ---------- Radar: a mesma série, por tipo ----------
let tipo = 0, mes = 10;
function desenharRadar() {
  const el = $("#grafRadar"), W = el.clientWidth, H = W < 600 ? 290 : 380, e = 68, dir = 52, b = 34, anos = Object.keys(CERTBR.anos);
  const serie = a => CERTBR.anos[a].map(m => m[tipo]), g = degraus(Math.max(...anos.flatMap(serie)));
  const X = i => e + (W - e - dir) * i / 10, Y = v => H - b - v / g.at(-1) * (H - b - 10);
  let o = g.map(v => `<line x1="${e}" x2="${W - dir}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COR.fio}"/><text x="${e - 8}" y="${Y(v) + 5}" text-anchor="end">${nf(v)}</text>`).join("");
  o += MESES.map((m, i) => W < 600 && i % 2 ? "" : `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${m}</text>`).join("");
  o += `<line x1="${X(mes)}" x2="${X(mes)}" y1="10" y2="${H - b}" stroke="${COR.tinta}" stroke-dasharray="2 4"/>`;
  anos.forEach(a => { const cor = a === "2026" ? COR.mag : a === "2025" ? COR.tinta : COR.cinza;
    o += `<polyline points="${serie(a).map((v, i) => `${X(i)},${Y(v)}`).join(" ")}" fill="none" stroke="${cor}" stroke-width="${a >= "2025" ? 3 : 1.25}" stroke-linejoin="round"/>`; });
  let y25 = Y(serie("2025")[10]), y26 = Y(serie("2026")[10]); if (Math.abs(y25 - y26) < 18) { const m = (y25 + y26) / 2, s = y26 <= y25 ? 1 : -1; y26 = m - 9 * s; y25 = m + 9 * s; }
  const chao = H - b - 8, desce = Math.max(0, Math.max(y25, y26) - chao); y25 -= desce; y26 -= desce;
  o += `<text x="${W - dir + 9}" y="${y26 + 5}" style="fill:${COR.mag};font-weight:700">2026</text><text x="${W - dir + 9}" y="${y25 + 5}" style="fill:${COR.tinta};font-weight:700">2025</text>`;
  o += ["2025", "2026"].map(a => `<circle cx="${X(mes)}" cy="${Y(serie(a)[mes])}" r="5" fill="${a === "2026" ? COR.mag : COR.tinta}"/>`).join("");
  // pico antigo que achata o resto ganha o nome do ano, para ninguém achar que é defeito
  const antigos = anos.filter(a => a < "2025").flatMap(a => serie(a).map((v, i) => [v, i, a])).sort((x, y) => y[0] - x[0])[0];
  if (antigos[0] > 1.5 * Math.max(...serie("2025"), ...serie("2026"))) o += `<text x="${X(antigos[1]) + (antigos[1] > 7 ? -10 : 10)}" y="${Y(antigos[0]) + 5}" text-anchor="${antigos[1] > 7 ? "end" : "start"}">${MESES[antigos[1]]}. ${antigos[2]}${W < 600 ? "" : ", " + nf(antigos[0])}</text>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Notificações por mês, ${CERTBR.tipos[tipo]}, 2019 a 2026">${o}</svg>`;
  el.firstChild.onpointermove = el.firstChild.onpointerdown = ev => { const i = Math.max(0, Math.min(10, Math.round((ev.clientX - el.getBoundingClientRect().left - e) / (W - e - dir) * 10))); if (i !== mes) { mes = i; desenharRadar(); } };
  const soma = a => serie(a).reduce((x, y) => x + y, 0), a = soma("2026"), c = soma("2025"), v = 100 * (a / c - 1);
  $("#lerRadar").innerHTML = `Em ${MESES[mes]}., ${nf(serie("2026")[mes])} notificações em 2026 e ${nf(serie("2025")[mes])} em 2025. De janeiro a novembro, <b>${v >= 200 ? `${(a / c).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vezes o total` : `${pc(Math.abs(v), 0)} ${v >= 0 ? "acima" : "abaixo"}`}</b> de 2025. Em cinza, 2019 a 2024.`;
}
opcoes("#tipos", CERTBR.tipos, 0, i => { tipo = i; desenharRadar(); });

// ---------- Atlas: uma cidade de perto ----------
const ATALHOS = ["Niterói", "Rio de Janeiro", "Campos dos Goytacazes", "Petrópolis"];
let cidade = RJ.municipios.indexOf("Niterói"), marcarAtalho;
function desenharCidade() {
  const el = $("#grafCidade"), W = el.clientWidth, H = Math.round(W * .74), aneis = RJ.poligonos.filter(p => p[0] === cidade).map(p => p[1]), pts = RJ.pontos.filter(p => p[3] === cidade);
  const xs = aneis.flat().map(p => p[0]), ys = aneis.flat().map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.cos(.39);
  const esc = Math.min((W - 40) / ((x1 - x0) * k), (H - 40) / (y1 - y0)), X = v => W / 2 + (v - (x0 + x1) / 2) * k * esc, Y = v => H / 2 - (v - (y0 + y1) / 2) * esc;
  const d = lista => lista.map(a => "M" + a.map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join("L") + "Z").join(""), f = pts.length > 500 ? .034 : .062;
  const vizinhas = RJ.poligonos.filter(([i, a]) => i !== cidade && a.some(p => X(p[0]) > 0 && X(p[0]) < W && Y(p[1]) > 0 && Y(p[1]) < H)).map(p => p[1]);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" style="overflow:hidden" role="img" aria-label="Locais de votação de ${RJ.municipios[cidade]}">
    <path d="${d(vizinhas)}" fill="#F3EBCB" stroke="#fff"/><path d="${d(aneis)}" fill="#EFD98F" stroke="${COR.tinta}" stroke-width="1.5"/>
    ${pts.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${Math.max(1.3, Math.sqrt(p[2]) * f).toFixed(1)}" fill="${COR.tinta}" fill-opacity=".72"/>`).join("")}</svg>`;
  const [aptos, faltaram, lula, flavio] = RJ.cidades[cidade];
  const nums = [["Eleitores aptos", nf(aptos)], [pts.length === 1 ? "Local de votação" : "Locais de votação", nf(pts.length)], ["Faltaram no 2º turno", pc(100 * faltaram / aptos)], ["Lula, votos válidos no 2º turno", pc(lula)], ["Flávio Bolsonaro, votos válidos no 2º turno", pc(flavio)]];
  $("#numCidade").innerHTML = nums.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("");
  $("#cidade").value = cidade; marcarAtalho(ATALHOS.indexOf(RJ.municipios[cidade]));
}
window.abrirCidade = i => { cidade = i; desenharCidade(); };
$("#cidade").innerHTML = RJ.municipios.map((m, i) => `<option value="${i}">${m}</option>`).join("");
$("#cidade").onchange = e => abrirCidade(+e.target.value);
marcarAtalho = opcoes("#atalhos", ATALHOS.map(n => n.replace(" dos Goytacazes", "")), 0, i => abrirCidade(RJ.municipios.indexOf(ATALHOS[i])));

// ---------- skills: onde cada uma foi usada ----------
const ONDE = { alvorada: "Grupo Alvorada", xp: "InvestSmart XP", previsao: "Previsão", radar: "Radar", atlas: "Atlas Eleitoral", pergunte: "Pergunte ao Atlas", falco: "Falco", petshop: "Bicho & Cia", vertice: "Vértice", cross: "Oferta na espera", internacoes: "Internações", torre: "Torre de entregas", mercado: "Supermercado", carga: "Carga elétrica", leis: "Projetos de lei", merenda: "Preço da merenda", mentat: "Mentat" };
const SKILLS = [
  ["Agentes de IA no trabalho", "Claude Code, Codex, Gemini", "alvorada xp mentat atlas pergunte previsao radar falco petshop vertice cross internacoes torre mercado carga leis merenda"],
  ["Produto com IA", "avaliação de LLM, MCP", "pergunte mentat leis"],
  ["SQL", "DuckDB, PostgreSQL, Redshift", "alvorada xp atlas pergunte previsao radar vertice petshop cross internacoes torre mercado leis merenda"],
  ["Python", "pandas, NumPy", "alvorada xp atlas pergunte previsao radar vertice petshop cross internacoes torre mercado carga leis merenda"],
  ["Painéis", "ECharts, Plotly, JavaScript", "alvorada xp atlas previsao radar vertice falco petshop internacoes torre mercado carga leis merenda"],
  ["Power BI e DAX", "medidas, modelo estrela", "xp vertice internacoes"],
  ["Databricks", "PySpark, painel e rotina como código", "torre"],
  ["Modelagem e qualidade", "dimensional, dbt, Pydantic", "alvorada xp atlas previsao radar vertice cross internacoes torre carga leis merenda"],
  ["Rotina orquestrada", "Dagster, Databricks Jobs", "torre merenda"],
  ["Estatística e teste A/B", "CUPED, bootstrap", "alvorada xp previsao vertice cross carga leis"],
  ["Machine learning", "LightGBM, PyTorch, previsão com faixa", "alvorada previsao carga leis"],
  ["Modelo em operação", "FastAPI, Docker, vigilância", "carga"],
  ["APIs e coleta", "FastAPI, Microsoft Graph", "alvorada xp carga leis merenda"],
  ["React e TypeScript", "Vite, Electron, MapLibre", "atlas pergunte radar falco petshop mentat"],
  ["Testes automatizados", "pytest, Playwright", "alvorada atlas pergunte previsao radar vertice falco petshop mentat cross internacoes torre mercado carga leis merenda"],
].map(([nome, det, em]) => ({ nome, det, em: em.split(" ") }));
const AREAS = { "Todas": null, "Análise e BI": ["SQL", "Painéis", "Power BI e DAX", "Python", "Estatística e teste A/B"], "Ciência de dados": ["Machine learning", "Modelo em operação", "Estatística e teste A/B", "Python", "SQL"],
  "Engenharia de dados": ["Modelagem e qualidade", "Databricks", "SQL", "Python", "APIs e coleta", "Testes automatizados"], "IA aplicada": ["Agentes de IA no trabalho", "Produto com IA", "APIs e coleta", "Python", "React e TypeScript", "Testes automatizados"] };
function desenharSkills(v) {
  const alvo = Object.values(AREAS)[v], classe = s => !alvo ? "" : alvo.includes(s.nome) ? "dentro" : "fora";
  const linhas = alvo ? [...SKILLS].sort((a, b) => (alvo.indexOf(a.nome) + 99) % 99 - (alvo.indexOf(b.nome) + 99) % 99) : SKILLS;
  $("#matriz").innerHTML = `<thead><tr><th scope="col">Competência</th>${Object.values(ONDE).map(n => `<th scope="col"><span>${n}</span></th>`).join("")}</tr></thead><tbody>` + linhas.map(s =>
    `<tr class="${classe(s)}"><th scope="row">${s.nome}<span>${s.det}</span></th>${Object.keys(ONDE).map(o => `<td>${s.em.includes(o) ? `<i role="img" aria-label="usei"></i>` : ""}</td>`).join("")}</tr>`).join("") + "</tbody>";
  $("#listaSkills").innerHTML = linhas.map(s => `<div class="${classe(s)}"><h3>${s.nome}</h3><p class="ficha">${s.det}</p><p>${s.em.map(o => ONDE[o]).join(", ")}</p></div>`).join("");
}
opcoes("#areas", Object.keys(AREAS), 0, desenharSkills);
desenharSkills(0);

// ---------- Mentat: quatro telas ----------
const TELAS = [
  ["Mesa", "mentat-mesa", "Mesa do Mentat: sessões à esquerda, terminal no centro e a entrega à direita", "As sessões ficam separadas por estado: esperando você, pronta para revisar, trabalhando, parada. Dá para aprovar um pedido sem abrir o terminal dele."],
  ["Ver diff", "mentat-diff", "Diff lado a lado do que uma sessão mudou", "O que a sessão mudou em cada pedido, lado a lado, com o custo da sessão principal e de cada subagente."],
  ["Bots", "mentat-bots", "Conversa com um bot de atendimento no Mentat", "Bots com função, modelo e memória próprios. Aqui o atendente responde ao cliente e outro bot confere antes do envio."],
  ["Skills", "mentat-skills", "Aba Skills do Mentat: skills separadas por tema, cada uma com o botão de ligar", "Skills são instruções prontas que o agente segue em cada tipo de tarefa. Aqui elas ficam por tema, com o uso e o peso de cada uma, e dá para ligar e desligar."],
];
function mostrarTela(i) {
  const [, arq, alt, texto] = TELAS[i], g = $("#telaMentat img");
  g.srcset = `img/${arq}-m.webp 1200w, img/${arq}.webp 2400w`; g.src = `img/${arq}.webp`; g.alt = alt; $("#legendaMentat").textContent = texto;
}
opcoes("#telasMentat", TELAS.map(t => t[0]), 0, mostrarTela);
mostrarTela(0);

// ---------- skills para agentes: o que passa sozinho ----------
const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Anda só enquanto está na tela e a pessoa não pausou. Com movimento reduzido, espera o clique em "Rodar". */
function passaSozinho(quadro, botao, nome, anda, para) {
  let quer = !semMovimento, vista = false;
  const aplicar = () => { quer && vista ? anda() : para(); $(botao).textContent = quer ? "Pausar" : "Rodar"; $(botao).setAttribute("aria-label", `${quer ? "Pausar" : "Rodar"} ${nome}`); };
  const querer = v => { quer = v; aplicar(); };
  $(botao).onclick = () => querer(!quer);
  new IntersectionObserver(e => { vista = e.at(-1).isIntersecting; aplicar(); }, { threshold: .4 }).observe($(quadro));
  aplicar();
  return { querer, trocar: () => querer(!quer), aplicar };
}

// O computador: vídeo da desmontagem ou raio X, em que a lente revela a foto do gabinete aberto
const video = $("#desmonte"), raio = $("#raio"), lente = { x: .5, y: .5, dedo: false, pedido: 0 };
let noRaio = false;
function porLente(x, y) {
  lente.x = Math.min(1, Math.max(0, x)); lente.y = Math.min(1, Math.max(0, y));
  raio.style.setProperty("--x", 100 * lente.x + "%"); raio.style.setProperty("--y", 100 * lente.y + "%");
}
function vagar(t) { // passeia pela lateral até a pessoa pegar a lente, e volta a passear quando ela solta
  if (!lente.dedo) porLente(lente.x + (.47 + .13 * Math.cos(t / 1500) - lente.x) * .05, lente.y + (.5 + .24 * Math.sin(t / 1100) - lente.y) * .05);
  lente.pedido = requestAnimationFrame(vagar);
}
const maquina = passaSozinho("#maquina", "#pausaMaquina", "o computador", () => {
  cancelAnimationFrame(lente.pedido);
  if (noRaio) { video.pause(); lente.pedido = requestAnimationFrame(vagar); }
  else video.play().catch(e => { if (e.name === "NotAllowedError") maquina.querer(false); });  // economia de bateria no celular: fica a capa e o botão
}, () => { cancelAnimationFrame(lente.pedido); video.pause(); });
opcoes("#modosMaquina", ["Desmontagem", "Raio X"], 0, i => { noRaio = i === 1; raio.hidden = !noRaio; video.hidden = noRaio; maquina.aplicar(); });
video.onclick = maquina.trocar;
const medirLente = () => raio.style.setProperty("--r", .235 * $("#maquina").clientHeight + "px");
new ResizeObserver(medirLente).observe($("#maquina"));
raio.onpointermove = raio.onpointerdown = e => { const q = raio.getBoundingClientRect(); lente.dedo = true; porLente((e.clientX - q.left) / q.width, (e.clientY - q.top) / q.height); };
raio.onpointerleave = raio.onpointercancel = () => { lente.dedo = false; };
raio.onkeydown = e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (d) { e.preventDefault(); maquina.querer(false); porLente(lente.x + d[0] * .03, lente.y + d[1] * .05); }
};

// A apresentação: quatro slides
const slides = [...document.querySelectorAll("#deck img")];
let slide = 0, relogio = 0;
function mostrarSlide(i) { slide = i; slides.forEach((s, k) => { s.classList.toggle("foi", k < i); s.classList.toggle("agora", k === i); }); marcarSlide(i); }
const apresentacao = passaSozinho("#deck", "#pausaDeck", "a apresentação",
  () => { clearInterval(relogio); relogio = setInterval(() => mostrarSlide((slide + 1) % slides.length), 4000); }, () => clearInterval(relogio));
const marcarSlide = opcoes("#slides", slides.map((s, i) => i + 1), 0, i => { apresentacao.querer(false); mostrarSlide(i); });
mostrarSlide(0);

// ---------- skills para agentes: ouvir a vinheta e copiar o comando ----------
const vinheta = $("#vinheta"), barras = cor => `<svg viewBox="0 0 ${SOM.volume.length} 100" preserveAspectRatio="none" fill="${cor}">${SOM.volume.map((v, i) => `<rect x="${i + .15}" y="${50 - Math.max(v, 2) / 2}" width=".7" height="${Math.max(v, 2)}"/>`).join("")}</svg>`;
$("#ondas").innerHTML = barras(COR.tinta) + barras(COR.mag).replace("<svg", '<svg class="tocado"');
function andarSom() {
  const t = vinheta.currentTime, tocando = !vinheta.paused && !vinheta.ended;
  $("#ondas").style.setProperty("--p", 100 * Math.min(t / SOM.segundos, 1) + "%");
  $("#estadoSom").textContent = tocando ? "Pausar" : "Ouvir";
  $("#tempoSom").textContent = tocando || t > 0 && !vinheta.ended ? `${Math.floor(t)} de ${SOM.segundos} s` : `${SOM.segundos} s`;
  $("#tocar").setAttribute("aria-label", tocando ? "Pausar a vinheta" : "Ouvir a vinheta de 12 segundos");
  if (tocando) requestAnimationFrame(andarSom);
}
vinheta.onplay = vinheta.onpause = vinheta.onended = andarSom;
$("#tocar").onclick = () => vinheta.paused ? vinheta.play().catch(() => { $("#estadoSom").textContent = "O som não abriu neste navegador"; }) : vinheta.pause();
document.querySelectorAll("[data-copiar]").forEach(b => b.onclick = async () => {
  const cod = b.previousElementSibling;
  try { await navigator.clipboard.writeText(cod.textContent); b.textContent = "Copiado"; }
  catch { getSelection().selectAllChildren(cod); b.textContent = "Ctrl + C"; }  // sem permissão de copiar: deixa o texto selecionado
  setTimeout(() => { b.textContent = "Copiar"; }, 1800);
});

// ---------- imagem ampliada ----------
const caixa = $("#ampliar");
document.querySelectorAll("[data-img]").forEach(b => b.onclick = () => { const i = b.querySelector("img.agora") || b.querySelector("img"), g = caixa.querySelector("img"); g.srcset = ""; g.src = i.src; g.alt = i.alt; caixa.showModal(); });
$("#fechar").onclick = () => caixa.close();
caixa.onclick = e => { if (e.target === caixa) caixa.close(); };

const desenharTudo = () => { desenharPrevisao(); desenharRadar(); desenharCidade(); };
let larguraVista = innerWidth; addEventListener("resize", () => { if (innerWidth !== larguraVista) { larguraVista = innerWidth; desenharTudo(); } });
desenharTudo();
