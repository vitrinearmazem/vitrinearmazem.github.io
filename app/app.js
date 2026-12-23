// App Armazém do Agro – casca, login, navegação, busca e tela Hoje.
import { encaixa } from './encaixe.js?v=30';
import { db, esc, rs, rs0, hoje, somaDias, dExtenso, dCurta, quando, diasAte, iniciais, toast, q, menu, bolinhaWa, tag, tagAcao, STATUS_ABERTOS, CANAIS, canal, ehNova, tagsOrigem, norm, abrirModal, fecharModal, formulario, SUPABASE_URL } from './lib.js?v=30';
import { telaPessoas, telaPessoa, telaDemandas } from './pessoas.js?v=30';
import { telaArmazem, telaProduto, telaVenda, telaCompra, acaoVenda, baixarConta } from './armazem.js?v=30';
import { telaVitrine, telaAnuncio } from './vitrine.js?v=30';
import { telaAgentes } from './achados.js?v=30';
import { telaAvisos, ligarAvisos, desligarAvisos, avisosLigados } from './avisos.js?v=30';
import { telaFinanceiro } from './financeiro.js?v=30';
import { formNegociacao, formPessoa, formAnuncio, formProduto, formLancamento, formVenda, formCompra, formFornecedor } from './forms.js?v=30';

const app = document.getElementById('app');
const ICONES = {
  hoje: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/><path d="M8.5 14.5l2.2 2.2 4.8-4.7"/></svg>',
  pessoas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c2.3.8 4 3 4 5.5"/></svg>',
  armazem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 10l9-6 9 6v10H3z"/><path d="M8 20v-6h8v6"/></svg>',
  vitrine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
  agentes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13v2M15 13v2M2 13v3M22 13v3"/><circle cx="12" cy="3" r="1"/></svg>',
  financeiro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></svg>',
};
const ABAS = [['hoje', 'Hoje'], ['pessoas', 'Pessoas'], ['armazem', 'Armazém'], ['vitrine', 'Vitrine'], ['financeiro', 'Financeiro'], ['agentes', 'Agentes']];

// ---------- moldura comum das telas
export function tela({ titulo, sub, voltar, busca, topoExtra = '', corpo = '', aba, fab }) {
  app.onclick = null;
  app.innerHTML = `
    <header class="topo">
      ${voltar ? `<button class="voltar" data-voltar>‹ ${esc(voltar)}</button>` : ''}
      <div class="lin"><div class="f" style="flex:1"><h1>${esc(titulo)}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      ${aba === 'hoje' ? `<button class="av" style="background:var(--azul);color:#fff;border:0;cursor:pointer" data-conta aria-label="Conta">VP</button>` : ''}</div>
      ${busca ? `<label class="busca"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a93a5" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" placeholder="${esc(busca)}" data-busca></label>` : ''}
      ${topoExtra}
    </header>
    <main class="cont">${corpo}</main>
    ${fab ? '<button class="fab" data-fab aria-label="Novo">+</button>' : ''}
    <div class="barra"><nav>${ABAS.map(([k, n]) => `<a href="#/${k}" class="${k === aba ? 'on' : ''}">${ICONES[k]}${n}</a>`).join('')}</nav></div>`;
  app.querySelector('[data-voltar]')?.addEventListener('click', () => history.length > 1 ? history.back() : (location.hash = '#/' + (aba || 'hoje')));
  if (fab) app.querySelector('[data-fab]').onclick = fab;
  app.querySelector('[data-conta]')?.addEventListener('click', menuConta);
  // links dentro de cartões clicáveis não disparam o cartão
  app.querySelectorAll('[data-pare]').forEach(a => a.addEventListener('click', e => e.stopPropagation()));
  window.scrollTo(0, 0);
  return app.querySelector('main');
}
export const ir = h => { location.hash = h; };
export const recarregar = () => rota();

// ---------- login
async function telaLogin(msg = '') {
  app.innerHTML = `<div class="login">
    <img class="logo" src="icone.svg" alt="">
    <h1>Armazém do Agro</h1><div class="sub" style="color:var(--tx2)">Entre com seu e-mail e senha</div>
    <form class="form"><label for="em">E-mail</label><input id="em" type="email" autocomplete="username" required>
    <label for="pw">Senha</label><input id="pw" type="password" autocomplete="current-password" required>
    <div class="bts" style="margin-top:18px"><button class="bt bt-p">Entrar</button></div>
    <div class="erro">${esc(msg)}</div></form></div>`;
  app.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const { error } = await db.auth.signInWithPassword({ email: app.querySelector('#em').value.trim(), password: app.querySelector('#pw').value });
    if (error) return telaLogin('E-mail ou senha não conferem.');
    rota();
  };
}
async function entrarNoCelular() {
  const c = abrirModal('Entrar no celular', '<div class="s" data-qr style="text-align:center">Gerando o código…</div>');
  try {
    const { data: { session } } = await db.auth.getSession();
    const r = await (await fetch(SUPABASE_URL + '/functions/v1/entrar-celular', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token } })).json();
    if (!r.codigo) throw new Error(r.erro);
    if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const k = window.qrcode(0, 'M'); k.addData('https://vitrinearmazem.com.br/app/#/entrar/' + r.codigo); k.make();
    c.innerHTML = `<div style="text-align:center"><p>Aponte a câmera do celular para o código e abra o link no Chrome.</p><div style="background:#fff;display:inline-block;padding:12px;border-radius:12px"><img src="${k.createDataURL(6, 0)}" alt="Código para entrar no celular" style="width:240px;height:240px;image-rendering:pixelated"></div><p class="s">Funciona uma vez só e vence em até 1 hora. Não mostre para outras pessoas.</p></div>`;
  } catch (e) { console.error(e); c.innerHTML = '<p>Não consegui gerar o código. Tente de novo.</p>'; }
}
async function menuConta() {
  const lig = await avisosLigados();
  menu('Sua conta', [
    { t: 'Ver avisos', f: () => ir('#/avisos') },
    lig ? { t: 'Desligar avisos neste aparelho', f: desligarAvisos } : { t: 'Ligar avisos neste aparelho', s: 'Notificação de interessados, ofertas novas e resumo da manhã', f: ligarAvisos },
    { t: 'Entrar no celular', s: 'Mostra um código para a câmera, sem senha', f: entrarNoCelular },
    { t: 'Trocar senha', f: trocarSenha },
    { t: 'Sair', s: 'Desconectar este aparelho', f: async () => { await db.auth.signOut(); telaLogin(); } },
  ]);
}
function trocarSenha() {
  const c = abrirModal('Trocar senha', `<form class="form"><label for="n1">Nova senha</label><input id="n1" type="password" autocomplete="new-password" minlength="8" required><label for="n2">Repita a nova senha</label><input id="n2" type="password" autocomplete="new-password" minlength="8" required><div class="erro"></div><div class="bts"><button class="bt bt-p">Salvar</button></div></form>`);
  c.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const a = c.querySelector('#n1').value, b = c.querySelector('#n2').value;
    if (a !== b) { c.querySelector('.erro').textContent = 'As senhas não são iguais.'; return; }
    const { error } = await db.auth.updateUser({ password: a });
    if (error) { c.querySelector('.erro').textContent = error.message; return; }
    fecharModal(); toast('Senha trocada');
  };
}

// ---------- botão + (o que criar)
export function menuNovo() {
  menu('Novo', [
    { t: 'Negociação', s: 'Alguém procurando uma máquina', f: () => formNegociacao({}) },
    { t: 'Pessoa', s: 'Cliente, ofertante ou parceiro', f: () => formPessoa({}) },
    { t: 'Anúncio na Vitrine', s: 'Máquina de terceiro ou particular', f: () => formAnuncio({}) },
    { t: 'Produto do Armazém', s: 'Modelo novo com código', f: () => formProduto({}) },
    { t: 'Venda', s: 'Item a item, pelo código', f: () => formVenda({}) },
    { t: 'Pedido de compra', s: 'Para estoque ou para uma venda', f: () => formCompra({}) },
    { t: 'Fornecedor', s: 'Fábrica, transportadora ou prestador', f: () => formFornecedor({}) },
    { t: 'Lançamento', s: 'Conta a pagar ou a receber', f: () => formLancamento({}) },
  ]);
}

// ---------- busca geral
async function buscaGeral(termo) {
  const s = termo.trim();
  if (s.length < 2) return '';
  const n = parseInt(s, 10), dig = s.replace(/\D/g, '');
  const [ps, ns, as, pr, vs] = await Promise.all([
    q(db.from('pessoas').select('id,nome,telefone,cidade').or(dig.length >= 4 ? `telefone.ilike.%${dig.slice(-4)}%,nome.ilike.%${s}%` : `nome.ilike.%${s}%`).limit(8)),
    q(db.from('negociacoes').select('id,numero,descricao,status,pessoa_id,pessoas!negociacoes_pessoa_id_fkey(nome)').or(isNaN(n) ? `descricao.ilike.%${s}%` : `numero.eq.${n},descricao.ilike.%${s}%`).order('data', { ascending: false }).limit(8)),
    q(db.from('anuncios').select('id,numero,descricao,marca,status,valor').or(isNaN(n) ? `descricao.ilike.%${s}%,marca.ilike.%${s}%` : `numero.eq.${n},descricao.ilike.%${s}%`).limit(8)),
    q(db.from('produtos').select('id,codigo,nome,marca').or(`codigo.ilike.%${s}%,nome.ilike.%${s}%,marca.ilike.%${s}%`).limit(8)),
    isNaN(n) ? Promise.resolve([]) : q(db.from('vendas').select('id,numero,descricao').eq('numero', n).limit(3)),
  ]);
  const bloco = (t, itens) => itens.length ? `<div class="sec">${t}</div>${itens.join('')}` : '';
  const out = bloco('Pessoas', ps.map(p => `<div class="card" data-href="#/pessoa/${p.id}"><div class="t">${esc(p.nome)}</div><div class="s">${esc(p.telefone || '')} ${esc(p.cidade || '')}</div></div>`))
    + bloco('Negociações', ns.map(x => `<div class="card" data-href="#/pessoa/${x.pessoa_id}?n=${x.id}"><div class="t">Nº ${x.numero} · ${esc(x.descricao)}</div><div class="s">${esc(x.pessoas?.nome || '')} ${tag(x.status)}</div></div>`))
    + bloco('Produtos', pr.map(p => `<div class="card" data-href="#/produto/${p.id}"><div class="row"><span class="cod">${esc(p.codigo)}</span><span class="t">${esc(p.nome)}</span></div><div class="s">${esc(p.marca)}</div></div>`))
    + bloco('Anúncios', as.map(a => `<div class="card" data-href="#/anuncio/${a.id}"><div class="t">Nº ${a.numero} · ${esc([a.marca, a.descricao].filter(Boolean).join(' '))}</div><div class="s">${rs0(a.valor)} ${tag(a.status)}</div></div>`))
    + bloco('Vendas', vs.map(v => `<div class="card" data-href="#/venda/${v.id}"><div class="t">Venda ${v.numero} · ${esc(v.descricao)}</div></div>`));
  return out || '<div class="vazio">Nada encontrado.</div>';
}
function ligarBusca(main, conteudoOriginal) {
  const inp = app.querySelector('[data-busca]');
  if (!inp) return;
  let t;
  inp.oninput = () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      if (inp.value.trim().length < 2) { main.innerHTML = conteudoOriginal(); return; }
      main.innerHTML = await buscaGeral(inp.value);
    }, 250);
  };
}

// ---------- tela Hoje

let filtroLigar = 'todas';
const privDe = a => (Array.isArray(a.anuncios_privado) ? a.anuncios_privado[0] : a.anuncios_privado) || {};
async function telaHoje() {
  const h = hoje();
  const [retornos, analise, vendasPend, contas, abertas, disp, decididos, avisosDono] = await Promise.all([
    q(db.from('negociacoes').select('id,numero,descricao,status,proximo_contato,pessoa_id,origem,como_conheceu,observacoes,parceiro_id,criado_por,visto_em,parceiro:pessoas!negociacoes_parceiro_id_fkey(nome),pessoas!negociacoes_pessoa_id_fkey(nome,telefone)').in('status', STATUS_ABERTOS).lte('proximo_contato', h).order('proximo_contato')),
    q(db.from('anuncios').select('id,numero,descricao,marca,valor,regiao,pessoas:ofertante_id(nome)').eq('status', 'Em análise').order('data')),
    q(db.from('vendas').select('id,numero,descricao,destino,recebimento,status_entrega,montagem,montagem_feita,pessoas!vendas_pessoa_id_fkey(nome)').eq('destino', 'armazem').or('recebimento.eq.A receber,status_entrega.neq.Entregue,status_entrega.is.null,and(montagem.is.true,montagem_feita.not.is.true)').order('data', { ascending: false })),
    q(db.from('lancamentos').select('id,tipo,descricao,valor,vencimento,pessoa_nome').is('pago_em', null).lte('vencimento', somaDias(h, 3)).order('vencimento')),
    q(db.from('negociacoes').select('id,numero,descricao,marca,categoria,anuncio_id,anuncios_descartados,pessoa_id,pessoas!negociacoes_pessoa_id_fkey(nome)').in('status', STATUS_ABERTOS)),
    q(db.from('anuncios').select('id,numero,descricao,marca,categoria,valor').eq('status', 'Disponível')),
    q(db.from('encaixes').select('negociacao_id,anuncio_id')),
    q(db.from('anuncios').select('id,numero,descricao,marca,valor,fotos,ano,horimetro,estado,regiao,pedido_dono,edicao_dono,pessoas:ofertante_id(nome,telefone),anuncios_privado(valor_dono,observacoes)').or('pedido_dono.not.is.null,edicao_dono.not.is.null')),
  ]);
  const pedidos = avisosDono.filter(a => a.pedido_dono), edicoes = avisosDono.filter(a => a.edicao_dono);
  // encaixes: mesmo tipo de máquina (regras em encaixe.js); some quando decidido ou descartado
  const ja = new Set(decididos.map(e => e.negociacao_id + e.anuncio_id));
  const encaixes = [];
  for (const n of abertas) {
    if (n.anuncio_id) continue;
    const desc = new Set(String(n.anuncios_descartados || '').split(/\D+/).filter(Boolean).map(Number));
    for (const a of disp) {
      if (desc.has(a.numero) || ja.has(n.id + a.id)) continue;
      const peso = encaixa(n, a);
      if (peso) encaixes.push({ n, a, peso });
    }
  }
  encaixes.sort((x, y) => y.peso - x.peso);

  const corpo = () => {
    let out = '';
    const FL = [['todas', 'Todas', () => true], ['novas', 'Novas', ehNova], ...CANAIS.map(([k, r]) => [k, r, n => canal(n) === k])].filter(([k, , f]) => k === 'todas' || retornos.some(f));
    if (!FL.some(f => f[0] === filtroLigar)) filtroLigar = 'todas';
    const ligar = retornos.filter(FL.find(f => f[0] === filtroLigar)[2]);
    out += `<div class="sec">Ligar hoje <b>${retornos.length}</b></div>`;
    if (FL.length > 2) out += `<div class="chips" style="margin-bottom:8px">${FL.map(([k, r, f]) => `<button class="chip ${k === filtroLigar ? 'on' : ''}" data-fl="${k}">${r} ${retornos.filter(f).length}</button>`).join('')}</div>`;
    out += ligar.length ? ligar.map(n => {
      const d = diasAte(n.proximo_contato);
      return `<div class="card" data-href="#/pessoa/${n.pessoa_id}?n=${n.id}"><div class="row"><div class="av">${esc(iniciais(n.pessoas?.nome))}</div><div class="f"><div class="t">${esc(n.pessoas?.nome || '—')}</div><div class="s">${esc(n.descricao)} · Nº ${n.numero}</div>${d < 0 ? tag(`Atrasado ${-d} dia${d < -1 ? 's' : ''}`, 't-v') : tag('Hoje', 't-b')}${tagsOrigem(n)}</div>${bolinhaWa(n.pessoas?.telefone)}</div></div>`;
    }).join('') : '<div class="vazio">Ninguém para ligar hoje.</div>';
    if (edicoes.length) {
      const R = { descricao: 'Descrição', ano: 'Ano', horimetro: 'Horímetro', estado: 'Estado', regiao: 'Região', recado: 'Recado' };
      out += `<div class="sec">Alterações para aprovar <b>${edicoes.length}</b></div>`;
      out += edicoes.map((a, i) => { const e = a.edicao_dono; return `<div class="card"><div class="row"><div class="f" data-href="#/anuncio/${a.id}"><div class="t">Nº ${a.numero} · ${esc([a.marca, a.descricao].filter(Boolean).join(' '))}</div><div class="s">${esc(a.pessoas?.nome || '')}${Object.entries(e.campos || {}).map(([k, v]) => `<br>${R[k] || esc(k)}: <b>${esc(v)}</b>${k !== 'recado' && a[k] ? ` (era ${esc(a[k])})` : ''}`).join('')}${e.fotos?.length ? `<br>${e.fotos.length} foto${e.fotos.length > 1 ? 's' : ''} nova${e.fotos.length > 1 ? 's' : ''}` : ''}</div></div>${bolinhaWa(a.pessoas?.telefone)}</div>${e.fotos?.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${e.fotos.map(f => `<a href="${esc(f)}" target="_blank" rel="noopener"><img src="${esc(f)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px"></a>`).join('')}</div>` : ''}<div class="bts" style="margin-bottom:0"><button class="bt bt-p" data-edi="${i}|sim">Aprovar</button><button class="bt bt-o" data-edi="${i}|nao">Recusar</button></div></div>`; }).join('');
    }
    if (pedidos.length) {
      out += `<div class="sec">Avisos dos anunciantes <b>${pedidos.length}</b></div>`;
      out += pedidos.map((a, i) => { const p = a.pedido_dono, dono = privDe(a).valor_dono; return `<div class="card"><div class="row"><div class="f" data-href="#/anuncio/${a.id}"><div class="t">Nº ${a.numero} · ${esc([a.marca, a.descricao].filter(Boolean).join(' '))}</div><div class="s">${esc(a.pessoas?.nome || '')} ${p.tipo === 'vendido' ? 'diz que <b>já vendeu</b>' : `quer <b>${rs0(p.valor)}</b>${dono ? ' (antes ' + rs0(dono) + ')' : ''} · na vitrine ${rs0(a.valor)}`}</div></div>${bolinhaWa(a.pessoas?.telefone)}</div><div class="bts" style="margin-bottom:0">${p.tipo === 'vendido' ? `<button class="bt bt-r" data-ped="${i}|baixa">Dar baixa</button><button class="bt bt-o" data-ped="${i}|manter">Ainda está à venda</button>` : `<button class="bt bt-p" data-ped="${i}|preco">Ajustar preço</button><button class="bt bt-o" data-ped="${i}|manter">Deixar como está</button>`}</div></div>`; }).join('');
    }
    if (encaixes.length) {
      out += `<div class="sec">Encaixe procura × vitrine <b>${encaixes.length}</b></div>`;
      out += encaixes.slice(0, 6).map((e, i) => `<div class="card"><div class="s" style="margin:0">${esc(e.n.pessoas?.nome || '')} procura · Nº ${e.n.numero}</div><div class="t">${esc(e.n.descricao)}</div><div class="s" style="margin-top:6px">Na vitrine: <b style="color:var(--tx)">Nº ${e.a.numero} · ${esc([e.a.marca, e.a.descricao].filter(Boolean).join(' '))} · ${rs0(e.a.valor)}</b></div><div class="bts"><button class="bt bt-p" data-serve="${i}">Serve</button><button class="bt bt-o" data-naoserve="${i}">Não serve</button></div></div>`).join('');
    }
    if (analise.length) {
      out += `<div class="sec">Vitrine em análise <b>${analise.length}</b></div>`;
      out += analise.map(a => `<div class="card" data-href="#/anuncio/${a.id}"><div class="row"><div class="f"><div class="t">${esc([a.marca, a.descricao].filter(Boolean).join(' '))}</div><div class="s">${esc(a.pessoas?.nome || '')} · ${esc(a.regiao || '')} · ${rs0(a.valor)}</div></div>${tag('Aprovar', 't-a')}</div></div>`).join('');
    }
    if (vendasPend.length) {
      out += `<div class="sec">Vendas pendentes <b>${vendasPend.length}</b></div>`;
      out += vendasPend.map(v => `<div class="card" data-href="#/venda/${v.id}"><div class="row"><div class="f"><div class="t">${esc(v.pessoas?.nome || '')} · ${esc(v.descricao)}</div><div class="s">${v.numero ? 'Venda ' + v.numero + ' · ' : ''}${v.destino === 'vitor_vip' ? 'Vitor Vip' : 'Armazém'}</div><div>${v.status_entrega !== 'Entregue' ? tagAcao(v.status_entrega || 'Entregar', 't-a', 'entregue', v.id) : ''}${v.montagem && !v.montagem_feita ? tagAcao('Montar', 't-a', 'montagem', v.id) : ''}${v.recebimento === 'A receber' ? tagAcao('A receber', 't-b', 'recebido', v.id) : ''}</div></div></div></div>`).join('');
    }
    if (contas.length) {
      out += `<div class="sec">Contas até ${dCurta(somaDias(h, 3))} <b>${contas.length}</b></div>`;
      out += contas.map(l => `<div class="card" data-baixa="${l.id}" style="cursor:pointer"><div class="row"><div class="f"><div class="t">${esc(l.descricao)}</div><div class="s">${quando(l.vencimento)}</div></div><div class="t mono ${l.tipo === 'Pagar' ? 'saida' : 'entrada'}">${l.tipo === 'Pagar' ? '−' : '+'} ${rs(l.valor)}</div><button type="button" class="bt bt-s bt-mini" style="min-height:36px">${l.tipo === 'Pagar' ? 'Pagar' : 'Receber'}</button></div></div>`).join('');
    }
    return out;
  };
  const main = tela({ titulo: 'Bom dia, Vitor'.replace('Bom dia', new Date().getHours() >= 18 ? 'Boa noite' : new Date().getHours() >= 12 ? 'Boa tarde' : 'Bom dia'), sub: dExtenso(h), busca: 'Buscar pessoa, máquina, código, telefone, nº…', aba: 'hoje', fab: menuNovo, corpo: corpo() });
  ligarBusca(main, corpo);
  const decidir = async (i, decisao) => {
    const e = encaixes[i];
    await q(db.from('encaixes').insert({ negociacao_id: e.n.id, anuncio_id: e.a.id, decisao }));
    if (decisao === 'serve') await q(db.from('eventos').insert({ negociacao_id: e.n.id, pessoa_id: e.n.pessoa_id, anuncio_id: e.a.id, tipo: 'encaixe', texto: `Serve: anúncio Nº ${e.a.numero} · ${[e.a.marca, e.a.descricao].filter(Boolean).join(' ')} (${rs0(e.a.valor)})`, autor: 'Vitor' }));
    toast(decisao === 'serve' ? 'Marcado: serve' : 'Descartado'); telaHoje();
  };
  const resolverEdicao = async (i, ac) => {
    const a = edicoes[i], up = { edicao_dono: null };
    if (ac === 'sim') {
      const { recado, ...campos } = a.edicao_dono.campos || {}; Object.assign(up, campos);
      if (a.edicao_dono.fotos?.length) up.fotos = [...(a.fotos || []), ...a.edicao_dono.fotos];
    }
    await q(db.from('anuncios').update(up).eq('id', a.id)); toast(ac === 'sim' ? 'Aprovado' : 'Recusado'); telaHoje();
  };
  const resolver = async (i, ac) => {
    const a = pedidos[i], pv = privDe(a);
    if (ac === 'manter') await q(db.from('anuncios').update({ pedido_dono: null, confirmado_em: h }).eq('id', a.id));
    if (ac === 'baixa') {
      await q(db.from('anuncios_privado').upsert({ anuncio_id: a.id, observacoes: [pv.observacoes, `Vendido pelo próprio dono (baixa em ${dCurta(h)}) – sem venda nossa.`].filter(Boolean).join(' ') }));
      await q(db.from('anuncios').update({ status: 'Vendido', pedido_dono: null }).eq('id', a.id));
    }
    if (ac === 'preco') {
      const novo = a.pedido_dono.valor, sug = pv.valor_dono && a.valor > pv.valor_dono ? novo + (a.valor - pv.valor_dono) : novo;
      return formulario('Ajustar preço', [{ k: 'valor', r: 'Preço na vitrine', t: 'money', ajuda: `Ele quer ${rs0(novo)}${sug !== novo ? '; somei a diferença que você já tinha' : ''}` }], { valor: sug }, async x => {
        await q(db.from('anuncios_privado').upsert({ anuncio_id: a.id, valor_dono: novo }));
        await q(db.from('anuncios').update({ valor: x.valor, pedido_dono: null }).eq('id', a.id)); toast('Preço ajustado'); telaHoje();
      });
    }
    toast('Feito'); telaHoje();
  };
  main.addEventListener('click', ev => {
    const ed = ev.target.closest('[data-edi]'); if (ed) { ed.disabled = true; const [i, ac] = ed.dataset.edi.split('|'); return resolverEdicao(+i, ac); }
    const pd = ev.target.closest('[data-ped]'); if (pd) { const [i, ac] = pd.dataset.ped.split('|'); return resolver(+i, ac); }
    const fl = ev.target.closest('[data-fl]'); if (fl) { filtroLigar = fl.dataset.fl; main.innerHTML = corpo(); return; }
    const s = ev.target.closest('[data-serve]'), n = ev.target.closest('[data-naoserve]');
    if (s) decidir(+s.dataset.serve, 'serve'); else if (n) decidir(+n.dataset.naoserve, 'nao_serve');
  });
}

// ---------- navegação
async function rota() {
  const cod = location.hash.match(/^#\/entrar\/([\w-]+)$/)?.[1];
  let { data: { session } } = await db.auth.getSession();
  if (cod) {
    history.replaceState(null, '', location.pathname + '#/avisos');
    if (!session) { const { data, error } = await db.auth.verifyOtp({ token_hash: cod, type: 'magiclink' }); if (error) return telaLogin('Este código já foi usado ou venceu. Gere outro no computador.'); session = data.session; }
  }
  if (!session) return telaLogin();
  const [caminho, busca] = location.hash.replace(/^#\/?/, '').split('?');
  const [p, a, b] = caminho.split('/');
  const params = new URLSearchParams(busca || '');
  try {
    if (!p || p === 'hoje') return await telaHoje();
    if (p === 'avisos') return await telaAvisos();
    if (p === 'pessoas') return a === 'demandas' ? await telaDemandas() : await telaPessoas(a);
    if (p === 'pessoa') return await telaPessoa(a, params.get('n'));
    if (p === 'armazem') return await telaArmazem(a || 'produtos');
    if (p === 'produto') return await telaProduto(a);
    if (p === 'venda') return await telaVenda(a);
    if (p === 'compra') return await telaCompra(a);
    if (p === 'vitrine') return await telaVitrine(a || 'anuncios');
    if (p === 'anuncio') return await telaAnuncio(a);
    if (p === 'agentes') return await telaAgentes(a, b);
    if (p === 'financeiro') return await telaFinanceiro(a || 'fluxo');
    return await telaHoje();
  } catch (e) {
    console.error(e);
    if (e?.code === 'PGRST301' || /JWT/.test(e?.message || '')) return telaLogin('Sua sessão expirou. Entre de novo.');
    app.innerHTML = `<div class="login"><h1>Algo deu errado</h1><p>${esc(e.message || e)}</p><button class="bt bt-p" onclick="location.reload()">Tentar de novo</button></div>`;
  }
}
window.addEventListener('hashchange', rota);
// cartões clicáveis (div com data-href, para poder ter botão de WhatsApp dentro)
document.addEventListener('click', e => {
  // etiquetas que resolvem a pendência e contas para dar baixa
  const av = e.target.closest('[data-acaovenda]'), bx = e.target.closest('[data-baixa]');
  if (av || bx) return void (av ? acaoVenda(...av.dataset.acaovenda.split('|')) : baixarConta(bx.dataset.baixa)).catch(err => { console.error(err); toast('Não consegui abrir. Tente de novo.'); });
  const c = e.target.closest('[data-href]');
  if (!c || e.target.closest('a,button,input,select,textarea')) return;
  location.hash = c.dataset.href;
});
db.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') telaLogin(); });
rota();
