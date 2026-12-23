// Encaixe procura × vitrine: mesmo tipo de máquina, marca/série compatível e mesmo tamanho (discos/linhas) quando os dois informam.
// Trator: potência com no máximo 20 cv de diferença, para cima ou para baixo (regra do Vitor).
const limpa = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\bnh\b/g, 'new holland').replace(/\bmf\b/g, 'massey ferguson').replace(/\bjd\b/g, 'john deere').replace(/\bdist\b/g, 'distribuidor');
const TIPOS = [
  ['plantadeira', /plantadeira|semeadora|\bpop\b|\b2040\b|\bsupera\b/], ['pulverizador', /pulverizador|\bcondor\b/], ['atomizador', /atomizador|arbus/],
  ['subsolador', /subsolador|descompactador/], ['grade', /\bgrade\b/], ['rocadeira', /rocadeira/], ['distribuidor', /distribuidor/], ['bazuca', /bazuca|graneleir/],
  ['vagao', /vagao|misturador/], ['picador', /triturador|picador|picadeira/], ['ensiladeira', /ensiladeira|forrageira/], ['colhedora', /colhedora|colheitadeira|recolhedora/], ['arrancador', /arrancador/],
  ['terraceador', /terraceador/], ['arado', /\barado\b/], ['cultivador', /cultivador/], ['sulcador', /sulcador/], ['plaina', /plaina|lamina/], ['guincho', /guincho/],
  ['carreta', /carreta/], ['transbordo', /transbordo/], ['tanque', /tanque|churumeira/], ['gps', /\bgps\b|barra de luz/], ['monitor', /monitor/], ['sensor', /sensor/], ['caminhao', /caminhao/],
];
// características que, quando os dois lados dizem, têm que bater
const GRUPOS = [['niveladora', 'aradora', 'roma', 'intermediaria', 'laranjeira', 'pesada'], ['calcario', 'sementes', 'liquidos'], ['amendoim', 'capim', 'milho', 'cana', 'mandioca'], ['arrasto', 'central', 'canhao']];
const MARCAS = ['new holland', 'case', 'massey ferguson', 'valtra', 'john deere', 'ford', 'agrale', 'yanmar', 'ls'];
const SEM_SERIE = new Set(['a', 'de', 'ou', 'e', 'ano', 'com', 'ate', 'x']);
const faixa = (t, re) => { const r = new Set(); for (const m of t.matchAll(re)) { const a = +m[1], b = +(m[3] || m[1]); if (m[2]?.trim() === 'a') for (let i = a; i <= b; i++) r.add(i); else { r.add(a); r.add(b); } } return r; };
// potência do trator (cv): vale o "cv" escrito; sem ele, a do modelo (aproximada). Encaixe só até 20 cv de diferença.
const FOLGA_CV = 20;
const CV_MODELO = { // modelos em que o número não é a potência
  'new holland': { 7630: 103, 8030: 122, 7010: 141, 7020: 149, 7030: 168, 7040: 180, 4030: 75, 3840: 55, 4630: 63, 5030: 75, 6020: 111, 6040: 132 },
  'massey ferguson': { 235: 44, 250: 50, 255: 55, 265: 65, 275: 75, 283: 86, 290: 85, 291: 105, 292: 105, 297: 120, 299: 130, 4265: 65, 4275: 75, 4283: 85, 4290: 95, 4291: 105, 4292: 110, 4297: 120, 4299: 130 },
  valtra: { 785: 75, 885: 85 }, 'john deere': { 5403: 65, 5603: 75, 5705: 85, 6415: 106, 6615: 121, 7515: 140 },
};
function potencias(t) { // lista de faixas [de, até]
  const r = [];
  for (const m of t.matchAll(/(\d{2,3})(?: ?(?:cv|cavalos))?(?: ?(a|ate|ou|-|\/) ?(\d{2,3}))? ?(?:cv\b|cavalos)/g)) { const a = +m[1], b = +(m[3] || m[1]); r.push([Math.min(a, b), Math.max(a, b)]); }
  if (r.length) return r;
  const um = v => { if (v >= 15 && v <= 500) r.push([v, v]); };
  for (const [marca, tab] of Object.entries(CV_MODELO)) if (t.includes(marca)) for (const m of t.matchAll(/(?:\b|[a-z])(\d{3,4})(?!\d)/g)) if (tab[m[1]]) um(tab[m[1]]);
  if (r.length) return r;
  for (const m of t.matchAll(/\bt[lt]? ?\d\.(\d{2,3})\b/g)) um(+m[1]);                       // T7.240, T6.130, TL5.100
  for (const m of t.matchAll(/\b(?:tl|ts|tm|bm|bh|bl|bt|puma|farmall|maxxum|magnum) ?(\d{2,3})(?!\d|\.\d)/g)) um(+m[1]); // TS110, BH 145, Puma 140
  if (t.includes('valtra')) for (const m of t.matchAll(/\ba ?(\d{2,3})0\b/g)) um(+m[1]);        // A750, A950
  if (t.includes('john deere')) for (const m of t.matchAll(/\b[5-9](\d{3})[a-z]{0,2}\b/g)) um(+m[1]); // 5090E, 6180J
  if (!r.length) for (const m of t.matchAll(/\btrator (?:de )?(\d{2,3})\b(?! ?(?:x|h|horas|mil|\.))/g)) um(+m[1]); // "trator de 80"
  return r;
}
const cvPerto = (x, y) => x.some(([a, b]) => y.some(([c, d]) => c <= b + FOLGA_CV && d >= a - FOLGA_CV));
function ler(x) {
  const t = limpa(`${x.descricao} ${x.marca || ''}`);
  const tipo = x.categoria === 'Trator' || /\btrator\b/.test(t) ? 'trator' : (TIPOS.find(([, re]) => re.test(t)) || [])[0];
  const discos = faixa(t, /(\d{1,2})( a | ou )?(\d{1,2})? discos/g);
  if (tipo === 'grade') for (const m of t.matchAll(/\b(\d{2}) ?x ?\d{2}/g)) discos.add(+m[1]);
  return { t, tipo, discos, linhas: faixa(t, /(\d{1,2})( a | ou |\/)?(\d{1,2})? linhas/g), marcas: MARCAS.filter(m => new RegExp(`\\b${m}\\b`).test(t)),
    series: [...t.matchAll(/\b([a-z]{1,3}) ?\d/g)].map(m => m[1]).filter(s => !SEM_SERIE.has(s)), nums: new Set(t.match(/\d{3,}/g) || []) };
}
export const tipoDe = x => ler(x).tipo || 'outros';
const cruza = (a, b) => [...a].some(v => b.has(v));
export function encaixa(neg, anuncio) {
  const n = ler(neg), a = ler(anuncio);
  if (!n.tipo || n.tipo !== a.tipo) return 0;
  if (n.discos.size && a.discos.size && !cruza(n.discos, a.discos)) return 0;
  if (n.linhas.size && a.linhas.size && !cruza(n.linhas, a.linhas)) return 0;
  for (const g of GRUPOS) { const x = g.filter(w => n.t.includes(w)), y = g.filter(w => a.t.includes(w)); if (x.length && y.length && !x.some(w => y.includes(w))) return 0; }
  if (n.tipo === 'trator') {
    const pn = potencias(n.t), pa = potencias(a.t);
    if (pn.length && pa.length && !cvPerto(pn, pa)) return 0;
    if (n.marcas.length && !n.marcas.some(m => a.marcas.includes(m))) return 0;
    if (n.series.length && a.series.length && !n.series.some(s => a.series.includes(s))) return 0;
  }
  let p = 1 + (cruza(n.nums, a.nums) ? 3 : 0) + (n.discos.size && a.discos.size ? 2 : 0) + (n.linhas.size && a.linhas.size ? 2 : 0);
  const marca = limpa(neg.marca).trim();
  if (marca && a.t.includes(marca)) p += 1;
  return p;
}
