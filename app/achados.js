// Achados das rotinas do Claude: máquinas para as demandas, garimpo e gente procurando (grupos do Facebook).
import { db, esc, rs0, q, hoje, somaDias, dCurta, toast, tag, linkWa, formulario } from './lib.js?v=19';
import { recarregar, ir } from './app.js?v=19';

const CATEGORIAS = ['Trator', 'Implemento', 'Acessório', 'Colheitadeira', 'Pulverizador Autopropelido', 'Veículos', 'Outro'];
const linhaInfo = a => [a.ano, a.horas && /\d/.test(a.horas) ? a.horas + (/h/i.test(a.horas) ? '' : ' h') : '', a.cidade].filter(Boolean).map(esc).join(' · ');
const alerta = a => a.alertas ? `<details style="margin-top:4px"><summary class="s" style="cursor:pointer">${/golpe/i.test(a.alertas) ? '<b style="color:var(--verm,#c0392b)">⚠️ Possível golpe</b>' : 'Alertas'}</summary><div class="s">${esc(a.alertas)}</div></details>` : '';
const botao = (id, ac, r, cls) => `<button class="bt ${cls} bt-mini" data-ach="${id}|${ac}">${r}</button>`;
const abrir = a => `<a class="bt bt-s bt-mini" href="${esc(/^https?:/.test(a.link) ? a.link : '#')}" target="_blank" rel="noopener">Ver anúncio</a>`;

export function cardDemanda(a) {
  return `<div class="card"><div class="row"><div class="f"><div class="t">${esc(a.titulo)}</div><div class="s">${linhaInfo(a)}</div>${a.status === 'serve' ? tag('Serve', 't-g') : ''}</div><div class="t mono">${a.preco ? rs0(a.preco) : 'sem preço'}</div></div>${alerta(a)}<div class="bts" style="margin:8px 0 0">${abrir(a)}${a.status === 'serve' ? '' : botao(a.id, 'serve', 'Serve', 'bt-p')}${botao(a.id, 'nao', 'Não serve', 'bt-o')}</div></div>`;
}
export async function lerAchados(negIds) {
  if (!negIds.length) return [];
  return q(db.from('achados').select('*').eq('tipo', 'demanda').in('status', ['novo', 'serve']).in('negociacao_id', negIds).order('status', { ascending: false }).order('km', { nullsFirst: false }));
}
let verTodos = {};
export function blocoDemanda(lista, negId) {
  const l = lista.filter(a => a.negociacao_id === negId); if (!l.length) return '';
  const n = verTodos[negId] ? l.length : 4;
  return `<div class="sec">Máquinas achadas na internet <b>${l.length}</b></div>${l.slice(0, n).map(cardDemanda).join('')}${l.length > n ? `<button class="bt bt-o" data-ach="${negId}|todos" style="width:100%">Ver as outras ${l.length - n}</button>` : ''}`;
}
export async function lerHoje() {
  const h = hoje();
  const [g, d] = await Promise.all([
    q(db.from('achados').select('*').in('tipo', ['garimpo', 'lead']).or(`status.eq.ligar,and(status.eq.novo,data.gte.${somaDias(h, -14)})`).order('data', { ascending: false }).order('km', { nullsFirst: false })),
    q(db.from('achados').select('id,negociacao_id,negociacoes(numero,descricao,pessoa_id,status,pessoas!negociacoes_pessoa_id_fkey(nome))').eq('tipo', 'demanda').eq('status', 'novo').gte('data', somaDias(h, -14)).not('negociacao_id', 'is', null)),
  ]);
  const por = {}; d.filter(a => ['Pesquisando', 'Sem resposta', 'Adiou'].includes(a.negociacoes?.status)).forEach(a => { (por[a.negociacao_id] ||= { n: a.negociacoes, id: a.negociacao_id, q: 0 }).q++; });
  return { garimpo: g.filter(a => a.tipo === 'garimpo').sort((a, b) => (b.status === 'ligar') - (a.status === 'ligar')), leads: g.filter(a => a.tipo === 'lead'), demandas: Object.values(por).sort((a, b) => b.q - a.q) };
}
let todosG = false;
export function blocoHoje(x) {
  let o = '';
  if (x.demandas.length) o += `<div class="sec">Máquinas achadas para demandas <b>${x.demandas.length}</b></div>` + x.demandas.map(d => `<div class="card" data-href="#/pessoa/${d.n.pessoa_id}?n=${d.id}"><div class="row"><div class="f"><div class="t">${esc(d.n.pessoas?.nome || '')} · Nº ${d.n.numero}</div><div class="s">${esc(d.n.descricao)}</div></div>${tag(d.q + (d.q > 1 ? ' novas' : ' nova'), 't-g')}</div></div>`).join('');
  if (x.garimpo.length) {
    const l = todosG ? x.garimpo : x.garimpo.slice(0, 5);
    o += `<div class="sec">Garimpo <b>${x.garimpo.length}</b></div>` + l.map(a => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(a.titulo)}</div><div class="s">${linhaInfo(a)}</div>${a.status === 'ligar' ? tag('Ligar', 't-a') : ''}${a.desconto ? tag(Math.round(a.desconto) + '% abaixo', 't-g') : ''}</div><div style="text-align:right"><div class="t mono">${a.preco ? rs0(a.preco) : ''}</div>${a.media ? `<div class="s">média ${rs0(a.media)}</div>` : ''}</div></div>${alerta(a)}<div class="bts" style="margin:8px 0 0">${abrir(a)}${a.status === 'ligar' ? botao(a.id, 'ligado', 'Já liguei', 'bt-p') : botao(a.id, 'ligar', 'Vou ligar', 'bt-p')}${botao(a.id, 'descartado', 'Descartar', 'bt-o')}</div></div>`).join('') + (x.garimpo.length > l.length ? `<button class="bt bt-o" data-ach="g|todosg" style="width:100%">Ver os outros ${x.garimpo.length - l.length}</button>` : '');
  }
  if (x.leads.length) o += `<div class="sec">Procurando máquina nos grupos <b>${x.leads.length}</b></div>` + x.leads.map(a => `<div class="card"><div class="t">${esc(a.quem || 'Sem nome')}</div><div class="s">${esc(a.titulo)}</div><div class="s">${[a.cidade, a.grupo, dCurta(a.data)].filter(Boolean).map(esc).join(' · ')}</div><div class="bts" style="margin:8px 0 0"><a class="bt bt-s bt-mini" href="${esc(/^https?:/.test(a.link) ? a.link : '#')}" target="_blank" rel="noopener">Ver post</a>${botao(a.id, 'contato', 'Criar demanda', 'bt-p')}${botao(a.id, 'descartado', 'Descartar', 'bt-o')}</div></div>`).join('');
  return o;
}
// devolve true se o clique era de um achado
export function cliqueAchado(ev, lista, refaz) {
  const b = ev.target.closest('[data-ach]'); if (!b) return false;
  ev.preventDefault(); const [id, ac] = b.dataset.ach.split('|');
  (async () => {
    if (ac === 'todos') { verTodos[id] = true; return refaz(); }
    if (ac === 'todosg') { todosG = true; return refaz(); }
    const a = lista.find(x => x.id === id); if (!a) return;
    if (ac === 'contato') return criarDemanda(a);
    b.disabled = true;
    await q(db.from('achados').update({ status: ac === 'nao' ? 'nao_serve' : ac, decidido_em: new Date().toISOString() }).eq('id', id));
    if (ac === 'serve') { const n = await q(db.from('negociacoes').select('pessoa_id').eq('id', a.negociacao_id).single()); await q(db.from('eventos').insert({ negociacao_id: a.negociacao_id, pessoa_id: n.pessoa_id, tipo: 'encaixe', texto: `Serve (internet): ${a.titulo}${a.preco ? ' · ' + rs0(a.preco) : ''}${a.cidade ? ' · ' + a.cidade : ''}\n${a.link}`, autor: 'Vitor' })); }
    toast({ serve: 'Marcado: serve', nao: 'Tirado da lista', ligar: 'Fica na lista até você ligar', ligado: 'Feito', descartado: 'Descartado' }[ac]); recarregar();
  })().catch(e => { console.error(e); b.disabled = false; });
  return true;
}
function criarDemanda(a) {
  const fone = (`${a.contato || ''} ${a.titulo || ''}`.match(/\(?\d{2}\)?\s*9?\d{4}[- ]?\d{4}/) || [''])[0];
  formulario('Criar demanda', [{ k: 'nome', r: 'Nome' }, { k: 'telefone', r: 'WhatsApp (com DDD)', t: 'tel' }, { k: 'cidade', r: 'Cidade' }, { k: 'descricao', r: 'O que procura', t: 'area' }, { k: 'categoria', r: 'Categoria', t: 'select', op: ['', ...CATEGORIAS] }], { nome: a.quem, telefone: fone, cidade: a.cidade, descricao: a.titulo }, async x => {
    if (!x.nome || !x.descricao) { toast('Preencha o nome e o que procura'); throw new Error('faltou'); }
    let p = null; const d = String(x.telefone || '').replace(/\D/g, '');
    if (d.length >= 10) { const l = await q(db.from('pessoas').select('id,telefone').not('telefone', 'is', null)); p = l.find(z => String(z.telefone).replace(/\D/g, '').slice(-9) === d.slice(-9)) || null; }
    p ||= await q(db.from('pessoas').insert({ nome: x.nome, telefone: x.telefone, cidade: x.cidade, eh_cliente: true, origem: 'Direto' }).select('id').single());
    const n = await q(db.from('negociacoes').insert({ pessoa_id: p.id, data: hoje(), descricao: x.descricao, categoria: x.categoria, status: 'Pesquisando', proximo_contato: hoje(), origem: 'Direto', como_conheceu: 'Outro', observacoes: `Grupo do Facebook: ${a.grupo || ''}\n${a.link}` }).select('id').single());
    await q(db.from('achados').update({ status: 'virou_demanda', negociacao_id: n.id, decidido_em: new Date().toISOString() }).eq('id', a.id));
    toast('Demanda criada'); setTimeout(() => ir(`#/pessoa/${p.id}?n=${n.id}`), 50);
  });
}
