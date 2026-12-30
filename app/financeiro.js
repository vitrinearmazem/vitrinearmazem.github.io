// Financeiro do Armazém (o antigo Gestão): fluxo de caixa, contas fixas e resultado do mês.
import { db, esc, rs, rs0, q, hoje, dBR, dCurta, dExtenso, somaDias, quando, tag, toast, apoio, MES_CURTO, nomeMes, menu, confirmar, formulario, opcoesComprovante } from './lib.js?v=34';
import { tela, recarregar } from './app.js?v=34';
import { formLancamento } from './forms.js?v=34';
import { relatorios } from './relatorios.js?v=34';

const ABAS = [['fluxo', 'Fluxo'], ['resultado', 'Resultado'], ['fixos', 'Fixas'], ['relatorios', 'Relatórios']];
const seg = a => `<div class="seg">${ABAS.map(([k, n]) => `<a href="#/financeiro/${k}" class="${k === a ? 'on' : ''}">${n}</a>`).join('')}<a href="#/armazem/compras">Compras</a></div>`;

export async function telaFinanceiro(aba) {
  await gerarFixosDoMes();
  if (aba === 'resultado') return resultado();
  if (aba === 'fixos') return fixos();
  if (aba === 'relatorios') return relatorios(seg('relatorios'));
  return fluxo();
}

// cria, uma vez por mês, as contas fixas ativas (igual ao robô do Gestão)
async function gerarFixosDoMes() {
  const h = hoje(), [y, m] = h.split('-').map(Number);
  const rotulo = `${MES_CURTO[m - 1]}/${y}`;
  const [fx, ja] = await Promise.all([
    q(db.from('fixos').select('*').eq('ativo', true)),
    q(db.from('lancamentos').select('descricao').like('descricao', `%– ${rotulo}`)),
  ]);
  const existe = new Set(ja.map(l => l.descricao));
  const novos = fx.filter(f => (!f.ate || f.ate >= `${y}-${String(m).padStart(2, '0')}-01`) && !existe.has(`${f.descricao} – ${rotulo}`)).map(f => {
    const ult = new Date(y, m, 0).getDate();
    const venc = `${y}-${String(m).padStart(2, '0')}-${String(Math.min(f.dia || 1, ult)).padStart(2, '0')}`;
    return { data: venc, tipo: 'Pagar', categoria: f.categoria, descricao: `${f.descricao} – ${rotulo}`, fornecedor_id: f.fornecedor_id, pessoa_nome: f.pessoa_nome, valor: f.valor, vencimento: venc, conta: f.conta || 'Itaú', observacoes: 'Conta fixa gerada automaticamente' };
  });
  if (novos.length) await q(db.from('lancamentos').insert(novos));
}

let verPagos = false, verDepois = false;
async function fluxo() {
  const h = hoje();
  const [contas, pagos, abertos] = await Promise.all([
    apoio('contas'),
    q(db.from('lancamentos').select('tipo,valor,pago_em').not('pago_em', 'is', null)),
    q(db.from('lancamentos').select('id,tipo,descricao,valor,vencimento,pessoa_nome,parcela,categoria,venda_id,compra_id,comprovante').is('pago_em', null).order('vencimento')),
  ]);
  const c = contas[0] || { saldo_inicial: 0, data_saldo: '2000-01-01' };
  const saldo = +c.saldo_inicial + pagos.filter(l => l.pago_em > c.data_saldo).reduce((s, l) => s + (l.tipo === 'Receber' ? +l.valor : -l.valor), 0);
  const ate30 = somaDias(h, 30);
  const ent30 = abertos.filter(l => l.tipo === 'Receber' && (l.vencimento || h) <= ate30).reduce((s, l) => s + +l.valor, 0);
  const sai30 = abertos.filter(l => l.tipo === 'Pagar' && (l.vencimento || h) <= ate30).reduce((s, l) => s + +l.valor, 0);
  const grupos = [['Atrasados', l => l.vencimento && l.vencimento < h], ['Hoje', l => !l.vencimento || l.vencimento === h], ['Próximos 7 dias', l => l.vencimento > h && l.vencimento <= somaDias(h, 7)], ['Até 30 dias', l => l.vencimento > somaDias(h, 7) && l.vencimento <= ate30], ['Depois', l => l.vencimento > ate30]];
  const linha = l => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(l.descricao)}</div><div class="s">${l.vencimento ? dBR(l.vencimento) + ' · ' + quando(l.vencimento) : 'sem data'}${l.categoria ? ' · ' + esc(l.categoria) : ''}</div></div><div style="text-align:right"><div class="t mono ${l.tipo === 'Pagar' ? 'saida' : 'entrada'}">${l.tipo === 'Pagar' ? '−' : '+'} ${rs(l.valor)}</div><div class="row" style="gap:4px;justify-content:flex-end;margin-top:4px"><button class="bt bt-o bt-mini" data-mais="${l.id}" aria-label="Mais opções">⋯</button><button class="bt bt-s bt-mini" data-pago="${l.id}">${l.tipo === 'Pagar' ? 'Pago' : 'Recebido'}</button></div></div></div></div>`;
  let corpo = `<div class="card destaque"><div class="s">Saldo ${esc(c.nome || 'Itaú')} hoje</div><div style="font-size:26px;font-weight:800" class="mono">${rs(saldo)}</div>
    <div class="row" style="margin-top:8px;font-size:13px"><div class="f">A receber em 30 dias<br><b style="font-size:15px">+ ${rs0(ent30)}</b></div><div class="f">A pagar em 30 dias<br><b style="font-size:15px">− ${rs0(sai30)}</b></div><div class="f">Previsto em 30 dias<br><b style="font-size:15px">${rs0(saldo + ent30 - sai30)}</b></div></div></div>`;
  for (const [nome, fn] of grupos) {
    const g = abertos.filter(fn);
    if (!g.length) continue;
    corpo += `<div class="sec">${nome} <b>${g.length}</b></div>` + (nome === 'Depois' && !verDepois ? g.slice(0, 12) : g).map(linha).join('') + (nome === 'Depois' && !verDepois && g.length > 12 ? `<button class="bt bt-o" data-verdepois style="width:100%">Ver os outros ${g.length - 12}</button>` : '');
  }
  let ult = [];
  if (verPagos) {
    ult = await q(db.from('lancamentos').select('id,tipo,descricao,valor,pago_em,comprovante').not('pago_em', 'is', null).order('pago_em', { ascending: false }).limit(80));
    corpo += `<div class="sec">Últimos pagos</div>` + ult.map(l => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(l.descricao)}</div><div class="s">${dBR(l.pago_em)}${l.comprovante ? ' · com comprovante' : ''}</div></div><div class="t mono ${l.tipo === 'Pagar' ? 'saida' : 'entrada'}">${l.tipo === 'Pagar' ? '−' : '+'} ${rs(l.valor)}</div><button class="bt bt-o bt-mini" data-mais="${l.id}" aria-label="Mais opções">⋯</button></div></div>`).join('');
  } else corpo += `<div class="bts"><button class="bt bt-o" data-verpagos>Ver últimos pagos</button></div>`;
  const main = tela({ titulo: 'Financeiro', sub: 'Armazém do Agro', aba: 'financeiro', topoExtra: seg('fluxo'), fab: () => formLancamento({}), corpo });
  main.onclick = async e => {
    const p = e.target.closest('[data-pago]');
    if (p) { await q(db.from('lancamentos').update({ pago_em: hoje() }).eq('id', p.dataset.pago)); toast('Baixa feita'); return recarregar(); }
    if (e.target.closest('[data-verdepois]')) { verDepois = true; return recarregar(); }
    if (e.target.closest('[data-verpagos]')) { verPagos = true; recarregar(); }
    const m = e.target.closest('[data-mais]');
    if (m) {
      const pago = ult.find(x => x.id === m.dataset.mais);
      if (pago) return menu(pago.descricao, [
        { t: 'Editar', s: 'Valor, data ou descrição', f: () => formulario('Editar lançamento', [{ k: 'descricao', r: 'Descrição' }, { k: 'valor', r: 'Valor', t: 'money', meia: true }, { k: 'pago_em', r: pago.tipo === 'Receber' ? 'Recebido em' : 'Pago em', t: 'date', meia: true }], pago, async x => {
          if (!x.descricao || !x.valor || !x.pago_em) { toast('Preencha descrição, valor e data'); throw new Error('campo vazio'); }
          await q(db.from('lancamentos').update(x).eq('id', pago.id)); toast('Salvo'); recarregar();
        }) },
        ...opcoesComprovante(pago, recarregar),
      ]);
      const l = abertos.find(x => x.id === m.dataset.mais);
      menu(l.descricao, [
        { t: 'Editar', s: 'Valor, vencimento ou descrição', f: () => formulario('Editar lançamento', [{ k: 'descricao', r: 'Descrição' }, { k: 'valor', r: 'Valor', t: 'money', meia: true }, { k: 'vencimento', r: 'Vencimento', t: 'date', meia: true }], l, async x => { await q(db.from('lancamentos').update(x).eq('id', l.id)); toast('Salvo'); recarregar(); }) },
        ...opcoesComprovante(l, recarregar),
        { t: 'Excluir', s: 'Apaga este lançamento', f: async () => { if (await confirmar('Excluir lançamento', `Apagar "${l.descricao}" (${rs(l.valor)})? Não dá para desfazer.`, 'Excluir')) { await q(db.from('lancamentos').delete().eq('id', l.id)); toast('Excluído'); recarregar(); } } },
      ]);
    }
  };
}

// DRE simples: faturamento e custo pelas vendas do mês; despesas pelos lançamentos (categorias fora do grupo "Fluxo")
let mesSel = null;
async function resultado() {
  const h = hoje();
  mesSel ||= h.slice(0, 7);
  const [y, m] = mesSel.split('-').map(Number);
  const ini = `${mesSel}-01`, fim = `${mesSel}-${new Date(y, m, 0).getDate()}`;
  const [vendas, lancs, cats] = await Promise.all([
    q(db.from('vendas').select('valor,custo,frete,outras_despesas,comissao_parceiro,taxa_cartao,imposto,destino').gte('data', ini).lte('data', fim)),
    q(db.from('lancamentos').select('tipo,categoria,valor,data,venda_id').gte('data', ini).lte('data', fim)),
    apoio('categorias'),
  ]);
  const G = Object.fromEntries(cats.map(c => [c.nome, c.grupo_dre]));
  const arm = vendas.filter(v => v.destino === 'armazem');
  const fat = arm.reduce((s, v) => s + (+v.valor || 0), 0);
  const cmv = arm.reduce((s, v) => s + (+v.custo || 0), 0);
  const varv = arm.reduce((s, v) => s + (+v.frete || 0) + (+v.outras_despesas || 0) + (+v.comissao_parceiro || 0) + (+v.taxa_cartao || 0), 0);
  const imp = arm.reduce((s, v) => s + (+v.imposto || 0), 0);
  const desp = {};
  lancs.filter(l => l.tipo === 'Pagar' && !(l.venda_id && l.categoria === 'Taxa de cartão') && G[l.categoria] && !/^Fluxo|Vitor Vip|Custos Variáveis/.test(G[l.categoria])).forEach(l => { desp[G[l.categoria]] = (desp[G[l.categoria]] || 0) + +l.valor; });
  // frete sem venda ligada (ex.: máquina em demonstração) também é despesa do mês; o frete com venda já entra pela venda
  lancs.filter(l => l.tipo === 'Pagar' && l.categoria === 'Fretes' && !l.venda_id).forEach(l => { desp['Fretes sem venda (demonstração e outros)'] = (desp['Fretes sem venda (demonstração e outros)'] || 0) + (+l.valor || 0); });
  // impostos e taxas pagos (o imposto estimado da venda é só referência e não desconta)
  lancs.filter(l => l.tipo === 'Pagar' && l.categoria === 'Impostos').forEach(l => { desp['Impostos e taxas'] = (desp['Impostos e taxas'] || 0) + (+l.valor || 0); });
  const outras = lancs.filter(l => l.tipo === 'Receber' && G[l.categoria] === 'Outras receitas').reduce((s, l) => s + +l.valor, 0);
  const totDesp = Object.values(desp).reduce((s, v) => s + v, 0);
  const res = fat - cmv - varv - totDesp;
  const meses = [];
  for (let i = 0; i < 6; i++) { const d = new Date(+h.slice(0, 4), +h.slice(5, 7) - 1 - i, 1); meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); }
  const L = (r, v, cls = '') => `<div class="kv"><span>${r}</span><span class="mono ${cls}">${rs(v)}</span></div>`;
  const main = tela({
    titulo: 'Financeiro', sub: 'Resultado do mês', aba: 'financeiro', topoExtra: seg('resultado'),
    corpo: `<div class="chips" style="margin-bottom:8px">${meses.map(k => `<button class="chip ${k === mesSel ? 'on' : ''}" data-mes="${k}">${MES_CURTO[+k.slice(5) - 1]}/${k.slice(2, 4)}</button>`).join('')}</div>
      <div class="card destaque"><div class="s">Resultado de ${nomeMes(y, m - 1).toLowerCase()}</div><div style="font-size:26px;font-weight:800" class="mono">${rs(res)}</div><div class="s">${arm.length} venda${arm.length === 1 ? '' : 's'} do Armazém · imposto estimado ${rs0(imp)} (só referência, não desconta)</div></div>
      <div class="card">${L('Faturamento', fat)}${L('Custo das máquinas (CMV)', -cmv, 'saida')}${L('Frete, comissões e taxas das vendas', -varv, 'saida')}${Object.entries(desp).sort((a, b) => b[1] - a[1]).map(([g, v]) => L(g, -v, 'saida')).join('')}${outras ? L('Outras receitas (fora do resultado)', outras, 'entrada') : ''}<div class="kv"><span><b>Resultado</b></span><span class="mono"><b>${rs(res)}</b></span></div></div>
      <div class="s" style="margin:8px 4px">Vitor Vip fica fora deste resultado (está na Vitrine › Comissões).</div>`,
  });
  main.onclick = e => { const b = e.target.closest('[data-mes]'); if (b) { mesSel = b.dataset.mes; recarregar(); } };
}

async function fixos() {
  const lista = await q(db.from('fixos').select('*').order('dia'));
  const main = tela({
    titulo: 'Financeiro', sub: 'Contas que se repetem todo mês', aba: 'financeiro', topoExtra: seg('fixos'), fab: () => formFixo({}),
    corpo: lista.map(f => `<div class="card"><div class="row"><div class="f" data-edfx="${f.id}" style="cursor:pointer"><div class="t">${esc(f.descricao)}</div><div class="s">Dia ${f.dia} · ${esc(f.categoria || '')}${f.ate ? ' · até ' + dBR(f.ate) : ''}</div>${f.ativo ? '' : tag('Desativada', 't-c')}</div><div class="t mono">${rs(f.valor)}</div><button class="bt bt-o bt-mini" data-fx="${f.id}">${f.ativo ? 'Desativar' : 'Ativar'}</button></div></div>`).join('')
      + '<div class="s" style="margin:8px 4px">Toque numa conta para editar. O sistema lança sozinho, no começo de cada mês, as contas ativas.</div>',
  });
  main.onclick = async e => {
    const ed = e.target.closest('[data-edfx]'); if (ed) return formFixo(lista.find(x => x.id === ed.dataset.edfx));
    const b = e.target.closest('[data-fx]');
    if (b) { const f = lista.find(x => x.id === b.dataset.fx); await q(db.from('fixos').update({ ativo: !f.ativo }).eq('id', f.id)); recarregar(); }
  };
}

async function formFixo(f) {
  const cats = await apoio('categorias');
  formulario(f.id ? 'Editar conta fixa' : 'Nova conta fixa', [
    { k: 'descricao', r: 'Descrição' }, { k: 'valor', r: 'Valor por mês', t: 'money', meia: true }, { k: 'dia', r: 'Dia do vencimento', t: 'num', meia: true },
    { k: 'categoria', r: 'Categoria', t: 'select', op: cats.map(c => c.nome), meia: true }, { k: 'pessoa_nome', r: 'Para quem', meia: true }, { k: 'ate', r: 'Até (vazio = sem fim)', t: 'date' },
  ], { dia: 10, ...f }, async x => {
    if (!x.descricao || !x.valor || !x.dia) { toast('Informe descrição, valor e dia'); throw new Error('incompleto'); }
    await q(f.id ? db.from('fixos').update(x).eq('id', f.id) : db.from('fixos').insert({ ...x, ativo: true, conta: 'Itaú' })); toast('Salvo'); recarregar();
  });
}
