// Encaixe procura × vitrine: mesmo tipo de máquina, marca/série compatível e mesmo tamanho (discos/linhas) quando os dois informam.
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
    if (n.marcas.length && !n.marcas.some(m => a.marcas.includes(m))) return 0;
    if (n.series.length && a.series.length && !n.series.some(s => a.series.includes(s))) return 0;
  }
  let p = 1 + (cruza(n.nums, a.nums) ? 3 : 0) + (n.discos.size && a.discos.size ? 2 : 0) + (n.linhas.size && a.linhas.size ? 2 : 0);
  const marca = limpa(neg.marca).trim();
  if (marca && a.t.includes(marca)) p += 1;
  return p;
}
