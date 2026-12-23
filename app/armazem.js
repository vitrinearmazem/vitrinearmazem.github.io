// Armazém do Agro (a empresa): produtos com código, usados próprios, vendas e compras.
import { gerarPedido, gerarOrdem } from './docs.js?v=30';
import { db, esc, rs, rs0, q, hoje, dBR, dCurta, tag, tagAcao, toast, formulario, confirmar, botaoWa, fotoUrl, apoio, somaDias, somaMeses, enviarFotos } from './lib.js?v=30';
import { tela, recarregar, ir } from './app.js?v=30';
import { formProduto, formVenda, formCompra, formAnuncio, gerarParcelas, formFornecedor } from './forms.js?v=30';

const ABAS = [['produtos', 'Produtos'], ['usados', 'Usados'], ['vendas', 'Vendas'], ['compras', 'Compras']];
const seg = a => `<div class="seg">${ABAS.map(([k, n]) => `<a href="#/armazem/${k}" class="${k === a ? 'on' : ''}">${n}</a>`).join('')}</div>`;

export async function telaArmazem(aba) {
  if (aba === 'usados') return usados();
  if (aba === 'vendas') return vendas();
  if (aba === 'compras') return compras();
  return produtos();
}

// "Em estoque" x "Todos": vale para Produtos e Usados e fica lembrado no aparelho
let soEstoque = false;
try { soEstoque = localStorage.getItem('armazem_so_estoque') === '1'; } catch (e) {}
const guardaEstoque = v => { soEstoque = v; try { localStorage.setItem('armazem_so_estoque', v ? '1' : '0'); } catch (e) {} };
const chipsEstoque = (tem, total) => `<div class="chips" style="margin-bottom:6px"><button class="chip ${soEstoque ? 'on' : ''}" data-est="1">Em estoque (${tem})</button><button class="chip ${soEstoque ? '' : 'on'}" data-est="0">Todos (${total})</button></div>`;

// ---------- produtos (com filtro de estoque e de marca)
let marcaSel = '';
async function produtos() {
  const [lista, est, abertas] = await Promise.all([
    q(db.from('produtos').select('id,codigo,marca,nome,categoria,preco_venda,na_vitrine,ativo').order('codigo')),
    q(db.from('produto_estoque').select('*')),
    q(db.from('negociacoes').select('produto_id,anuncio_id,anuncios!negociacoes_anuncio_id_fkey(produto_id)').in('status', ['Pesquisando', 'Sem resposta', 'Adiou'])),
  ]);
  const E = Object.fromEntries(est.map(e => [e.produto_id, e]));
  const interessados = {};
  abertas.forEach(n => { const pid = n.produto_id || n.anuncios?.produto_id; if (pid) interessados[pid] = (interessados[pid] || 0) + 1; });
  const tem = p => E[p.id]?.estoque > 0;
  const corpo = (s = '') => {
    const base = soEstoque ? lista.filter(tem) : lista;
    const marcas = [...new Set(base.map(p => p.marca))].sort((a, b) => a.localeCompare(b));
    if (marcaSel && !marcas.includes(marcaSel)) marcaSel = '';
    const f = base.filter(p => (!marcaSel || p.marca === marcaSel) && (!s || `${p.codigo} ${p.nome} ${p.marca}`.toLowerCase().includes(s)));
    return chipsEstoque(lista.filter(tem).length, lista.length) + `<div class="chips" style="margin-bottom:8px"><button class="chip ${!marcaSel ? 'on' : ''}" data-marca="">Todas as marcas</button>${marcas.map(m => `<button class="chip ${m === marcaSel ? 'on' : ''}" data-marca="${esc(m)}">${esc(m)}</button>`).join('')}</div>`
      + (f.length ? f.map(p => {
        const e = E[p.id] || {};
        return `<div class="card" data-href="#/produto/${p.id}"><div class="row"><div class="f"><div class="row" style="gap:8px"><span class="cod">${esc(p.codigo)}</span><span class="t">${esc(p.nome)}</span></div>
          <div class="s" style="margin-top:4px">${esc(p.marca)} · ${e.estoque > 0 ? `<b style="color:var(--verde)">estoque ${+e.estoque}</b>` : 'sem estoque'}${e.n_vendas ? ` · ${e.n_vendas} venda${e.n_vendas > 1 ? 's' : ''}` : ''}${e.ultimo_custo ? ` · últ. custo ${rs0(e.ultimo_custo)}` : ''}</div></div>
          <div>${interessados[p.id] ? tag(interessados[p.id] + ' interessado' + (interessados[p.id] > 1 ? 's' : ''), 't-g') : ''}${p.na_vitrine ? tag('Na vitrine', 't-b') : ''}</div></div></div>`;
      }).join('') : `<div class="vazio">${soEstoque ? 'Nada em estoque aqui.' : 'Nenhum produto.'}</div>`);
  };
  const main = tela({ titulo: 'Armazém do Agro', aba: 'armazem', busca: 'Código, nome ou marca', topoExtra: seg('produtos'), fab: () => formProduto({ marca: marcaSel || '' }), corpo: corpo() });
  const inp = document.querySelector('[data-busca]');
  inp.oninput = () => (main.innerHTML = corpo(inp.value.toLowerCase().trim()));
  main.onclick = e => { const x = e.target.closest('[data-est]'); if (x) { guardaEstoque(x.dataset.est === '1'); main.innerHTML = corpo(inp.value.toLowerCase().trim()); return; } const b = e.target.closest('[data-marca]'); if (b) { marcaSel = b.dataset.marca; main.innerHTML = corpo(inp.value.toLowerCase().trim()); } };
}

export async function telaProduto(id) {
  const [p, est, compras, vendas, negs, anuncio] = await Promise.all([
    q(db.from('produtos').select('*,fornecedores!produtos_fornecedor_id_fkey(id,nome)').eq('id', id).single()),
    q(db.from('produto_estoque').select('*').eq('produto_id', id).maybeSingle()),
    q(db.from('compra_itens').select('quantidade,valor_unit,compras(id,data,status,nf,fornecedores!compras_fornecedor_id_fkey(nome))').eq('produto_id', id)),
    q(db.from('venda_itens').select('quantidade,valor_unit,custo_unit,vendas(id,numero,data,pessoas!vendas_pessoa_id_fkey(nome))').eq('produto_id', id)),
    q(db.from('negociacoes').select('id,numero,descricao,status,pessoa_id,pessoas!negociacoes_pessoa_id_fkey(nome,telefone)').eq('produto_id', id).in('status', ['Pesquisando', 'Sem resposta', 'Adiou'])),
    q(db.from('anuncios').select('id,numero,valor,status').eq('produto_id', id).maybeSingle()),
  ]);
  let negsAnuncio = [];
  if (anuncio) negsAnuncio = await q(db.from('negociacoes').select('id,numero,descricao,status,pessoa_id,pessoas!negociacoes_pessoa_id_fkey(nome,telefone)').eq('anuncio_id', anuncio.id).in('status', ['Pesquisando', 'Sem resposta', 'Adiou']));
  const interessados = [...negs, ...negsAnuncio.filter(n => !negs.some(x => x.id === n.id))];
  const hist = [
    ...compras.filter(c => c.compras).map(c => ({ d: c.compras.data, c: 'a', r: `Compra · ${c.compras.status}`, x: `${+c.quantidade} un. × ${rs(c.valor_unit)} · ${c.compras.fornecedores?.nome || ''}${c.compras.nf ? ' · NF ' + c.compras.nf : ''}`, l: `#/compra/${c.compras.id}` })),
    ...vendas.filter(v => v.vendas).map(v => ({ d: v.vendas.data, c: 'g', r: `Venda ${v.vendas.numero || ''}`, x: `${+v.quantidade} un. × ${rs(v.valor_unit)} · ${v.vendas.pessoas?.nome || ''}${v.custo_unit ? ' · margem ' + rs((v.valor_unit - v.custo_unit) * v.quantidade) : ''}`, l: `#/venda/${v.vendas.id}` })),
  ].sort((a, b) => (b.d || '') < (a.d || '') ? -1 : 1);
  const kv = [['Marca', p.marca], ['Fornecedor', p.fornecedores?.nome], ['Categoria', p.categoria], ['Código do fabricante', p.codigo_fabricante], ['Preço de venda', p.preco_venda ? rs(p.preco_venda) : ''], ['Último custo', est?.ultimo_custo ? rs(est.ultimo_custo) : ''], ['Na vitrine', anuncio ? `Nº ${anuncio.numero} · ${rs0(anuncio.valor)} · ${anuncio.status}` : (p.na_vitrine ? 'Sim' : 'Não')], ['Observações', p.observacoes]].filter(([, v]) => v);
  const main = tela({
    titulo: p.nome, voltar: 'Produtos', aba: 'armazem', sub: `<span class="cod">${esc(p.codigo)}</span> ${esc(p.marca)}`,
    corpo: `<div class="card"><div class="row"><div class="f"><div class="s">Em estoque</div><div class="num">${+(est?.estoque || 0)}</div></div><div class="f"><div class="s">Vendas</div><div class="num">${est?.n_vendas || 0}</div></div><div class="f"><div class="s">Interessados</div><div class="num">${interessados.length}</div></div></div></div>
      <div class="bts"><button class="bt bt-p" data-a="compra">Pedido de compra</button><button class="bt bt-g" data-a="vender">Vender</button><button class="bt bt-o" data-a="editar">Editar</button></div>
      ${interessados.length ? `<div class="sec">Interessados <b>${interessados.length}</b></div>${interessados.map(n => `<div class="card" data-href="#/pessoa/${n.pessoa_id}?n=${n.id}"><div class="t">${esc(n.pessoas?.nome || '')}</div><div class="s">Nº ${n.numero} · ${esc(n.descricao)} ${tag(n.status)}</div></div>`).join('')}` : ''}
      <div class="sec">Histórico</div>${hist.length ? `<div class="card" style="padding:14px 14px 4px"><div class="tl">${hist.map(e => `<div class="ev ${e.c}"><div class="d">${dCurta(e.d)} · ${esc(e.r)}</div><div class="x"><a href="${e.l}">${esc(e.x)}</a></div></div>`).join('')}</div></div>` : '<div class="vazio">Sem compras nem vendas ainda.</div>'}
      <div class="sec">Cadastro</div><div class="card">${kv.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>`,
  });
  main.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'editar') formProduto(p);
    if (a === 'compra') formCompra({ itens: [{ produto: p, quantidade: 1, valor_unit: est?.ultimo_custo || null }], fornecedor_id: p.fornecedor_id, destino: 'Estoque' });
    if (a === 'vender') formVenda({ itens: [{ produto: p, quantidade: 1, valor_unit: p.preco_venda || anuncio?.valor || null, custo_unit: est?.ultimo_custo || null }] });
  };
}

// ---------- usados próprios do Armazém (cada um é único)
async function usados() {
  const lista = await q(db.from('anuncios').select('id,numero,descricao,marca,ano,valor,status,fotos').eq('dono', 'armazem').is('produto_id', null).order('numero', { ascending: false }));
  const tem = a => !['Vendido', 'Retirado'].includes(a.status);
  const corpo = () => {
    const f = soEstoque ? lista.filter(tem) : lista;
    return `<div class="s" style="margin:4px 4px 10px;color:var(--tx2);font-size:13px">Usados do próprio Armazém (troca ou compra para revender). Cada máquina é única.</div>` + chipsEstoque(lista.filter(tem).length, lista.length)
      + (f.length ? f.map(a => `<div class="card" data-href="#/anuncio/${a.id}"><div class="row"><div class="f"><div class="t">Nº ${a.numero} · ${esc([a.marca, a.descricao, a.ano].filter(Boolean).join(' '))}</div><div class="s">${rs0(a.valor)}</div></div>${tag(a.status)}</div></div>`).join('') : `<div class="vazio">${soEstoque ? 'Nenhum usado em estoque agora.' : 'Nenhum usado próprio.'}</div>`);
  };
  const main = tela({ titulo: 'Armazém do Agro', aba: 'armazem', topoExtra: seg('usados'), fab: () => formAnuncio({ dono: 'armazem', condicao: 'Usado' }), corpo: corpo() });
  main.onclick = e => { const x = e.target.closest('[data-est]'); if (x) { guardaEstoque(x.dataset.est === '1'); main.innerHTML = corpo(); } };
}

// ---------- vendas
async function vendas() {
  const lista = await q(db.from('vendas').select('id,numero,data,descricao,valor,custo,recebimento,status_entrega,nf_numero,montagem,montagem_feita,pessoas!vendas_pessoa_id_fkey(nome)').eq('destino', 'armazem').order('data', { ascending: false }));
  tela({
    titulo: 'Armazém do Agro', aba: 'armazem', topoExtra: seg('vendas'), fab: () => formVenda({ destino: 'armazem' }),
    corpo: lista.map(v => `<div class="card" data-href="#/venda/${v.id}"><div class="row"><div class="f"><div class="t">${v.numero ? v.numero + ' · ' : ''}${esc(v.pessoas?.nome || '')}</div><div class="s">${esc(v.descricao)} · ${dBR(v.data)}</div>
      ${v.status_entrega !== 'Entregue' ? tagAcao(v.status_entrega || 'Entregar', 't-a', 'entregue', v.id) : ''}${v.recebimento === 'A receber' ? tagAcao('A receber', 't-b', 'recebido', v.id) : ''}${v.montagem && !v.montagem_feita ? tagAcao('Montar', 't-a', 'montagem', v.id) : ''}${!v.nf_numero ? tagAcao('Sem NF', 't-c', 'nf', v.id) : ''}</div><div style="text-align:right"><div class="t mono">${rs0(v.valor)}</div>${v.custo ? `<div class="s mono">margem ${rs0(v.valor - v.custo)}</div>` : ''}</div></div></div>`).join(''),
  });
}

// ---------- resolver a pendência pela etiqueta (Hoje, Vendas e Comissões)
export async function acaoVenda(acao, id) {
  const v = await q(db.from('vendas').select('id,numero,descricao,nf_numero,nf_data,nf_enviada,pessoas!vendas_pessoa_id_fkey(nome)').eq('id', id).single());
  const info = `<p class="s" style="margin:12px 2px 0">${esc([v.numero && 'Venda ' + v.numero, v.pessoas?.nome, v.descricao].filter(Boolean).join(' · '))}</p>`;
  const grava = async (x, msg) => { await q(db.from('vendas').update(x).eq('id', id)); toast(msg); recarregar(); };
  if (acao === 'montagem') { if (await confirmar('Montagem feita?', [v.pessoas?.nome, v.descricao].filter(Boolean).join(' · '), 'Montagem feita')) await grava({ montagem_feita: true }, 'Montagem confirmada'); return; }
  if (acao === 'entregue') return formulario('Marcar como entregue', [{ k: 'data', r: 'Entregue em', t: 'date' }], { data: hoje() }, x => grava({ status_entrega: 'Entregue', data_entrega: x.data || hoje() }, 'Entrega confirmada'), info);
  if (acao === 'nf') return formulario('Nota fiscal', [{ k: 'nf_numero', r: 'Nº da NF' }, { k: 'nf_data', r: 'Data da NF', t: 'date' }, { k: 'nf_enviada', r: 'NF enviada ao cliente', t: 'check' }], { ...v, nf_data: v.nf_data || hoje() }, x => grava(x, 'NF salva'), info);
  if (acao === 'recebido') {
    const ab = await q(db.from('lancamentos').select('id,valor').eq('venda_id', id).eq('tipo', 'Receber').is('pago_em', null));
    const aviso = ab.length ? `<p class="s" style="margin:6px 2px 0">Dá baixa em ${ab.length === 1 ? '1 parcela' : ab.length + ' parcelas'} em aberto: <b>${rs(ab.reduce((s, l) => s + +l.valor, 0))}</b></p>` : '';
    return formulario('Marcar como recebido', [{ k: 'data', r: 'Recebido em', t: 'date' }], { data: hoje() }, async x => {
      if (ab.length) await q(db.from('lancamentos').update({ pago_em: x.data || hoje() }).in('id', ab.map(l => l.id)));
      await grava({ recebimento: 'Recebido' }, 'Recebimento confirmado');
    }, info + aviso);
  }
}
// dar baixa numa conta (a pagar ou a receber) sem sair da tela
export async function baixarConta(id) {
  const l = await q(db.from('lancamentos').select('id,tipo,descricao,valor,vencimento').eq('id', id).single()), pagar = l.tipo === 'Pagar';
  return formulario(pagar ? 'Marcar como pago' : 'Marcar como recebido', [{ k: 'valor', r: 'Valor', t: 'money', meia: true }, { k: 'pago_em', r: pagar ? 'Pago em' : 'Recebido em', t: 'date', meia: true }], { valor: l.valor, pago_em: hoje() }, async x => {
    await q(db.from('lancamentos').update({ pago_em: x.pago_em || hoje(), valor: x.valor || l.valor }).eq('id', id)); toast('Baixa feita'); recarregar();
  }, `<p class="s" style="margin:12px 2px 0">${esc(l.descricao)}${l.vencimento ? ' · vence ' + dBR(l.vencimento) : ''}</p>`);
}

export async function telaVenda(id) {
  const [v, itens, lancs, compras] = await Promise.all([
    q(db.from('vendas').select('*,pessoas!vendas_pessoa_id_fkey(id,nome,telefone),parceiro:pessoas!vendas_parceiro_id_fkey(nome),negociacoes!vendas_negociacao_id_fkey(numero)').eq('id', id).single()),
    q(db.from('venda_itens').select('*,produtos(id,codigo,nome),anuncios(id,numero,descricao)').eq('venda_id', id)),
    q(db.from('lancamentos').select('id,tipo,descricao,valor,vencimento,pago_em,parcela').eq('venda_id', id).order('vencimento')),
    q(db.from('compras').select('id,status,nf,fornecedores!compras_fornecedor_id_fkey(nome)').eq('venda_id', id)),
  ]);
  const vip = v.destino === 'vitor_vip';
  const despesas = (+v.frete || 0) + (+v.outras_despesas || 0) + (+v.comissao_parceiro || 0) + (+v.taxa_cartao || 0);
  const resultado = vip ? (v.comissao_recebida != null ? v.comissao_recebida - (v.comissao_parceiro || 0) : (v.valor || 0) - (v.custo || 0) - despesas) : (v.valor || 0) - (v.custo || 0) - despesas;
  const compra = compras[0];
  const est = itens.some(i => i.produto_id) ? await q(db.from('produto_estoque').select('produto_id,estoque').in('produto_id', itens.map(i => i.produto_id).filter(Boolean))) : [];
  const temTudo = itens.length > 0 && itens.every(i => i.anuncio_id || est.some(e => e.produto_id === i.produto_id && +e.estoque >= 0));
  const passos = vip ? [
    ['Fechado', true, v.data ? dBR(v.data) : ''],
    ['Entregue', v.status_entrega === 'Entregue', v.data_entrega ? dBR(v.data_entrega) : '', 'entregue'],
    ['Recebido', v.recebimento === 'Recebido', '', 'recebido'],
  ] : [
    ['Fechado', true, v.forma_pagamento || ''],
    ['Pedido de compra', !!compra || temTudo, compra ? `${compra.fornecedores?.nome || ''} · ${compra.status}` : (temTudo ? 'Já temos em estoque' : 'Gerar pedido de compra'), compra ? 'abrircompra' : temTudo ? null : 'gerarcompra'],
    ['Máquina chegou', compra ? compra.status === 'Recebida' : temTudo, compra && compra.status !== 'Recebida' ? 'Marcar quando chegar' : '', compra && compra.status !== 'Recebida' ? 'abrircompra' : null],
    ['Faturado (NF)', !!v.nf_numero, v.nf_numero ? `NF ${v.nf_numero}` : 'Informar NF', 'nf'],
    ['Entregue', v.status_entrega === 'Entregue', v.data_entrega ? dBR(v.data_entrega) : '', 'entregue'],
    ['Recebido', v.recebimento === 'Recebido', lancs.filter(l => l.tipo === 'Receber' && !l.pago_em).length ? 'Ver parcelas abaixo' : '', 'recebido'],
  ];
  if (!vip && v.montagem) passos.splice(-1, 0, ['Montagem', !!v.montagem_feita, '', 'montagem']);
  const main = tela({
    titulo: v.descricao || 'Venda', voltar: 'Voltar', aba: 'armazem',
    sub: `${v.numero ? 'Venda ' + v.numero + ' · ' : ''}${esc(v.pessoas?.nome || '')} ${tag(vip ? 'Vitor Vip · negócio e comissão' : 'Armazém', 't-b')}`,
    corpo: `<div class="card"><div class="row"><div class="f"><div class="s">${vip && v.comissao_recebida != null ? 'Comissão' : 'Venda'}</div><div class="num">${rs0(vip && v.comissao_recebida != null ? v.comissao_recebida : v.valor)}</div></div>${v.custo ? `<div class="f"><div class="s">Custo</div><div class="num" style="color:var(--tx2)">${rs0(v.custo)}</div></div>` : ''}<div class="f"><div class="s">Resultado</div><div class="num" style="color:${resultado >= 0 ? 'var(--verde)' : 'var(--verm)'}">${rs0(resultado)}</div></div></div>
      ${despesas ? `<div class="s" style="margin-top:6px">Despesas: ${[v.frete && 'frete ' + rs0(v.frete), v.outras_despesas && 'outras ' + rs0(v.outras_despesas), v.comissao_parceiro && 'parceiro ' + rs0(v.comissao_parceiro), v.taxa_cartao && 'cartão ' + rs0(v.taxa_cartao)].filter(Boolean).join(' · ')}${!vip && v.imposto ? ` · imposto estimado ${rs0(v.imposto)} (referência)` : ''}</div>` : ''}</div>
      ${vip && v.recebimento === 'A receber' ? '<div class="bts"><button class="bt bt-g" data-a="recebido">Marcar como recebido</button></div>' : ''}
      ${vip ? '' : `<div class="sec">Andamento</div><div class="card" style="padding:6px 13px">${passos.map(([r, ok, s, a]) => `<div class="row" style="padding:7px 0"><div style="width:24px;height:24px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:700;${ok ? 'background:var(--verde)' : 'border:2px solid #cfd5df'}">${ok ? '✓' : ''}</div><div class="f"><div class="t" style="font-size:14px;${ok ? '' : 'color:var(--tx2)'}">${r}</div>${s ? `<div class="s">${esc(s)}</div>` : ''}</div>${a && (!ok || a === 'abrircompra') ? `<button class="bt bt-s bt-mini" data-a="${a}">${a === 'abrircompra' ? 'Abrir' : ok ? 'Ver' : 'Marcar'}</button>` : ''}</div>`).join('')}</div>`}
      <div class="sec">Itens</div>${itens.map(i => `<div class="card"><div class="row"><div class="f">${i.produtos ? `<span class="cod">${esc(i.produtos.codigo)}</span> ` : i.anuncios ? `<span class="cod">Nº ${i.anuncios.numero}</span> ` : ''}<span class="t">${esc(i.descricao || i.produtos?.nome || i.anuncios?.descricao)}</span><div class="s">${+i.quantidade} × ${rs(i.valor_unit)}${i.custo_unit ? ' · custo ' + rs(i.custo_unit) : ''}</div></div></div></div>`).join('')}
      ${lancs.length ? `<div class="sec">Financeiro</div>${lancs.map(l => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(l.descricao)}</div><div class="s">${l.pago_em ? 'Pago em ' + dBR(l.pago_em) : 'Vence ' + dBR(l.vencimento)}</div></div><div class="t mono ${l.tipo === 'Pagar' ? 'saida' : 'entrada'}">${rs(l.valor)}</div>${!l.pago_em ? `<button class="bt bt-s bt-mini" data-pago="${l.id}">Pago</button>` : ''}</div></div>`).join('')}` : ''}
      <div class="sec">Detalhes</div><div class="card">${[['Cliente', v.pessoas?.nome], ['Negociação', v.negociacoes?.numero ? 'Nº ' + v.negociacoes.numero : ''], ['Forma de pagamento', v.forma_pagamento], ['Condição', v.condicao_pagamento], ['Vencimento combinado', v.vencimento_cliente ? dBR(v.vencimento_cliente) : ''], ['Parceiro', v.parceiro?.nome], ['Troca', v.troca_descricao ? `${v.troca_descricao} (${rs0(v.troca_valor)})` : ''], ['Previsão de entrega', v.previsao_entrega ? dBR(v.previsao_entrega) : ''], ['Frete', v.frete_por_conta], ['Observações', v.observacoes]].filter(([, x]) => x).map(([k, x]) => `<div class="kv"><span>${k}</span><span>${esc(x)}</span></div>`).join('')}</div>
      ${vip ? '' : `<div class="sec">Documentos</div><div class="bts"><button class="bt bt-p" data-a="pedido">Gerar pedido</button><button class="bt bt-o" data-a="ordem">Enviar ao escritório</button></div>${v.ordem_enviada_em ? `<div class="s" style="margin:-4px 0 10px">Ordem enviada em ${dBR(v.ordem_enviada_em)}</div>` : ''}${/^https:/.test(v.link_pedido || '') ? `<div class="s" style="margin:-4px 0 10px"><a href="${esc(v.link_pedido)}" target="_blank" rel="noopener">Ver o pedido antigo (Drive)</a></div>` : ''}`}
      <div class="bts">${botaoWa(v.pessoas?.telefone, null, 'WhatsApp do cliente')}<label class="bt bt-o" style="cursor:pointer;text-align:center">${v.foto_venda ? 'Trocar foto da entrega' : 'Foto da entrega'}<input type="file" accept="image/*" hidden data-fotovenda></label><button class="bt bt-o" data-a="editar">Editar</button></div>`,
  });
  // aparece nos "Vendidos recentemente" da vitrine e no story de vendido
  main.querySelector('[data-fotovenda]').onchange = async e => {
    if (!e.target.files.length) return;
    try { const [u] = await enviarFotos(e.target.files, 'vendas'); await q(db.from('vendas').update({ foto_venda: u }).eq('id', v.id)); toast('Foto salva – já aparece nos vendidos da vitrine'); recarregar(); }
    catch (err) { console.error(err); toast('Não consegui enviar essa foto'); }
  };
  main.onclick = async e => {
    const pg = e.target.closest('[data-pago]');
    if (pg) { await q(db.from('lancamentos').update({ pago_em: hoje() }).eq('id', pg.dataset.pago)); toast('Marcado como pago'); return recarregar(); }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'abrircompra') ir('#/compra/' + compra.id);
    if (a === 'gerarcompra') formCompra({ venda_id: v.id, destino: 'Venda', itens: itens.filter(i => i.produtos || !i.anuncios).map(i => ({ produto: i.produtos || undefined, descricao: i.descricao, quantidade: i.quantidade, valor_unit: i.custo_unit })) });
    if (a === 'nf') formulario('Nota fiscal', [{ k: 'nf_numero', r: 'Nº da NF' }, { k: 'nf_data', r: 'Data da NF', t: 'date' }, { k: 'nf_enviada', r: 'NF enviada ao cliente', t: 'check' }], { nf_data: v.nf_data || hoje(), nf_numero: v.nf_numero, nf_enviada: v.nf_enviada }, async x => { await q(db.from('vendas').update(x).eq('id', v.id)); recarregar(); });
    if (a === 'entregue') { if (await confirmar('Entregue', 'Marcar a venda como entregue hoje?', 'Entregue')) { await q(db.from('vendas').update({ status_entrega: 'Entregue', data_entrega: hoje() }).eq('id', v.id)); recarregar(); } }
    if (a === 'montagem') { if (await confirmar('Montagem', 'Marcar a montagem como feita?', 'Feita')) { await q(db.from('vendas').update({ montagem_feita: true }).eq('id', v.id)); recarregar(); } }
    if (a === 'recebido') { if (await confirmar('Recebido', 'Marcar como recebido (e dar baixa nas parcelas em aberto)?', 'Recebido')) { await q(db.from('vendas').update({ recebimento: 'Recebido' }).eq('id', v.id)); await q(db.from('lancamentos').update({ pago_em: hoje() }).eq('venda_id', v.id).eq('tipo', 'Receber').is('pago_em', null)); recarregar(); } }
    if (a === 'editar') editarVenda(v);
    if (a === 'pedido') gerarPedido(v.id);
    if (a === 'ordem') { const b = e.target.closest('button'); b.disabled = true; await gerarOrdem(v.id, recarregar); b.disabled = false; }
  };
}
function editarVenda(v) {
  formulario('Editar venda', [
    { k: 'descricao', r: 'Descrição' }, { k: 'data', r: 'Data', t: 'date', meia: true }, { k: 'valor', r: 'Valor', t: 'money', meia: true },
    { k: 'custo', r: 'Custo', t: 'money', meia: true }, { k: 'frete', r: 'Frete', t: 'money', meia: true },
    { k: 'outras_despesas', r: 'Outras despesas', t: 'money', meia: true }, { k: 'comissao_parceiro', r: 'Comissão do parceiro', t: 'money', meia: true },
    { k: 'comissao_recebida', r: 'Comissão recebida (Vitor Vip)', t: 'money', meia: true }, { k: 'taxa_cartao', r: 'Taxa do cartão', t: 'money', meia: true },
    { k: 'vencimento_cliente', r: 'Vencimento combinado', t: 'date', meia: true }, { k: 'previsao_entrega', r: 'Previsão de entrega', t: 'date', meia: true },
    { k: 'status_entrega', r: 'Entrega', t: 'select', op: ['', 'Aguardando fornecedor', 'A entregar', 'Entregue'], meia: true }, { k: 'recebimento', r: 'Recebimento', t: 'select', op: ['A receber', 'Recebido'], meia: true },
    ...(v.destino === 'armazem' ? [{ k: 'montagem', r: 'Precisa de montagem', t: 'check' }, { k: 'montagem_feita', r: 'Montagem feita', t: 'check' }] : []),
    { k: 'observacoes', r: 'Observações', t: 'area' },
  ], v, async x => { await q(db.from('vendas').update(x).eq('id', v.id)); toast('Salvo'); recarregar(); });
}

// estoque que chegou: soma no anúncio que já existe ou cria um "Em análise" para o Vitor publicar
async function paraVitrine(itens) {
  let novos = 0;
  for (const i of itens.filter(i => i.vai_vitrine && i.produto_id)) {
    const an = (await q(db.from('anuncios').select('id,quantidade,status').eq('produto_id', i.produto_id).order('numero', { ascending: false }).limit(1)))[0];
    if (an) { await q(db.from('anuncios').update({ quantidade: (+an.quantidade || 1) + +i.quantidade, ...(['Vendido', 'Retirado'].includes(an.status) ? { status: 'Em análise' } : {}) }).eq('id', an.id)); if (['Vendido', 'Retirado'].includes(an.status)) novos++; continue; }
    const p = await q(db.from('produtos').select('nome,marca,categoria,preco_venda').eq('id', i.produto_id).single());
    const a = await q(db.from('anuncios').insert({ data: hoje(), dono: 'armazem', categoria: p.categoria, condicao: 'Novo', marca: p.marca, descricao: p.nome, valor: p.preco_venda, quantidade: +i.quantidade, regiao: 'São José do Rio Preto', status: 'Em análise', produto_id: i.produto_id }).select('id').single());
    await q(db.from('anuncios_privado').upsert({ anuncio_id: a.id, custo: i.valor_unit })); novos++;
  }
  return novos;
}

// ---------- compras (A pedir → Aguardando entrega → Recebida)
let statusCompra = 'todas'; // abre mostrando tudo: com "Em aberto" a tela parecia vazia
async function compras() {
  const lista = await q(db.from('compras').select('id,data,descricao,valor,status,destino,nf,fornecedores!compras_fornecedor_id_fkey(nome),vendas!compras_venda_id_fkey(numero)').order('data', { ascending: false }));
  const corpo = () => {
    const f = lista.filter(c => statusCompra === 'todas' || (statusCompra === 'abertas' ? c.status !== 'Recebida' : c.status === statusCompra));
    return `<div class="chips" style="margin-bottom:8px">${[['todas', 'Todas'], ['abertas', 'Em aberto'], ['A pedir', 'A pedir'], ['Aguardando entrega', 'Aguardando'], ['Recebida', 'Recebidas']].map(([k, r]) => `<button class="chip ${k === statusCompra ? 'on' : ''}" data-st="${k}">${r}</button>`).join('')}</div>`
      + (f.length ? f.map(c => `<div class="card" data-href="#/compra/${c.id}"><div class="row"><div class="f"><div class="t">${esc(c.fornecedores?.nome || '—')} · ${esc(c.descricao || '')}</div><div class="s">${dBR(c.data)} · ${c.destino === 'Venda' ? 'para venda ' + (c.vendas?.numero || '') : 'estoque'}${c.nf ? ' · NF ' + esc(c.nf) : ''}</div>${tag(c.status)}</div><div class="t mono">${rs0(c.valor)}</div></div></div>`).join('') : '<div class="vazio">Nenhuma compra aqui.</div>');
  };
  const main = tela({ titulo: 'Armazém do Agro', aba: 'armazem', topoExtra: seg('compras'), fab: () => formCompra({}), corpo: corpo() });
  main.onclick = e => { const b = e.target.closest('[data-st]'); if (b) { statusCompra = b.dataset.st; main.innerHTML = corpo(); } };
}
export { compras as listaCompras };

export async function telaCompra(id) {
  const [c, itens, lancs] = await Promise.all([
    q(db.from('compras').select('*,fornecedores!compras_fornecedor_id_fkey(id,nome,telefone),recebido:pessoas!compras_recebido_de_fkey(id,nome),vendas!compras_venda_id_fkey(id,numero,descricao)').eq('id', id).single()),
    q(db.from('compra_itens').select('*,produtos(id,codigo,nome),anuncios(id,numero)').eq('compra_id', id)),
    q(db.from('lancamentos').select('id,descricao,valor,vencimento,pago_em,parcela').eq('compra_id', id).order('vencimento')),
  ]);
  const prox = { 'A pedir': ['Pedido feito', 'Aguardando entrega'], 'Aguardando entrega': ['Recebida (chegou)', 'Recebida'] }[c.status];
  const main = tela({
    titulo: `${c.fornecedores?.nome || (c.recebido ? 'Usado recebido em troca' : 'Compra')}`, voltar: 'Voltar', aba: 'armazem', sub: `${dBR(c.data)} ${tag(c.status)} ${c.destino === 'Venda' ? tag('Para venda', 't-b') : tag('Estoque', 't-c')}`,
    corpo: `<div class="card"><div class="row"><div class="f"><div class="s">Valor</div><div class="num">${rs0(c.valor)}</div></div>${c.frete ? `<div class="f"><div class="s">Frete</div><div class="num" style="color:var(--tx2)">${rs0(c.frete)}</div></div>` : ''}</div></div>
      ${prox ? `<div class="bts"><button class="bt bt-p" data-a="avancar">${prox[0]}</button></div>` : ''}
      <div class="sec">Itens</div>${itens.map(i => `<div class="card">${i.produtos ? `<a href="#/produto/${i.produtos.id}"><span class="cod">${esc(i.produtos.codigo)}</span></a> ` : i.anuncios ? `<span class="cod">Nº ${i.anuncios.numero}</span> ` : ''}<span class="t">${esc(i.descricao || i.produtos?.nome)}</span><div class="s">${+i.quantidade} × ${rs(i.valor_unit)}${i.vai_vitrine ? ' · vai para a vitrine' : ''}</div></div>`).join('')}
      ${c.vendas ? `<div class="card" data-href="#/venda/${c.vendas.id}"><div class="s" style="margin:0">Para a venda</div><div class="t">${c.vendas.numero ? c.vendas.numero + ' · ' : ''}${esc(c.vendas.descricao)}</div></div>` : ''}
      ${lancs.length ? `<div class="sec">Pagamentos</div>${lancs.map(l => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(l.parcela ? 'Parcela ' + l.parcela : l.descricao)}</div><div class="s">${l.pago_em ? 'Pago em ' + dBR(l.pago_em) : 'Vence ' + dBR(l.vencimento)}</div></div><div class="t mono saida">${rs(l.valor)}</div>${!l.pago_em ? `<button class="bt bt-s bt-mini" data-pago="${l.id}">Pago</button>` : ''}</div></div>`).join('')}` : ''}
      <div class="sec">Detalhes</div><div class="card">${[['Recebido de', c.recebido?.nome], [c.recebido ? 'NF' : 'NF do fornecedor', c.nf], ['Faturamento', c.faturamento ? dBR(c.faturamento) : ''], ['Pedido do fornecedor', c.pedido_fornecedor], ['Condição', c.condicao], ['Forma', c.forma], ['Transportadora', c.transportadora]].filter(([, x]) => x).map(([k, x]) => `<div class="kv"><span>${k}</span><span>${esc(x)}</span></div>`).join('') || '<div class="s">—</div>'}</div>
      <div class="bts"><button class="bt bt-o" data-a="editar">Editar</button>${c.fornecedores ? '<button class="bt bt-o" data-a="fornecedor">Dados do fornecedor</button>' : ''}</div>`,
  });
  main.onclick = async e => {
    const pg = e.target.closest('[data-pago]');
    if (pg) { await q(db.from('lancamentos').update({ pago_em: hoje() }).eq('id', pg.dataset.pago)); toast('Pago'); return recarregar(); }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'fornecedor') return formFornecedor(c.fornecedores);
    if (a === 'editar') return formulario('Editar compra', [{ k: 'descricao', r: 'Descrição' }, { k: 'data', r: 'Data', t: 'date', meia: true }, { k: 'valor', r: 'Valor total', t: 'money', meia: true }, { k: 'nf', r: 'NF do fornecedor', meia: true }, { k: 'faturamento', r: 'Faturamento', t: 'date', meia: true }, { k: 'pedido_fornecedor', r: 'Pedido do fornecedor', meia: true }, { k: 'frete', r: 'Frete', t: 'money', meia: true }, { k: 'transportadora', r: 'Transportadora' }, { k: 'status', r: 'Situação', t: 'select', op: ['A pedir', 'Aguardando entrega', 'Recebida'] }], c, async x => { await q(db.from('compras').update(x).eq('id', c.id)); recarregar(); });
    if (a === 'avancar' && c.status === 'A pedir') {
      // pedido feito: nascem as parcelas a pagar (vencimento estimado)
      return formulario('Pedido feito', [{ k: 'pedido_fornecedor', r: 'Nº do pedido do fornecedor' }, { k: 'forma', r: 'Forma de pagamento', t: 'select', op: ['Boleto', 'Pix', 'Cartão', 'À vista'], meia: true }, { k: 'n_parcelas', r: 'Nº de parcelas', t: 'num', meia: true }, { k: 'primeiro_vencimento', r: '1º vencimento (estimado)', t: 'date', meia: true }, { k: 'intervalo_dias', r: 'Intervalo (dias)', t: 'num', meia: true, ajuda: 'Vazio = todo mês no mesmo dia' }],
        { forma: 'Boleto', n_parcelas: 1, primeiro_vencimento: somaDias(hoje(), 28) }, async x => {
          await q(db.from('compras').update({ ...x, status: 'Aguardando entrega' }).eq('id', c.id));
          if (!lancs.length) await gerarParcelas({ tipo: 'Pagar', categoria: 'Pagamento a fornecedor', descricao: `${c.fornecedores?.nome || 'Fornecedor'} – ${c.descricao || 'compra'}`, fornecedor_id: c.fornecedor_id, pessoa_nome: c.fornecedores?.nome, valor: +c.valor, n: x.n_parcelas || 1, primeiro: x.primeiro_vencimento, intervalo: x.intervalo_dias, forma: x.forma, compra_id: c.id, venda_id: c.venda_id });
          toast('Pedido feito – parcelas lançadas'); recarregar();
        });
    }
    if (a === 'avancar' && c.status === 'Aguardando entrega') {
      const abertas = lancs.filter(l => !l.pago_em), pagas = lancs.length - abertas.length;
      const campos = [{ k: 'nf', r: 'Nº da NF do fornecedor', meia: true }, { k: 'faturamento', r: 'Data do faturamento', t: 'date', meia: true },
        ...(pagas ? [] : [{ k: 'n_parcelas', r: 'Nº de parcelas', t: 'num', meia: true }, { k: 'intervalo_dias', r: 'Intervalo (dias)', t: 'num', meia: true, ajuda: 'Vazio = todo mês no mesmo dia' }, { k: 'primeiro_vencimento', r: '1º vencimento (confirme no boleto)', t: 'date' }]),
        { k: 'frete', r: 'Frete da carga (total)', t: 'money', meia: true }, { k: 'venc_frete', r: 'Pagar o frete em', t: 'date', meia: true }, { k: 'transportadora', r: 'Transportadora' }];
      return formulario('Máquina chegou', campos, { faturamento: hoje(), nf: c.nf, frete: c.frete, venc_frete: hoje(), transportadora: c.transportadora, n_parcelas: abertas.length || c.n_parcelas || 1, intervalo_dias: c.intervalo_dias, primeiro_vencimento: abertas[0]?.vencimento || c.primeiro_vencimento || somaDias(hoje(), 28) }, async x => {
        if (!x.nf || !x.faturamento) { toast('Informe o nº da NF e a data do faturamento'); throw new Error('sem NF'); }
        const { venc_frete, ...d } = x;
        await q(db.from('compras').update({ ...d, status: 'Recebida' }).eq('id', c.id));
        // as parcelas são refeitas com o vencimento de verdade (se nada foi pago ainda)
        if (!pagas && +c.valor) {
          await gerarParcelas({ tipo: 'Pagar', categoria: 'Pagamento a fornecedor', descricao: `${c.fornecedores?.nome || 'Fornecedor'} – ${c.descricao || 'compra'} – NF ${x.nf}`, fornecedor_id: c.fornecedor_id, pessoa_nome: c.fornecedores?.nome, valor: +c.valor, n: x.n_parcelas || 1, primeiro: x.primeiro_vencimento, intervalo: x.intervalo_dias, forma: c.forma || 'Boleto', compra_id: c.id, venda_id: c.venda_id });
          if (abertas.length) await q(db.from('lancamentos').delete().in('id', abertas.map(l => l.id)));
        }
        if (x.frete) await gerarParcelas({ tipo: 'Pagar', categoria: 'Frete de compra', descricao: `Frete da compra – ${c.fornecedores?.nome || ''} NF ${x.nf}`, pessoa_nome: x.transportadora, valor: x.frete, primeiro: x.venc_frete, forma: 'Pix', compra_id: c.id });
        const novos = c.destino === 'Venda' ? 0 : await paraVitrine(itens);
        toast(novos ? 'Recebida. O item está em análise na tela Hoje, falta foto e preço.' : 'Recebida – estoque atualizado'); recarregar();
      });
    }
  };
}
