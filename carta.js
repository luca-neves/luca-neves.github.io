// Os 5.030 locais de votação: montam o mapa na abertura e, em "Como eu trabalho", viram arquivo, tabela, distribuição e decisão.
const P = RJ.pontos, N = P.length, reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const porTamanho = P.map((_, i) => i).sort((a, b) => P[b][2] - P[a][2]), posto = new Uint16Array(N); porTamanho.forEach((i, k) => posto[i] = k);
const eleitores = P.reduce((s, p) => s + p[2], 0), mediana = P[porTamanho[N >> 1]][2];
const acaso = P.map((_, i) => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1);
const suave = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, lim = v => Math.max(0, Math.min(1, v));
const OESTE = -44.89, NORTE = -20.76, LARG = 3.95, ALT = 2.62, K = Math.cos(.387); // limites do estado, em graus
const pequeno = () => innerWidth <= 900;

function preparar(canvas) {
  const d = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight, cx = canvas.getContext("2d");
  canvas.width = W * d; canvas.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); return { cx, W, H, d };
}
/** Encaixa o estado na caixa; ax e ay dizem onde encostar (0 = começo, 1 = fim). */
function projecao(b, ax = .5, ay = .5) {
  const e = Math.min(b.w / (LARG * K), b.h / ALT), x = b.x + (b.w - LARG * K * e) * ax, y = b.y + (b.h - ALT * e) * ay;
  return { e, x, y, X: lon => x + (lon - OESTE) * K * e, Y: lat => y + (NORTE - lat) * e };
}
/** Terra desenhada uma vez; o raso é o contorno engrossado, como as faixas de profundidade da carta. */
function pintarTerra(tela, pr, f) {
  const c = document.createElement("canvas"); c.width = tela.W * tela.d; c.height = tela.H * tela.d;
  const t = c.getContext("2d"), por = RJ.municipios.map(() => new Path2D()), tudo = new Path2D(); t.setTransform(tela.d, 0, 0, tela.d, 0, 0); t.lineJoin = "round";
  RJ.poligonos.forEach(([i, anel]) => { const p = new Path2D(); anel.forEach((q, k) => k ? p.lineTo(pr.X(q[0]), pr.Y(q[1])) : p.moveTo(pr.X(q[0]), pr.Y(q[1]))); p.closePath(); por[i].addPath(p); tudo.addPath(p); });
  [[70 * f, "#D3E6ED"], [40 * f, "#C4DEE8"], [16 * f, "#B4D6E2"]].forEach(([l, cor]) => { t.lineWidth = l; t.strokeStyle = cor; t.stroke(tudo); });
  t.fillStyle = "#EFD98F"; t.fill(tudo); t.lineWidth = .6; t.strokeStyle = "#C9AE58"; t.stroke(tudo);
  return { c, por };
}

// ---------- abertura ----------
const carta = document.querySelector("#carta"); let A, sobre = -1, montagem = reduzido ? 1 : 0, inicio = 0;
function montarCarta() {
  const t = preparar(carta), m = pequeno(), { W, H } = t;
  const pr = m ? projecao({ x: 14, y: 64, w: W - 44, h: H * .4 }, .5, 0) : projecao({ x: W * .12, y: 78, w: W * .88 - 62, h: H - 132 }, 1, .6);
  A = { ...t, m, pr, terra: pintarTerra(t, pr, m ? .4 : 1) };
  const col = m ? 10 : 22, lin = Math.ceil(N / col); // de onde os pontos saem: o arquivo, linha a linha
  A.pts = P.map((p, i) => [W * (Math.floor(i / lin) + .3) / col, H * (i % lin) / lin, pr.X(p[0]), pr.Y(p[1])]);
  // na montagem os traços passam por trás do texto, sem riscar o nome
  const o = carta.getBoundingClientRect();
  A.textos = [...document.querySelectorAll(".abre > *, #notaCarta, header a")].map(e => e.getBoundingClientRect()).filter(b => b.width).map(b => [b.left - o.left - 40, b.top - o.top - 14, b.right - o.left + 12, b.bottom - o.top + 14]);
  desenharCarta();
}
function moldura({ cx, W, H, pr, m }) { // minutos de longitude embaixo e de latitude à direita, na posição real
  const esp = m ? 5 : 7, passo = m ? 10 : 5; cx.font = "15px 'Encode Sans'"; cx.lineWidth = 1; cx.strokeStyle = cx.fillStyle = "#14262F";
  const lonDe = x => OESTE + (x - pr.x) / (K * pr.e), latDe = y => NORTE - (y - pr.y) / pr.e, grau = (v, s) => { const min = Math.round(Math.abs(v) * 60); return `${Math.floor(min / 60)}°${String(min % 60).padStart(2, "0")}' ${s}`; };
  const bx = W - esp - .5, by = H - esp - .5;
  for (let k = Math.floor(lonDe(0) * 60 / passo); k * passo / 60 < lonDe(W); k++) { const x = pr.X(k * passo / 60), x2 = pr.X((k + 1) * passo / 60);
    if (k % 2) cx.fillRect(x, by, x2 - x, esp); if (!m && k * passo % 30 === 0 && x > 40 && x < W - 110) { cx.fillRect(x, by - 6, 1, 6); cx.fillText(grau(k * passo / 60, "O"), x + 6, by - 7); } }
  if (!m) for (let k = Math.floor(latDe(H) * 60 / passo); k * passo / 60 < latDe(0); k++) { const y = pr.Y(k * passo / 60), y2 = pr.Y((k + 1) * passo / 60);
    if (k % 2) cx.fillRect(bx, y2, esp, y - y2); if (k * passo % 30 === 0 && y > 90 && y < H - 60) { cx.fillRect(bx - 6, y, 6, 1); cx.save(); cx.translate(bx - 7, y - 6); cx.rotate(-Math.PI / 2); cx.fillText(grau(k * passo / 60, "S"), 0, 0); cx.restore(); } }
  cx.beginPath(); cx.moveTo(0, by); cx.lineTo(m ? W : bx, by); if (!m) cx.lineTo(bx, 0); cx.stroke();
}
function desenharCarta() {
  const { cx, W, H, terra, pts, m } = A, v = montagem, atras = (x, y) => A.textos.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3]); cx.globalAlpha = 1; cx.clearRect(0, 0, W, H);
  cx.globalAlpha = lim(v * 1.6 - .3); cx.drawImage(terra.c, 0, 0, W, H);
  if (sobre >= 0) { cx.fillStyle = "#FFF6D8"; cx.fill(terra.por[sobre]); cx.strokeStyle = "#A3125B"; cx.lineWidth = 2; cx.stroke(terra.por[sobre]); }
  moldura(A); cx.globalAlpha = .84; cx.fillStyle = "#14262F";
  for (let i = 0; i < N; i++) {
    const e = suave(lim(v * 1.5 - acaso[i] * .5)), [x0, y0, x1, y1] = pts[i], r = m ? 1.3 : 1 + P[i][2] / 2600, w = r + (1 - e) * (4 + P[i][2] / 260), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
    if (e < 1 && atras(x, y)) continue;
    if (sobre === P[i][3]) cx.fillStyle = "#A3125B"; cx.fillRect(x, y, w, Math.max(1, r)); if (sobre === P[i][3]) cx.fillStyle = "#14262F";
  }
}
function cidadeEm(ev) {
  const b = carta.getBoundingClientRect(), x = (ev.clientX - b.left) * A.d, y = (ev.clientY - b.top) * A.d; // isPointInPath mede em pixels do canvas
  return A.terra.por.findIndex(p => A.cx.isPointInPath(p, x, y));
}
function apontar(i) {
  if (i === sobre || montagem < 1) return; sobre = i; carta.style.cursor = i >= 0 ? "pointer" : "";
  const n = i < 0 ? 0 : P.filter(p => p[3] === i).length;
  document.querySelector("#lugar").textContent = i < 0 ? "Escolha uma cidade no mapa." : `${RJ.municipios[i]}: ${n.toLocaleString("pt-BR")} ${n === 1 ? "local" : "locais"}, ${RJ.cidades[i][0].toLocaleString("pt-BR")} eleitores.`;
  desenharCarta();
}
carta.onpointermove = e => { if (e.pointerType === "mouse") apontar(cidadeEm(e)); };
carta.onpointerleave = () => apontar(-1);
carta.onclick = e => { const i = cidadeEm(e); if (i < 0) return apontar(-1); if (pequeno() && i !== sobre) return apontar(i); abrirCidade(i); document.querySelector("#demoAtlas").scrollIntoView({ block: "center" }); };
function montarAosPoucos(agora) { inicio ||= agora; montagem = lim((agora - inicio) / 1900); desenharCarta(); if (montagem < 1) requestAnimationFrame(montarAosPoucos); }

// ---------- como eu trabalho ----------
const CURTO = { "Campos dos Goytacazes": "Campos", "São João de Meriti": "S. J. de Meriti" };
const viagem = document.querySelector("#viagem"), etapas = [...document.querySelectorAll(".etapa")], equipe = document.querySelector("#equipe");
let V, sujo = true, ultimo = -1, topo = 0;
document.querySelector("#mediana").textContent = `metade dos locais tem até ${mediana.toLocaleString("pt-BR")} eleitores, e só ${P.filter(p => p[2] > 6000).length} passam de 6 mil.`;
function escolherEquipe() {
  topo = Math.round(N * equipe.value / 100); let s = 0; for (let k = 0; k < topo; k++) s += P[porTamanho[k]][2];
  document.querySelector("#rotuloEquipe").textContent = `Equipe para ${equipe.value}% dos locais`;
  document.querySelector("#decisao").textContent = `${topo.toLocaleString("pt-BR")} locais, em magenta, reúnem ${Math.round(100 * s / eleitores)}% dos eleitores do estado.`; sujo = true;
}
equipe.oninput = escolherEquipe;
function montarViagem() {
  const t = preparar(viagem), { W, H } = t, m = pequeno(), cb = m ? { x: 20, y: 70, w: W - 40, h: H * .4 } : { x: W * .4, y: 96, w: W * .56, h: H - 160 };
  const pr = projecao(cb), mapa = P.map(p => [pr.X(p[0]), pr.Y(p[1])]);
  // arquivo bruto: cada registro é um traço, na ordem de gravação
  const cols = m ? 10 : 16, lin = Math.ceil(N / cols), cw = cb.w / cols, lh = cb.h / lin, bruto = P.map((_, i) => [cb.x + Math.floor(i / lin) * cw, cb.y + (i % lin) * lh]);
  // um bloco por município, do maior para o menor; o passo encolhe até tudo caber
  const grupos = RJ.municipios.map(nome => ({ nome, pts: [] })); P.forEach((p, i) => grupos[p[3]].pts.push(i)); grupos.sort((a, b) => b.pts.length - a.pts.length);
  let passo = Math.sqrt(cb.w * cb.h / N), tabela, rotulos, fundo;
  do {
    passo *= .97; tabela = []; rotulos = []; let x = cb.x, y = cb.y + 20, alt = 0, comNome = true;
    grupos.forEach((g, k) => {
      const lado = Math.ceil(Math.sqrt(g.pts.length * (k ? 1 : 1.7))), hh = Math.ceil(g.pts.length / lado);
      if (x + lado * passo > cb.x + cb.w) { x = cb.x; y += alt * passo; comNome = k < (m ? 0 : 12); y += comNome ? 32 : 11; alt = 0; }
      g.pts.forEach((i, j) => tabela[i] = [x + j % lado * passo, y + Math.floor(j / lado) * passo]);
      if (comNome) rotulos.push([CURTO[g.nome] || g.nome, g.pts.length, x, y - 8, lado * passo]);
      alt = Math.max(alt, hh); x += lado * passo + (m ? 6 : 14); fundo = y + alt * passo;
    });
  } while (fundo > cb.y + cb.h);
  // distribuição de eleitores por local
  const nb = 32, FAIXA = 250, cheia = new Array(nb).fill(0), lugar = []; porTamanho.forEach(i => { const b = Math.min(nb - 1, Math.floor(P[i][2] / FAIXA)); lugar[i] = [b, cheia[b]++]; });
  const bw = cb.w / nb, por = m ? 2 : 5, ph = (cb.h - 60) / Math.ceil(Math.max(...cheia) / por), base = cb.y + cb.h - 30, dist = lugar.map(([b, k]) => [cb.x + b * bw + k % por * (bw * .84 / por), base - Math.floor(k / por) * ph]);
  V = { ...t, m, cb, base, rotulos, terra: pintarTerra(t, pr, m ? .4 : .8), L: [bruto, tabela, dist, mapa], cw, lh: Math.max(1, lh * .45),
    tam: [() => 0, () => passo * .78, () => Math.max(1, Math.min(bw * .84 / por, ph) * .8), i => posto[i] < topo ? (m ? 2.6 : 2.4 + P[i][2] / 2100) : (m ? 1 : 1.4)] };
  sujo = true;
}
function progresso() { const y = scrollY - document.querySelector("#metodo").offsetTop, H = V.H; let v = 0; for (let k = 1; k < etapas.length; k++) v += lim((y - (etapas[k].offsetTop - H * .9)) / (H * .75)); return v; }
function escrever(s, x, y, a, cor = "#14262F", al = "left", tam = 17) { const c = V.cx; c.globalAlpha = a; c.font = `italic ${tam}px Newsreader`; c.fillStyle = cor; c.textAlign = al; c.fillText(s, x, y); c.textAlign = "left"; }
function desenharViagem(v) {
  const { cx, W, H, L, tam, cb, base, m } = V, k = Math.min(2, Math.floor(v)); let t = v - k; if (reduzido) t = Math.round(t);
  const de = L[k], para = L[k + 1], mag = lim((v - 2.4) / .5), bruto = k ? 0 : 1; cx.globalAlpha = 1; cx.clearRect(0, 0, W, H);
  const pm = lim((v - 2.45) * 1.8); if (pm) { cx.globalAlpha = pm; cx.drawImage(V.terra.c, 0, 0, W, H); }
  for (let passe = 0; passe < 2; passe++) {
    cx.fillStyle = passe && mag > .5 ? "#A3125B" : "#14262F"; cx.globalAlpha = passe ? .92 : .84 - .4 * mag;
    for (let i = 0; i < N; i++) {
      if ((posto[i] < topo ? 1 : 0) !== passe) continue;
      const e = suave(lim(t * 1.35 - acaso[i] * .35)), r = tam[k](i) + (tam[k + 1](i) - tam[k](i)) * e; let w = r, h = r;
      if (bruto) { w = r + V.cw * (.25 + .55 * Math.min(1, P[i][2] / 6000)) * (1 - e); h = r + V.lh * (1 - e); }
      cx.fillRect(de[i][0] + (para[i][0] - de[i][0]) * e, de[i][1] + (para[i][1] - de[i][1]) * e, Math.max(.8, w), Math.max(.8, h));
    }
  }
  const p1 = lim(1 - Math.abs(v - 1) * 4), p2 = lim(1 - Math.abs(v - 2) * 4);
  if (p1) V.rotulos.forEach(([nome, n, x, y, larg]) => { cx.font = "italic 17px Newsreader"; const s = [`${nome}, ${n.toLocaleString("pt-BR")}`, nome].find(s => cx.measureText(s).width <= larg + 8); if (s) escrever(s, x, y, p1); });
  if (p2) {
    cx.globalAlpha = p2; cx.fillStyle = "#14262F"; cx.fillRect(cb.x, base + 6, cb.w, 1);
    for (let q = 0; q <= 8; q += 2) if (!(m && q === 6)) escrever(q === 8 ? (m ? "8 mil ou mais" : "8 mil eleitores ou mais") : q ? `${q} mil` : "0", cb.x + cb.w * q / 8, base + 26, p2, undefined, q === 8 ? "right" : "left");
    const xm = cb.x + cb.w * mediana / 8000; cx.globalAlpha = p2; cx.fillStyle = "#A3125B"; cx.fillRect(xm, cb.y, 1.5, base + 6 - cb.y); escrever(`mediana, ${mediana.toLocaleString("pt-BR")}`, xm + 8, cb.y + 13, p2, "#A3125B", "left", 19);
  }
}

const cabeca = document.querySelector("#topo"), projetos = document.querySelector("#mentat");
function quadro() {
  cabeca.classList.toggle("solido", scrollY > projetos.offsetTop - 80);
  const v = progresso(); if (sujo || Math.abs(v - ultimo) > .0005) { desenharViagem(v); ultimo = v; sujo = false; }
}
let pedido = 0; const pedir = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; quadro(); }); };
let largura = innerWidth, altura = innerHeight;
addEventListener("scroll", pedir, { passive: true }); equipe.addEventListener("input", pedir);
addEventListener("resize", () => { if (innerWidth === largura && pequeno() && Math.abs(innerHeight - altura) < 140) return; largura = innerWidth; altura = innerHeight; montarCarta(); montarViagem(); pedir(); }); // no celular, a barra do navegador some e não vale remontar
montarCarta(); montarViagem(); escolherEquipe(); pedir();
document.fonts.ready.then(() => { sujo = true; desenharCarta(); pedir(); if (!reduzido) requestAnimationFrame(montarAosPoucos); });
