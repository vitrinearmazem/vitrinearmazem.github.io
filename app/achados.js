// Aba Agentes: o que as rotinas do Claude acharam (máquinas para demandas, garimpo, compradores) e fizeram.
import { db, esc, rs0, q, hoje, somaDias, dCurta, toast, tag, linkWa, formulario } from './lib.js?v=23';
import { recarregar, ir, tela } from './app.js?v=23';

const CATEGORIAS = ['Trator', 'Implemento', 'Acessório', 'Colheitadeira', 'Pulverizador Autopropelido', 'Veículos', 'Outro'];
const linhaInfo = a => [a.ano, a.horas && /\d/.test(a.horas) ? a.horas + (/h/i.test(a.horas) ? '' : ' h') : '', a.cidade].filter(Boolean).map(esc).join(' · ');
const alerta = a => a.alertas ? `<details style="margin-top:4px"><summary class="s" style="cursor:pointer">${/golpe/i.test(a.alertas) ? '<b style="color:var(--verm,#c0392b)">⚠️ Possível golpe</b>' : 'Alertas'}</summary><div class="s">${esc(a.alertas)}</div></details>` : '';
const botao = (id, ac, r, cls) => `<button class="bt ${cls} bt-mini" data-ach="${id}|${ac}">${r}</button>`;
const abrir = a => `<a class="bt bt-s bt-mini" href="${esc(/^https?:/.test(a.link) ? a.link : '#')}" target="_blank" rel="noopener">Ver anúncio</a>`;

const golpe = a => /golpe/i.test(a.alertas || '');
const ordem = l => l.sort((a, b) => golpe(a) - golpe(b) || (a.km ?? 9999) - (b.km ?? 9999));
const ABERTOS = ['Pesquisando', 'Sem resposta', 'Adiou'];

const cardMaquina = (a, bts) => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(a.titulo)}</div><div class="s">${linhaInfo(a)}</div>${a.status === 'ligar' ? tag('Ligar', 't-a') : ''}${a.desconto ? tag(Math.round(a.desconto) + '% abaixo', 't-g') : ''}</div><div style="text-align:right"><div class="t mono">${a.preco ? rs0(a.preco) : 'sem preço'}</div>${a.media ? `<div class="s">média ${rs0(a.media)}</div>` : ''}</div></div>${alerta(a)}<div class="bts" style="margin:8px 0 0">${abrir(a)}${bts}</div></div>`;
const cardPost = a => `<div class="card"><div class="t">${esc(a.quem || 'Sem nome')}</div><div class="s">${esc(a.titulo)}</div><div class="s">${[a.cidade, a.grupo, dCurta(a.data)].filter(Boolean).map(esc).join(' · ')}</div><div class="bts" style="margin:8px 0 0"><a class="bt bt-s bt-mini" href="${esc(/^https?:/.test(a.link) ? a.link : '#')}" target="_blank" rel="noopener">${a.grupo === 'OLX' ? 'Ver conversa' : 'Ver post'}</a>${botao(a.id, 'contato', 'Criar demanda', 'bt-p')}${botao(a.id, 'descartado', 'Descartar', 'bt-o')}</div></div>`;

// ---------- na ficha da pessoa: só o que o Vitor jogou para a demanda
export async function lerAchados(negIds) {
  if (!negIds.length) return [];
  return q(db.from('achados').select('*').eq('tipo', 'demanda').eq('status', 'serve').in('negociacao_id', negIds).order('km', { nullsFirst: false }));
}
export function blocoDemanda(lista, negId) {
  const l = lista.filter(a => a.negociacao_id === negId); if (!l.length) return '';
  return `<div class="sec">Máquinas separadas <b>${l.length}</b></div>${l.map(a => cardMaquina(a, botao(a.id, 'nao', 'Tirar', 'bt-o'))).join('')}`;
}

// ---------- aba Agentes: cada função num lugar só, nada entra na demanda sem o Vitor mandar
const FUNCOES = {
  demandas: { t: 'Máquinas para demandas', s: 'Procura na internet o que os clientes pediram', rot: 'demanda' },
  garimpo: { t: 'Garimpo', s: 'Máquinas abaixo do preço para comprar e revender', rot: 'garimpo' },
  compradores: { t: 'Compradores', s: 'Gente procurando máquina nos grupos do Facebook e na OLX', rot: 'grupos' },
  marketplace: { t: 'Marketplace', s: 'Respostas aos interessados', aviso: 'Marketplace%' },
  resumo: { t: 'Resumo da manhã', s: 'O dia de trabalho e o financeiro', aviso: 'Resumo%' },
};
const quandoFoi = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
async function lerAgentes() {
  const h = hoje();
  const [g, d, logs, avs] = await Promise.all([
    q(db.from('achados').select('*').in('tipo', ['garimpo', 'lead']).or(`status.eq.ligar,and(status.eq.novo,data.gte.${somaDias(h, -21)})`)),
    q(db.from('achados').select('*,negociacoes(numero,descricao,pessoa_id,status,pessoas!negociacoes_pessoa_id_fkey(nome))').eq('tipo', 'demanda').eq('status', 'novo').gte('data', somaDias(h, -21)).not('negociacao_id', 'is', null)),
    q(db.from('rotinas_log').select('rotina,data,status,resumo').order('data', { ascending: false }).limit(30)),
    q(db.from('avisos').select('id,titulo,mensagem,criado_em').or('titulo.ilike.Marketplace*,titulo.ilike.Resumo*').order('id', { ascending: false }).limit(40)),
  ]);
  return { garimpo: ordem(g.filter(a => a.tipo === 'garimpo')).sort((a, b) => (b.status === 'ligar') - (a.status === 'ligar')), compradores: g.filter(a => a.tipo === 'lead').sort((a, b) => b.data.localeCompare(a.data)),
    demandas: ordem(d.filter(a => ABERTOS.includes(a.negociacoes?.status))), logs, avs };
}
const avisosDe = (x, f) => x.avs.filter(a => a.titulo.toLowerCase().startsWith(FUNCOES[f].aviso.replace('%', '').toLowerCase()));
export async function telaAgentes(f, negId) {
  const x = await lerAgentes(), F = FUNCOES[f];
  let corpo = '', titulo = 'Agentes', sub = 'O que os agentes acharam e fizeram', voltar;
  if (!F) {
    corpo = Object.entries(FUNCOES).map(([k, v]) => {
      const n = x[k]?.length || 0, l = v.rot ? x.logs.find(z => z.rotina === v.rot) : null, a = v.aviso ? avisosDe(x, k)[0] : null;
      const ult = l ? `${l.status} · ${dCurta(l.data)}` : a ? `Último: ${quandoFoi(a.criado_em)}` : 'Ainda não rodou no app novo';
      return `<div class="card" data-href="#/agentes/${k}"><div class="row"><div class="f"><div class="t">${v.t}</div><div class="s">${v.s}</div><div class="s">${ult}</div></div>${n ? tag(n + ' para ver', 't-b') : ''}</div></div>`;
    }).join('');
  } else {
    titulo = F.t; sub = F.s; voltar = 'Agentes';
    if (f === 'demandas' && !negId) {
      const por = {}; x.demandas.forEach(a => { (por[a.negociacao_id] ||= { n: a.negociacoes, q: 0 }).q++; });
      corpo = Object.entries(por).sort((a, b) => b[1].n.numero - a[1].n.numero).map(([id, d]) => `<div class="card" data-href="#/agentes/demandas/${id}"><div class="row"><div class="f"><div class="t">${esc(d.n.pessoas?.nome || '')} · Nº ${d.n.numero}</div><div class="s">${esc(d.n.descricao)}</div></div>${tag(d.q, 't-b')}</div></div>`).join('');
    } else if (f === 'demandas') {
      const l = x.demandas.filter(a => a.negociacao_id === negId), n = l[0]?.negociacoes; voltar = 'Demandas';
      if (n) { titulo = `Nº ${n.numero} · ${n.pessoas?.nome || ''}`; sub = esc(n.descricao); }
      corpo = l.map(a => cardMaquina(a, botao(a.id, 'serve', 'Jogar pra demanda', 'bt-p') + botao(a.id, 'nao', 'Descartar', 'bt-o'))).join('') + (l.length > 1 ? `<button class="bt bt-o" data-ach="${negId}|limpar" style="width:100%">Descartar todas as que sobraram</button>` : '');
    } else if (f === 'garimpo') corpo = x.garimpo.map(a => cardMaquina(a, (a.status === 'ligar' ? botao(a.id, 'ligado', 'Já liguei', 'bt-p') : botao(a.id, 'ligar', 'Vou ligar', 'bt-p')) + botao(a.id, 'descartado', 'Descartar', 'bt-o'))).join('');
    else if (f === 'compradores') corpo = x.compradores.map(cardPost).join('');
    else corpo = avisosDe(x, f).slice(0, 15).map(a => `<div class="card"><div class="s">${quandoFoi(a.criado_em)}</div><div style="white-space:pre-line;margin-top:4px">${esc(a.mensagem)}</div></div>`).join('');
    corpo ||= '<div class="vazio">Nada novo por aqui.</div>';
    const l = F.rot && !negId && x.logs.find(z => z.rotina === F.rot && z.resumo && !/importado/i.test(z.resumo));
    if (l) corpo += `<details class="card"><summary class="s" style="cursor:pointer">Relatório da última busca (${dCurta(l.data)} · ${esc(l.status)})</summary><div class="s" style="white-space:pre-line;margin-top:6px">${esc(l.resumo)}</div></details>`;
  }
  const main = tela({ titulo, sub, voltar, aba: 'agentes', corpo });
  main.addEventListener('click', ev => cliqueAchado(ev, [...x.garimpo, ...x.compradores, ...x.demandas]));
}
// devolve true se o clique era de um achado
export function cliqueAchado(ev, lista) {
  const b = ev.target.closest('[data-ach]'); if (!b) return false;
  ev.preventDefault(); const [id, ac] = b.dataset.ach.split('|');
  (async () => {
    const agora = new Date().toISOString();
    if (ac === 'limpar') {
      if (!b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = 'Toque de novo para confirmar'; return; }
      await q(db.from('achados').update({ status: 'nao_serve', decidido_em: agora }).in('id', lista.filter(a => a.negociacao_id === id && a.status === 'novo').map(a => a.id)));
      toast('Lista limpa'); return ir('#/agentes/demandas');
    }
    const a = lista.find(x => x.id === id); if (!a) return;
    if (ac === 'contato') return criarDemanda(a);
    b.disabled = true;
    await q(db.from('achados').update({ status: ac === 'nao' ? 'nao_serve' : ac, decidido_em: agora }).eq('id', id));
    if (ac === 'serve') await q(db.from('eventos').insert({ negociacao_id: a.negociacao_id, pessoa_id: a.negociacoes.pessoa_id, tipo: 'encaixe', texto: `Máquina separada: ${a.titulo}${a.preco ? ' · ' + rs0(a.preco) : ''}${a.cidade ? ' · ' + a.cidade : ''}\n${a.link}`, autor: 'Vitor' }));
    toast({ serve: 'Está na demanda', nao: 'Tirado da lista', ligar: 'Fica na lista até você ligar', ligado: 'Feito', descartado: 'Descartado' }[ac]);
    if (ac === 'ligar' || location.hash.startsWith('#/pessoa')) recarregar(); else b.closest('.card').remove();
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
    const n = await q(db.from('negociacoes').insert({ pessoa_id: p.id, data: hoje(), descricao: x.descricao, categoria: x.categoria, status: 'Pesquisando', proximo_contato: hoje(), origem: 'Direto', como_conheceu: 'Outro', observacoes: `${a.grupo === 'OLX' ? 'OLX' : 'Grupo do Facebook: ' + (a.grupo || '')}\n${a.link}` }).select('id').single());
    await q(db.from('achados').update({ status: 'virou_demanda', negociacao_id: n.id, decidido_em: new Date().toISOString() }).eq('id', a.id));
    toast('Demanda criada'); setTimeout(() => ir(`#/pessoa/${p.id}?n=${n.id}`), 50);
  });
}
