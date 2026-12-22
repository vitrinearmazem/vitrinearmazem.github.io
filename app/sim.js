// Simulação de preço dentro da negociação: custo + frete + despesas + comissão, várias formas de pagamento.
import { db, esc, rs, rs0, num, q, hoje, toast, abrirModal, fecharModal, htmlCampos, lerCampos, apoio, dBR } from './lib.js?v=19';
import { recarregar } from './app.js?v=19';
import { formVenda } from './forms.js?v=19';

let PARAM = null;
async function parametros() {
  if (PARAM) return PARAM;
  const [cfg, formas] = await Promise.all([q(db.from('config').select('valor').eq('chave', 'parametros').maybeSingle()), q(db.from('formas_pagamento').select('*').order('ordem'))]);
  PARAM = { ...(cfg?.valor || {}), formas };
  return PARAM;
}

// Mesma conta do AppSheet (conferida em 22/12/2026 com as simulações antigas): a margem desejada é LÍQUIDA, já descontado o IR/CSLL.
// O imposto só é abatido do que tem nota (máquina sempre; frete e outras despesas quando marcados). Comissão de parceiro nunca tem nota.
export function calcula(s, forma, margem, preco) {
  const f = PARAM.formas.find(x => x.nome === forma) || { taxa: 0, juros: 0 };
  const qtd = +s.quantidade || 1, fr = +s.frete || 0, ou = +s.outras_despesas || 0, com = +s.comissao_parceiro || 0;
  const comNota = (+s.custo_unit || 0) * qtd + (s.frete_nota ? fr : 0) + (s.outras_nota ? ou : 0);
  const semNota = com + (s.frete_nota ? 0 : fr) + (s.outras_nota ? 0 : ou);
  const custo = comNota + semNota, pis = +s.pis_cofins || 0, tIr = +s.ir_csll || 0;
  const pct = (+f.taxa || 0) + pis + (+s.icms || 0);
  const jur = /^Boleto/.test(forma) ? +f.juros || 0 : 0, credito = comNota * pis;
  const sugerido = ((1 - tIr) * (comNota - credito) + semNota) / Math.max(0.05, (1 - pct) * (1 - tIr) - (margem ?? s.margem ?? 0.15)) / qtd * (1 + jur);
  const p = preco || sugerido, receita = p * qtd, sobra = receita * (1 - pct) + credito;
  const resultado = sobra - custo, ir = Math.max(0, (sobra - comNota) * tIr);
  return { custo, sugerido, preco: p, taxa: receita * (+f.taxa || 0), resultado, ir, margemReal: receita ? (resultado - ir) / receita : 0, margemBruta: receita ? resultado / receita : 0, juros: receita - receita / (1 + jur) };
}

export async function listaSims(negId) {
  await parametros();
  if (!negId) return [];
  const sims = await q(db.from('simulacoes').select('*,sim_condicoes(*),produtos!simulacoes_produto_id_fkey(id,codigo,nome,fornecedor_id),anuncios!simulacoes_anuncio_id_fkey(id,numero,descricao,marca,dono),fornecedores!simulacoes_fornecedor_id_fkey(nome)').eq('negociacao_id', negId).order('data', { ascending: false }));
  return sims;
}
export function htmlSims(sims) {
  if (!sims.length) return '';
  return `<div class="sec">Simulações <b>${sims.length}</b></div>` + sims.map(s => `<div class="card"><div class="row"><div class="f"><div class="t">${s.produtos ? `<span class="cod">${esc(s.produtos.codigo)}</span> ` : ''}${esc(s.item || s.produtos?.nome || s.anuncios?.descricao || 'Item')}</div><div class="s">${dBR(s.data)} · ${s.fornecedores?.nome ? esc(s.fornecedores.nome) + ' · ' : ''}custo ${rs0((+s.custo_unit || 0) * (+s.quantidade || 1))}${+s.quantidade > 1 ? ` (${+s.quantidade} un.)` : ''}</div></div><button class="bt bt-o bt-mini" data-editsim="${s.id}">Editar</button></div>
    ${(s.sim_condicoes || []).map(c => { const r = calcula(s, c.forma_pagamento, c.margem, c.preco_praticado); return `<div class="kv"><span>${esc(c.forma_pagamento)}<br><small>resultado ${rs0(r.resultado)} (${(r.margemBruta * 100).toFixed(1)}%) · líquido do imposto ${(r.margemReal * 100).toFixed(1)}%</small></span><span><b>${rs0(r.preco)}</b><br><button class="bt bt-g bt-mini" data-virou="${s.id}|${c.id}">Virou negócio</button></span></div>`; }).join('')}</div>`).join('');
}

export async function formSimulacao(neg, sim) {
  await parametros();
  const [forn] = await Promise.all([apoio('fornecedores')]);
  const formasOp = PARAM.formas.map(f => f.nome).filter(n => n !== 'PIX / Dinheiro / Boleto');
  const s = { quantidade: 1, margem: PARAM.margem_padrao ?? 0.15, pis_cofins: PARAM.pis_cofins ?? 0, ir_csll: PARAM.ir_csll ?? 0.34, icms: PARAM.icms ?? 0, item: neg.descricao, ...(sim || {}) };
  let conds = (sim?.sim_condicoes || []).map(c => ({ forma: c.forma_pagamento, margem: c.margem, preco: c.preco_praticado, id: c.id }));
  if (!conds.length) conds = [{ forma: 'Pix', margem: s.margem }, { forma: 'Visa/Master – 10x', margem: s.margem }];
  const campos = [
    { k: 'item', r: 'Item da cotação' },
    { k: 'produto_cod', r: 'Código do produto (se tiver)', meia: true, ph: 'ex.: ASU-002' },
    { k: 'fornecedor_id', r: 'Fornecedor', t: 'select', op: [['', '—'], ...forn.map(f => [f.id, f.nome])], meia: true },
    { k: 'quantidade', r: 'Quantidade', t: 'num', meia: true }, { k: 'custo_unit', r: 'Custo unitário (fornecedor)', t: 'money', meia: true },
    { k: 'frete', r: 'Frete', t: 'money', meia: true }, { k: 'frete_nota', r: 'Frete com nota', t: 'check', meia: true },
    { k: 'outras_despesas', r: 'Outras despesas (montagem…)', t: 'money', meia: true }, { k: 'outras_nota', r: 'Outras com nota', t: 'check', meia: true },
    { k: 'comissao_parceiro', r: 'Comissão do parceiro', t: 'money', meia: true }, { k: 'prazo_entrega', r: 'Prazo de entrega (dias)', meia: true },
    { k: 'frete_cotacao', r: 'Frete na cotação', t: 'select', op: ['', 'Frete incluso até a propriedade', 'A retirar na revenda', 'A retirar no fabricante'] },
    { k: 'obs_item', r: 'Observação para o cliente', t: 'area' },
  ];
  const v = { ...s, produto_cod: s.produtos?.codigo || '' };
  const c = abrirModal(sim ? 'Editar simulação' : `Simular · Nº ${neg.numero}`, `<form class="form">${htmlCampos(campos, v)}<div class="sec">Formas de pagamento</div><div data-conds></div><button type="button" class="bt bt-s" data-addc style="width:100%">+ Outra forma</button><div class="bts" style="margin-top:18px"><button type="button" class="bt bt-o" data-cancel>Cancelar</button><button class="bt bt-p">Salvar simulação</button></div></form>`);
  const atual = () => ({ ...s, ...lerCampos(c, campos) });
  const desenha = () => {
    const base = atual();
    c.querySelector('[data-conds]').innerHTML = conds.map((k, i) => { const r = calcula(base, k.forma, k.margem, k.preco); return `<div class="card"><div class="dupla" style="display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:8px"><div><label>Forma</label><select data-i="${i}" data-c="forma">${formasOp.map(o => `<option ${o === k.forma ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div><div><label>Margem líq. %</label><input data-i="${i}" data-c="margem" inputmode="decimal" value="${((k.margem ?? 0) * 100).toFixed(1).replace('.', ',')}"></div></div>
      <div class="kv"><span>Preço sugerido (un.)</span><span><b>${rs(r.sugerido)}</b></span></div>
      <div><label>Preço praticado (un.)</label><input data-i="${i}" data-c="preco" inputmode="decimal" placeholder="vazio = sugerido" value="${k.preco ? String(k.preco).replace('.', ',') : ''}"></div>
      ${r.juros ? `<div class="kv"><span>Juros do boleto (já no preço)</span><span>${rs(r.juros)}</span></div>` : ''}${r.taxa ? `<div class="kv"><span>Taxa do cartão</span><span>${rs(r.taxa)}</span></div>` : ''}<div class="kv"><span>Resultado</span><span><b>${rs(r.resultado)}</b> (${(r.margemBruta * 100).toFixed(1)}%)</span></div><div class="kv"><span>IR/CSLL estimado</span><span>${rs(r.ir)}</span></div><div class="kv"><span>Líquido depois do imposto</span><span><b>${rs(r.resultado - r.ir)}</b> (${(r.margemReal * 100).toFixed(1)}%)</span></div>
      ${conds.length > 1 ? `<button type="button" class="bt bt-o bt-mini" data-delc="${i}">Tirar esta forma</button>` : ''}</div>`; }).join('');
  };
  c.oninput = e => { const t = e.target; if (t.dataset.i != null) { const k = conds[+t.dataset.i]; if (t.dataset.c === 'margem') k.margem = (num(t.value) ?? 0) / 100; else if (t.dataset.c === 'preco') k.preco = num(t.value); else k.forma = t.value; } clearTimeout(c._t); c._t = setTimeout(() => { const foco = document.activeElement; const sel = foco?.dataset?.i != null ? `[data-i="${foco.dataset.i}"][data-c="${foco.dataset.c}"]` : null; const pos = foco?.selectionStart; desenha(); if (sel) { const n = c.querySelector(sel); n?.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }, 500); };
  c.onclick = e => {
    if (e.target.closest('[data-addc]')) { conds.push({ forma: 'Visa/Master – 18x', margem: s.margem }); desenha(); }
    const d = e.target.closest('[data-delc]'); if (d) { conds.splice(+d.dataset.delc, 1); desenha(); }
  };
  desenha();
  c.querySelector('[data-cancel]').onclick = fecharModal;
  c.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const { produto_cod, ...x } = lerCampos(c, campos);
    let produto_id = null;
    if (produto_cod) produto_id = (await q(db.from('produtos').select('id').ilike('codigo', produto_cod.trim()).maybeSingle()))?.id || null;
    const dados = { ...x, produto_id, negociacao_id: neg.id, anuncio_id: neg.anuncio_id || null, pis_cofins: s.pis_cofins, ir_csll: s.ir_csll, icms: s.icms, margem: conds[0]?.margem };
    let id = sim?.id;
    if (id) { await q(db.from('simulacoes').update(dados).eq('id', id)); await q(db.from('sim_condicoes').delete().eq('simulacao_id', id)); }
    else id = (await q(db.from('simulacoes').insert({ ...dados, data: hoje() }).select('id').single())).id;
    await q(db.from('sim_condicoes').insert(conds.map(k => ({ simulacao_id: id, forma_pagamento: k.forma, margem: k.margem, preco_praticado: k.preco || Math.round(calcula(atual(), k.forma, k.margem).sugerido) }))));
    fecharModal(); toast('Simulação salva'); recarregar();
  };
}

// "Virou negócio" a partir de uma condição: abre a venda já preenchida
export async function virouNegocio(neg, sims, simId, condId) {
  const s = sims.find(x => x.id === simId), k = s.sim_condicoes.find(x => x.id === condId);
  const item = s.produtos ? { produto: s.produtos, quantidade: +s.quantidade || 1, valor_unit: k.preco_praticado, custo_unit: s.custo_unit }
    : s.anuncios ? { anuncio: s.anuncios, quantidade: 1, valor_unit: k.preco_praticado, custo_unit: s.custo_unit }
    : { descricao: s.item, quantidade: +s.quantidade || 1, valor_unit: k.preco_praticado, custo_unit: s.custo_unit };
  await q(db.from('sim_condicoes').update({ escolhida: true }).eq('id', condId));
  formVenda({ negociacao: neg, pessoa_id: neg.pessoa_id, itens: [item], forma: k.forma_pagamento, frete: s.frete, outras: s.outras_despesas, comissao: s.comissao_parceiro, prazo: s.prazo_entrega, freteTxt: s.frete_cotacao, jurosIncluso: true });
}
