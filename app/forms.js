// Formulários de cadastro e lançamento: negociação, pessoa, anúncio, produto, venda, compra e lançamento.
import { db, esc, rs, num, q, hoje, somaDias, somaMeses, fmtFone, toast, formulario, abrirModal, fecharModal, htmlCampos, lerCampos, montarPickers, apoio, limparApoio, STATUS_ABERTOS, regraPagamento, contaPagamento, guardarComprovante } from './lib.js?v=27';
import { recarregar, ir } from './app.js?v=27';

const CATEGORIAS = ['Trator', 'Implemento', 'Acessório', 'Colheitadeira', 'Pulverizador Autopropelido', 'Veículos', 'Outro'];

// ---------- negociação
export async function formNegociacao(n) {
  const parceiros = await apoio('parceiros');
  const campos = [
    { k: 'pessoa_id', r: 'Cliente', t: 'pessoa' },
    { k: 'descricao', r: 'O que procura' },
    { k: 'categoria', r: 'Categoria', t: 'select', op: ['', ...CATEGORIAS], meia: true },
    { k: 'condicao', r: 'Condição', t: 'select', op: ['', 'Novo', 'Usado', 'Tanto faz'], meia: true },
    { k: 'marca', r: 'Marca', meia: true },
    { k: 'valor_estimado', r: 'Valor estimado', t: 'money', meia: true },
    { k: 'proposta', r: 'Quanto o cliente ofereceu', t: 'money' },
    { k: 'origem', r: 'Origem', t: 'select', op: ['Direto', 'Parceiro'], meia: true },
    { k: 'parceiro_id', r: 'Parceiro', t: 'select', op: [['', '—'], ...parceiros.map(p => [p.id, p.nome])], meia: true },
    { k: 'anuncio_num', r: 'Nº do anúncio (se for de um)', t: 'num', meia: true },
    { k: 'produto_cod', r: 'Código do produto', meia: true, ph: 'ex.: TER-002' },
    { k: 'proximo_contato', r: 'Próximo contato', t: 'date', meia: true },
    { k: 'status', r: 'Situação', t: 'select', op: ['Pesquisando', 'Sem resposta', 'Adiou', 'Perdido', 'Finalizado'], meia: true },
    { k: 'como_conheceu', r: 'Como conheceu', t: 'select', op: ['', 'Facebook Marketplace', 'Vitrine (site)', 'Indicação', 'Parceiro/vendedor', 'WhatsApp', 'Rádio', 'Instagram', 'Google/Internet', 'Já sou cliente', 'Outro'] },
    { k: 'observacoes', r: 'Observações (só para você)', t: 'area' },
    { k: 'obs_cliente', r: 'Observação para o cliente (sai na cotação e no pedido)', t: 'area' },
    { k: 'divulgar', r: 'Divulgar no Procura-se da vitrine', t: 'check' },
  ];
  const v = { status: 'Pesquisando', origem: 'Direto', proximo_contato: hoje(), ...n };
  if (n.anuncio_id && !n.anuncio_num) { const a = await q(db.from('anuncios').select('numero').eq('id', n.anuncio_id).maybeSingle()); v.anuncio_num = a?.numero; }
  if (n.produto_id && !n.produto_cod) { const p = await q(db.from('produtos').select('codigo').eq('id', n.produto_id).maybeSingle()); v.produto_cod = p?.codigo; }
  formulario(n.id ? `Negociação Nº ${n.numero}` : 'Nova negociação', campos, v, async x => {
    if (!x.pessoa_id) { toast('Escolha ou cadastre o cliente'); throw new Error('sem cliente'); }
    const { anuncio_num, produto_cod, ...dados } = x;
    dados.anuncio_id = null; dados.produto_id = null;
    if (anuncio_num) { const a = await q(db.from('anuncios').select('id').eq('numero', anuncio_num).maybeSingle()); dados.anuncio_id = a?.id || null; }
    if (produto_cod) { const p = await q(db.from('produtos').select('id').ilike('codigo', produto_cod.trim()).maybeSingle()); dados.produto_id = p?.id || null; }
    if (n.id) await q(db.from('negociacoes').update(dados).eq('id', n.id));
    else { const novo = await q(db.from('negociacoes').insert(dados).select('id,pessoa_id').single()); toast('Negociação criada'); return ir(`#/pessoa/${novo.pessoa_id}?n=${novo.id}`); }
    toast('Salvo'); recarregar();
  });
}

// ---------- pessoa
export function formPessoa(p) {
  const campos = [
    { k: 'nome', r: 'Nome' }, { k: 'telefone', r: 'Telefone / WhatsApp', t: 'tel', meia: true }, { k: 'telefone2', r: 'Outro telefone', t: 'tel', meia: true },
    { k: 'cidade', r: 'Cidade', meia: true }, { k: 'uf', r: 'UF', meia: true },
    { k: 'eh_cliente', r: 'Cliente', t: 'check' }, { k: 'eh_ofertante', r: 'Ofertante (anuncia na vitrine)', t: 'check' }, { k: 'eh_parceiro', r: 'Parceiro / revenda', t: 'check' },
    { k: 'parceiro_tipo', r: 'Tipo de parceiro', t: 'select', op: ['', 'Vendedor parceiro', 'Revenda'] },
    { k: 'cpf_cnpj', r: 'CPF / CNPJ', meia: true }, { k: 'ie', r: 'Inscrição estadual', meia: true },
    { k: 'razao_social', r: 'Nome no pedido (razão social)' }, { k: 'endereco', r: 'Endereço / propriedade' }, { k: 'bairro', r: 'Bairro', meia: true }, { k: 'cep', r: 'CEP', meia: true },
    { k: 'email', r: 'E-mail' }, { k: 'observacoes', r: 'Observações', t: 'area' },
  ];
  formulario(p.id ? 'Editar pessoa' : 'Nova pessoa', campos, { eh_cliente: true, ...p }, async x => {
    if (!x.nome) { toast('Informe o nome'); throw new Error('sem nome'); }
    if (x.telefone) x.telefone = fmtFone(x.telefone); if (x.telefone2) x.telefone2 = fmtFone(x.telefone2);
    if (p.id) { await q(db.from('pessoas').update(x).eq('id', p.id)); limparApoio('parceiros'); toast('Salvo'); return recarregar(); }
    const novo = await q(db.from('pessoas').insert(x).select('id').single()); limparApoio('parceiros'); ir('#/pessoa/' + novo.id);
  });
}

// ---------- anúncio (vitrine ou usado próprio)
export function formAnuncio(a) {
  const campos = [
    { k: 'dono', r: 'De quem é', t: 'select', op: [['terceiro', 'Terceiro (comissão)'], ['particular', 'Particular do Vitor'], ['armazem', 'Estoque do Armazém']] },
    { k: 'ofertante_id', r: 'Ofertante', t: 'pessoa' },
    { k: 'categoria', r: 'Categoria', t: 'select', op: ['', ...CATEGORIAS], meia: true }, { k: 'condicao', r: 'Condição', t: 'select', op: ['Usado', 'Novo'], meia: true },
    { k: 'marca', r: 'Marca', meia: true }, { k: 'ano', r: 'Ano', meia: true },
    { k: 'descricao', r: 'Máquina (modelo e o principal)' },
    { k: 'valor', r: 'Valor divulgado', t: 'money', meia: true }, { k: 'estado', r: 'Estado de conservação', t: 'select', op: ['', 'Novo', 'Semi novo', 'Usado', 'Bom', 'Reformado'], meia: true },
    { k: 'regiao', r: 'Cidade / região', meia: true }, { k: 'horimetro', r: 'Horímetro / km', meia: true },
    { k: 'quantidade', r: 'Quantidade', t: 'num', meia: true }, { k: 'status', r: 'Situação', t: 'select', op: ['Em análise', 'Disponível', 'Reservado', 'Vendido', 'Retirado', 'Rascunho'], meia: true },
    { k: 'descricao_site', r: 'Texto do anúncio', t: 'area' },
    { k: 'p_valor_dono', r: '🔒 Quanto o dono pede', t: 'money', meia: true }, { k: 'p_menor_valor', r: '🔒 Menor valor aceito', t: 'money', meia: true },
    { k: 'p_custo', r: '🔒 Custo (se é nosso)', t: 'money', meia: true }, { k: 'p_obs', r: '🔒 Observação privada', t: 'area' },
  ];
  formulario(a.id ? `Anúncio Nº ${a.numero}` : 'Novo anúncio', campos, { dono: 'terceiro', condicao: 'Usado', quantidade: 1, status: 'Em análise', ...a }, async x => {
    const { p_valor_dono, p_menor_valor, p_custo, p_obs, ...d } = x;
    d.quantidade = d.quantidade || 1;
    let id = a.id;
    if (id) await q(db.from('anuncios').update(d).eq('id', id));
    else { d.data = hoje(); id = (await q(db.from('anuncios').insert(d).select('id').single())).id; }
    if (d.ofertante_id) await q(db.from('pessoas').update({ eh_ofertante: true }).eq('id', d.ofertante_id));
    await q(db.from('anuncios_privado').upsert({ anuncio_id: id, valor_dono: p_valor_dono, menor_valor: p_menor_valor, custo: p_custo, observacoes: p_obs }));
    toast('Salvo'); a.id ? recarregar() : ir('#/anuncio/' + id);
  });
}

// ---------- produto do Armazém (código gerado sozinho pela marca)
export async function formProduto(p) {
  const forn = await apoio('fornecedores');
  const campos = [
    { k: 'marca', r: 'Marca', meia: true }, { k: 'codigo', r: 'Código', meia: true, ajuda: p.id ? '' : 'Vazio = automático (ex.: ASU-004)' },
    { k: 'nome', r: 'Produto (modelo e medida)' },
    { k: 'fornecedor_id', r: 'Fornecedor', t: 'select', op: [['', '—'], ...forn.map(f => [f.id, f.nome])], meia: true },
    { k: 'categoria', r: 'Categoria', t: 'select', op: CATEGORIAS, meia: true },
    { k: 'codigo_fabricante', r: 'Código do fabricante', meia: true }, { k: 'preco_venda', r: 'Preço de venda', t: 'money', meia: true },
    { k: 'na_vitrine', r: 'Mostrar na vitrine quando tiver estoque', t: 'check' }, { k: 'observacoes', r: 'Observações', t: 'area' },
  ];
  formulario(p.id ? 'Editar produto' : 'Novo produto', campos, { categoria: 'Implemento', ...p }, async x => {
    if (!x.marca || !x.nome) { toast('Informe marca e produto'); throw new Error('incompleto'); }
    if (p.id) { await q(db.from('produtos').update(x).eq('id', p.id)); toast('Salvo'); return recarregar(); }
    const novo = await q(db.from('produtos').insert(x).select('id,codigo').single()); toast('Criado ' + novo.codigo); ir('#/produto/' + novo.id);
  });
}

// ---------- fornecedor
export async function formFornecedor(f) {
  if (f.id) f = await q(db.from('fornecedores').select('*').eq('id', f.id).single());
  formulario(f.id ? 'Editar fornecedor' : 'Novo fornecedor', [
    { k: 'nome', r: 'Nome curto (como aparece no app)' }, { k: 'razao_social', r: 'Razão social' },
    { k: 'cnpj', r: 'CNPJ', meia: true }, { k: 'ie', r: 'Inscrição estadual', meia: true }, { k: 'telefone', r: 'Telefone', t: 'tel' },
    { k: 'endereco', r: 'Endereço' }, { k: 'cidade', r: 'Cidade', meia: true }, { k: 'uf', r: 'UF', meia: true }, { k: 'cep', r: 'CEP' }, { k: 'observacoes', r: 'Observações', t: 'area' },
  ], f, async x => {
    if (!x.nome) { toast('Informe o nome'); throw new Error('sem nome'); }
    if (x.telefone) x.telefone = fmtFone(x.telefone);
    await q(f.id ? db.from('fornecedores').update(x).eq('id', f.id) : db.from('fornecedores').insert(x)); limparApoio('fornecedores'); toast('Fornecedor salvo'); recarregar();
  });
}

// ---------- parcelas (pagar ou receber)
export async function gerarParcelas({ tipo, categoria, descricao, fornecedor_id, pessoa_id, pessoa_nome, valor, n = 1, primeiro, intervalo, forma, compra_id, venda_id, pedido }) {
  n = Math.max(1, Math.round(n)); primeiro ||= hoje();
  const base = Math.floor(valor / n * 100) / 100;
  const linhas = [];
  for (let i = 0; i < n; i++) {
    const venc = intervalo ? somaDias(primeiro, i * intervalo) : somaMeses(primeiro, i);
    linhas.push({ data: hoje(), tipo, categoria, descricao: n > 1 ? `${descricao} – parcela ${i + 1}/${n}` : descricao, fornecedor_id: fornecedor_id || null, pessoa_id: pessoa_id || null, pessoa_nome: pessoa_nome || null, valor: i === n - 1 ? Math.round((valor - base * (n - 1)) * 100) / 100 : base, vencimento: venc, forma, parcela: n > 1 ? `${i + 1}/${n}` : null, compra_id: compra_id || null, venda_id: venda_id || null, pedido: pedido || null });
  }
  await q(db.from('lancamentos').insert(linhas));
}

// ---------- lançamento avulso (tela única: pagar ou receber, à vista ou parcelado)
export async function formLancamento(l) {
  const [cats, forn] = await Promise.all([apoio('categorias'), apoio('fornecedores')]);
  const campos = [
    { k: 'tipo', r: 'Tipo', t: 'select', op: [['Pagar', 'A pagar (despesa)'], ['Receber', 'A receber (entrada)']], meia: true },
    { k: 'categoria', r: 'Categoria', t: 'select', op: cats.map(c => c.nome), meia: true },
    { k: 'descricao', r: 'Descrição' },
    { k: 'fornecedor_id', r: 'Fornecedor (se for de cadastro)', t: 'select', op: [['', '—'], ...forn.map(f => [f.id, f.nome])], meia: true },
    { k: 'pessoa_nome', r: 'Ou nome livre', meia: true, ph: 'Posto, torneiro…' },
    { k: 'valor', r: 'Valor total', t: 'money', meia: true }, { k: 'vencimento', r: 'Vencimento (1ª)', t: 'date', meia: true },
    { k: 'n', r: 'Nº de parcelas', t: 'num', meia: true }, { k: 'intervalo', r: 'Intervalo (dias)', t: 'num', meia: true, ajuda: 'Vazio = todo mês' },
    { k: 'forma', r: 'Forma', t: 'select', op: ['Pix', 'Boleto', 'Cartão', 'Dinheiro'], meia: true },
    { k: 'pago', r: 'Já está pago', t: 'check' },
    { k: 'observacoes', r: 'Observações', t: 'area' },
  ];
  formulario('Novo lançamento', campos, { tipo: 'Pagar', vencimento: hoje(), n: 1, forma: 'Pix', categoria: 'Combustível', ...l }, async (x, c) => {
    if (!x.valor || !x.descricao) { toast('Informe descrição e valor'); throw new Error('incompleto'); }
    const nome = x.pessoa_nome || forn.find(f => f.id === x.fornecedor_id)?.nome || null;
    await gerarParcelas({ tipo: x.tipo, categoria: x.categoria, descricao: x.descricao, fornecedor_id: x.fornecedor_id, pessoa_nome: nome, valor: x.valor, n: x.n || 1, primeiro: x.vencimento, intervalo: x.intervalo, forma: x.forma });
    const arq = c.querySelector('[data-comprovante]').files[0];
    if ((x.pago || arq) && (x.n || 1) === 1) {
      const ult = await q(db.from('lancamentos').select('id').eq('descricao', x.descricao).is('pago_em', null).order('created_at', { ascending: false }).limit(1));
      if (ult[0] && arq) await guardarComprovante(ult[0].id, arq);
      if (ult[0] && x.pago) await q(db.from('lancamentos').update({ pago_em: x.vencimento || hoje(), observacoes: x.observacoes }).eq('id', ult[0].id));
    }
    toast('Lançado'); recarregar();
  }, '<label>Comprovante (foto ou PDF)</label><input type="file" accept="image/*,application/pdf" data-comprovante>');
}

// ---------- busca de item (produto pelo código ou anúncio pelo nº)
function htmlItens(itens, comCusto) {
  if (!itens.length) return '<div class="vazio">Nenhum item. Busque pelo código, nome ou nº do anúncio.</div>';
  return itens.map((i, k) => `<div class="card" style="padding:10px 12px"><div class="row"><div class="f">${i.produto ? `<span class="cod">${esc(i.produto.codigo)}</span> ` : i.anuncio ? `<span class="cod">Nº ${i.anuncio.numero}</span> ` : ''}<b>${esc(i.produto?.nome || [i.anuncio?.marca, i.anuncio?.descricao].filter(Boolean).join(' ') || i.descricao)}</b></div><button type="button" class="bt bt-o bt-mini" data-tira="${k}">Tirar</button></div>
    <div class="dupla" style="display:grid;grid-template-columns:repeat(${comCusto ? 3 : 2},minmax(0,1fr));gap:8px;margin-top:6px"><div><label>Qtd</label><input data-k="${k}" data-c="quantidade" inputmode="decimal" value="${i.quantidade ?? 1}"></div><div><label>${comCusto ? 'Preço un.' : 'Custo un.'}</label><input data-k="${k}" data-c="valor_unit" inputmode="decimal" value="${i.valor_unit != null ? String(i.valor_unit).replace('.', ',') : ''}"></div>${comCusto ? `<div><label>Custo un.</label><input data-k="${k}" data-c="custo_unit" inputmode="decimal" value="${i.custo_unit != null ? String(i.custo_unit).replace('.', ',') : ''}"></div>` : ''}</div></div>`).join('');
}
function ligarItens(raiz, itens, comCusto, aoMudar) {
  const box = raiz.querySelector('[data-itens]'), inp = raiz.querySelector('[data-buscaitem]'), ops = raiz.querySelector('[data-opitens]');
  const desenhar = () => { box.innerHTML = htmlItens(itens, comCusto); aoMudar?.(); };
  box.oninput = e => { const t = e.target; if (t.dataset.k != null) { itens[+t.dataset.k][t.dataset.c] = num(t.value); aoMudar?.(); } };
  box.onclick = e => { const b = e.target.closest('[data-tira]'); if (b) { itens.splice(+b.dataset.tira, 1); desenhar(); } };
  let tm;
  inp.oninput = () => {
    clearTimeout(tm);
    tm = setTimeout(async () => {
      const s = inp.value.trim(); if (s.length < 2) { ops.hidden = true; return; }
      const n = parseInt(s, 10);
      const [ps, as, est] = await Promise.all([
        q(db.from('produtos').select('id,codigo,nome,marca,preco_venda,fornecedor_id').or(`codigo.ilike.%${s}%,nome.ilike.%${s}%,marca.ilike.%${s}%`).limit(8)),
        q(db.from('anuncios').select('id,numero,descricao,marca,valor,dono,produto_id').or(isNaN(n) ? `descricao.ilike.%${s}%` : `numero.eq.${n}`).in('status', ['Disponível', 'Reservado', 'Em análise']).is('produto_id', null).limit(6)),
        q(db.from('produto_estoque').select('*')),
      ]);
      const E = Object.fromEntries(est.map(e => [e.produto_id, e]));
      ops.innerHTML = ps.map(p => `<button type="button" data-p="${p.id}"><span class="cod">${esc(p.codigo)}</span> ${esc(p.nome)} <span style="color:var(--tx2)">· ${esc(p.marca)} · estoque ${+(E[p.id]?.estoque || 0)}</span></button>`).join('')
        + as.map(a => `<button type="button" data-a="${a.id}"><span class="cod">Nº ${a.numero}</span> ${esc([a.marca, a.descricao].filter(Boolean).join(' '))} <span style="color:var(--tx2)">· ${a.dono === 'armazem' ? 'usado do Armazém' : 'vitrine'}</span></button>`).join('')
        || '<div class="vazio" style="padding:10px">Nada encontrado.</div>';
      ops.hidden = false;
      ops.onclick = async e => {
        const bp = e.target.closest('[data-p]'), ba = e.target.closest('[data-a]');
        if (bp) { const p = ps.find(x => x.id === bp.dataset.p); itens.push({ produto: p, quantidade: 1, valor_unit: comCusto ? p.preco_venda : E[p.id]?.ultimo_custo, custo_unit: E[p.id]?.ultimo_custo ?? null }); }
        if (ba) { const a = as.find(x => x.id === ba.dataset.a); const pv = await q(db.from('anuncios_privado').select('custo').eq('anuncio_id', a.id).maybeSingle()); itens.push({ anuncio: a, quantidade: 1, valor_unit: comCusto ? a.valor : pv?.custo, custo_unit: pv?.custo ?? null }); }
        inp.value = ''; ops.hidden = true; desenhar();
      };
    }, 220);
  };
  desenhar();
}
const BUSCA_ITEM = `<label>Adicionar item</label><input data-buscaitem placeholder="Código (ASU-002), nome ou nº do anúncio" autocomplete="off"><div class="opcoes" data-opitens hidden></div><div data-itens style="margin-top:8px"></div>`;

// ---------- venda (item a item, pelo código)
export async function formVenda({ negociacao, pessoa_id, itens = [], destino, forma, frete, outras, comissao, prazo, freteTxt, jurosIncluso }) {
  const [formas, parceiros] = await Promise.all([apoio('formas'), apoio('parceiros')]);
  itens = itens.map(i => ({ ...i }));
  if (negociacao && !itens.length && negociacao.anuncio_id) {
    const a = await q(db.from('anuncios').select('id,numero,descricao,marca,valor,dono').eq('id', negociacao.anuncio_id).single());
    const pv = await q(db.from('anuncios_privado').select('custo').eq('anuncio_id', a.id).maybeSingle());
    itens.push({ anuncio: a, quantidade: 1, valor_unit: a.valor, custo_unit: pv?.custo ?? null });
  }
  if (negociacao && !itens.length && negociacao.produto_id) {
    const p = await q(db.from('produtos').select('*').eq('id', negociacao.produto_id).single());
    const e = await q(db.from('produto_estoque').select('*').eq('produto_id', p.id).maybeSingle());
    itens.push({ produto: p, quantidade: negociacao.quantidade || 1, valor_unit: p.preco_venda, custo_unit: e?.ultimo_custo ?? null });
  }
  const dono = itens[0]?.anuncio?.dono;
  destino ||= dono && dono !== 'armazem' ? 'vitor_vip' : 'armazem';
  const campos = [
    { k: 'pessoa_id', r: 'Cliente', t: 'pessoa' },
    { k: 'destino', r: 'Lado', t: 'select', op: [['armazem', 'Armazém (CNPJ)'], ['vitor_vip', 'Vitor Vip (comissão / particular)']], meia: true },
    { k: 'data', r: 'Data do fechamento', t: 'date', meia: true },
    { k: 'forma_pagamento', r: 'Forma de pagamento', t: 'select', op: formas.map(f => f.nome).filter(f => f !== 'PIX / Dinheiro / Boleto'), meia: true },
    { k: 'vencimento_cliente', r: '1º vencimento / recebimento', t: 'date', meia: true },
    { k: 'somar_juros', r: 'Somar os juros do boleto ao preço', t: 'check' },
    { k: 'prazo_entrega', r: 'Prazo de entrega (dias)', meia: true },
    { k: 'frete', r: 'Frete', t: 'money', meia: true }, { k: 'outras_despesas', r: 'Outras despesas', t: 'money', meia: true },
    { k: 'parceiro_id', r: 'Parceiro', t: 'select', op: [['', '—'], ...parceiros.map(p => [p.id, p.nome])], meia: true },
    { k: 'comissao_parceiro', r: 'Comissão do parceiro', t: 'money', meia: true },
    { k: 'comissao_recebida', r: 'Comissão recebida (só Vitor Vip, quando é comissão)', t: 'money' },
    { k: 'troca_descricao', r: 'Usado recebido na troca (se tiver)' }, { k: 'troca_valor', r: 'Valor da troca', t: 'money' },
    { k: 'observacoes', r: 'Observação (sai no pedido)', t: 'area' },
    { k: 'gerar_compra', r: 'Gerar pedido de compra dos itens sem estoque', t: 'check' },
    { k: 'montagem', r: 'Precisa de montagem', t: 'check' },
  ];
  const v = { pessoa_id: pessoa_id || negociacao?.pessoa_id, destino, data: hoje(), forma_pagamento: forma && forma !== 'PIX / Dinheiro / Boleto' ? forma : 'Pix', frete, outras_despesas: outras, comissao_parceiro: comissao, somar_juros: !jurosIncluso, prazo_entrega: prazo, vencimento_cliente: hoje(), parceiro_id: negociacao?.parceiro_id || '', gerar_compra: destino === 'armazem' };
  const c = abrirModal(negociacao ? `Fechar negócio · Nº ${negociacao.numero}` : 'Nova venda', `<form class="form">${htmlCampos(campos.slice(0, 1), v)}${BUSCA_ITEM}<div class="card destaque" data-total style="margin-top:8px"></div>${htmlCampos(campos.slice(1), v)}<div class="bts" style="margin-top:18px"><button type="button" class="bt bt-o" data-cancel>Cancelar</button><button class="bt bt-p">Salvar venda</button></div></form>`);
  montarPickers(c);
  const somaItens = k => itens.reduce((s, i) => s + (i.quantidade || 0) * (i[k] || 0), 0);
  const campo = k => c.querySelector('#f_' + k);
  const formaDe = nome => formas.find(f => f.nome === nome);
  const conta = () => contaPagamento(formaDe(campo('forma_pagamento').value), { itens: somaItens('valor_unit'), troca: num(campo('troca_valor').value) || 0, somarJuros: campo('somar_juros').checked, data: campo('data').value || hoje() });
  const tot = () => {
    const p = conta(), cus = somaItens('custo_unit'), arm = campo('destino').value === 'armazem';
    campo('somar_juros').closest('label').style.display = arm && p.juros + regraPagamento(formaDe(campo('forma_pagamento').value), hoje()).juros > 0 ? '' : 'none';
    const total = arm ? p.total : somaItens('valor_unit'), taxa = arm ? p.taxa : 0;
    const extra = !arm ? '' : p.boleto && p.parcelas > 1 ? `${p.parcelas}x a cada 28 dias${p.juros ? ` · juros ${rs(p.juros)}` : ''}` : p.juros ? `Juros ${rs(p.juros)}` : p.cartao ? `Taxa do cartão ${rs(p.taxa)} · cai na conta ${rs(p.receber)}` : '';
    c.querySelector('[data-total]').innerHTML = `<div class="row"><div class="f"><div class="s">Total</div><b style="font-size:20px">${rs(total)}</b></div><div class="f"><div class="s">Custo</div><b>${rs(cus)}</b></div><div class="f"><div class="s">Margem bruta</div><b>${rs(total - cus - taxa)}</b></div></div>${extra ? `<div class="s" style="margin-top:6px">${extra}</div>` : ''}`;
  };
  const acertaVenc = () => { campo('vencimento_cliente').value = regraPagamento(formaDe(campo('forma_pagamento').value), campo('data').value || hoje()).primeiro; };
  acertaVenc();
  c.addEventListener('change', e => { if (['f_forma_pagamento', 'f_data'].includes(e.target.id)) acertaVenc(); if (/^f_(forma_pagamento|data|somar_juros|destino)$/.test(e.target.id)) tot(); });
  c.addEventListener('input', e => { if (e.target.id === 'f_troca_valor') tot(); });
  ligarItens(c, itens, true, tot);
  c.querySelector('[data-cancel]').onclick = fecharModal;
  c.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const x = lerCampos(c, campos);
    if (!x.pessoa_id) return toast('Escolha o cliente');
    if (!itens.length) return toast('Adicione ao menos um item');
    const b = c.querySelector('.bt-p'); b.disabled = true; b.textContent = 'Salvando…';
    try {
      const arm = x.destino === 'armazem', pg = conta();
      const valor = arm ? pg.total : somaItens('valor_unit');
      const custo = itens.reduce((s, i) => s + (i.quantidade || 0) * (i.custo_unit || 0), 0);
      const desc = itens.map(i => (i.quantidade > 1 ? i.quantidade + '× ' : '') + (i.produto?.nome || [i.anuncio?.marca, i.anuncio?.descricao].filter(Boolean).join(' ') || i.descricao)).join(' + ');
      let numero = null;
      if (x.destino === 'armazem') { const ult = await q(db.from('vendas').select('numero').not('numero', 'is', null).order('numero', { ascending: false }).limit(1)); numero = (ult[0]?.numero || 148) + 1; }
      const { somar_juros, gerar_compra, ...dados } = x;
      // o mesmo item pode ser produto (estoque) e anúncio (vitrine): liga os dois para baixar nos dois lugares
      for (const i of itens) {
        if (i.anuncio && !i.produto) { const an = await q(db.from('anuncios').select('produtos!anuncios_produto_id_fkey(id,codigo,nome,fornecedor_id)').eq('id', i.anuncio.id).single()); if (an.produtos) i.produto = an.produtos; }
        else if (i.produto && !i.anuncio) { const an = await q(db.from('anuncios').select('id,numero,descricao,marca,valor,dono').eq('produto_id', i.produto.id).in('status', ['Disponível', 'Reservado']).limit(1)); if (an[0]) i.anuncio = an[0]; }
      }
      const cfg = arm ? (await q(db.from('config').select('valor').eq('chave', 'parametros').maybeSingle()))?.valor : null;
      const imposto = arm ? Math.max(0, Math.round((valor - pg.taxa - custo) * (+cfg?.ir_csll || 0) * 100) / 100) : null;   // só referência
      const venda = await q(db.from('vendas').insert({ ...dados, imposto, frete_por_conta: freteTxt || null, previsao_entrega: /^\d+( dias?)?$/.test(x.prazo_entrega || '') ? somaDias(x.data, parseInt(x.prazo_entrega)) : null, numero, descricao: desc, valor, custo, taxa_cartao: arm ? pg.taxa : 0, negociacao_id: negociacao?.id || null, anuncio_id: itens.find(i => i.anuncio)?.anuncio.id || null, recebimento: x.destino === 'vitor_vip' ? 'Recebido' : 'A receber', status_entrega: x.destino === 'vitor_vip' ? null : 'A entregar', condicao_pagamento: x.forma_pagamento + (arm && pg.boleto && pg.parcelas > 1 ? ' a cada 28 dias' : '') + (arm && pg.juros ? ` (juros ${rs(pg.juros)})` : '') }).select('id').single());
      await q(db.from('venda_itens').insert(itens.map(i => ({ venda_id: venda.id, produto_id: i.produto?.id || null, anuncio_id: i.anuncio?.id || null, descricao: i.produto?.nome || [i.anuncio?.marca, i.anuncio?.descricao].filter(Boolean).join(' ') || i.descricao, quantidade: i.quantidade || 1, valor_unit: i.valor_unit, custo_unit: i.custo_unit }))));
      for (const i of itens.filter(i => i.anuncio)) {
        const [an, vs] = await Promise.all([q(db.from('anuncios').select('quantidade').eq('id', i.anuncio.id).single()), q(db.from('venda_itens').select('quantidade').eq('anuncio_id', i.anuncio.id))]);
        if (vs.reduce((s, x) => s + (+x.quantidade || 0), 0) >= (an.quantidade || 1)) await q(db.from('anuncios').update({ status: 'Vendido' }).eq('id', i.anuncio.id));
      }
      if (negociacao) await q(db.from('negociacoes').update({ status: 'Finalizado' }).eq('id', negociacao.id));
      const p = await q(db.from('pessoas').select('nome').eq('id', x.pessoa_id).single());
      if (x.destino === 'armazem') {
        // contas a receber: cartão entra líquido (a taxa fica na venda); boleto entra com juros, a cada 28 dias
        if (pg.receber > 0) await gerarParcelas({ tipo: 'Receber', categoria: 'Recebimento de vendas', descricao: `Pedido ${numero} – ${desc}`, pessoa_id: x.pessoa_id, pessoa_nome: p.nome, valor: pg.receber, n: pg.parcelas, primeiro: x.vencimento_cliente || pg.primeiro, intervalo: pg.intervalo, forma: pg.tipo, venda_id: venda.id, pedido: String(numero) });
        if (x.comissao_parceiro) await gerarParcelas({ tipo: 'Pagar', categoria: 'Comissões', descricao: `Comissão pd. ${numero}`, pessoa_nome: parceiros.find(z => z.id === x.parceiro_id)?.nome, valor: x.comissao_parceiro, primeiro: x.vencimento_cliente || x.data, forma: 'Pix', venda_id: venda.id, pedido: String(numero) });
        // frete e outras despesas da venda já entram no contas a pagar (dá para mudar data e valor no Financeiro)
        const vencDesp = /^\d+( dias?)?$/.test(x.prazo_entrega || '') ? somaDias(x.data, parseInt(x.prazo_entrega)) : x.vencimento_cliente || x.data;
        if (x.frete) await gerarParcelas({ tipo: 'Pagar', categoria: 'Fretes', descricao: `Frete pd. ${numero}`, valor: x.frete, primeiro: vencDesp, forma: 'Pix', venda_id: venda.id, pedido: String(numero) });
        if (x.outras_despesas) await gerarParcelas({ tipo: 'Pagar', categoria: 'Despesas da venda', descricao: `Outras despesas pd. ${numero}`, valor: x.outras_despesas, primeiro: vencDesp, forma: 'Pix', venda_id: venda.id, pedido: String(numero) });
        if (gerar_compra) {
          const est = await q(db.from('produto_estoque').select('*'));
          const E = Object.fromEntries(est.map(z => [z.produto_id, +z.estoque]));
          const faltam = itens.filter(i => i.produto ? (E[i.produto.id] || 0) < 0 : !i.anuncio);
          const porForn = {};
          faltam.forEach(i => (porForn[i.produto?.fornecedor_id || i.fornecedor_id || ''] ||= []).push(i));
          for (const [fid, its] of Object.entries(porForn)) {
            const compra = await q(db.from('compras').insert({ data: hoje(), fornecedor_id: fid || null, descricao: its.map(i => i.produto?.nome || i.descricao).join(' + '), valor: its.reduce((s, i) => s + (i.quantidade || 1) * (i.custo_unit || 0), 0), destino: 'Venda', status: 'A pedir', numero: String(numero), venda_id: venda.id }).select('id').single());
            await q(db.from('compra_itens').insert(its.map(i => ({ compra_id: compra.id, produto_id: i.produto?.id || null, descricao: i.produto?.nome || i.descricao, quantidade: i.quantidade || 1, valor_unit: i.custo_unit }))));
          }
          if (faltam.length) toast('Pedido de compra criado (A pedir)');
        }
      }
      if (x.troca_descricao) {
        // usado da troca vira anúncio "Em análise": falta só foto e preço para publicar
        const us = await q(db.from('anuncios').insert({ data: hoje(), dono: arm ? 'armazem' : 'particular', categoria: 'Implemento', condicao: 'Usado', descricao: x.troca_descricao, valor: x.troca_valor, quantidade: 1, status: 'Em análise' }).select('id,numero').single());
        await q(db.from('anuncios_privado').upsert({ anuncio_id: us.id, custo: x.troca_valor, observacoes: `Recebido na troca de ${p.nome}${numero ? ' (venda ' + numero + ')' : ''}` }));
      }
      fecharModal(); toast(x.troca_descricao ? 'Venda salva. O usado da troca está em análise na tela Hoje.' : 'Venda salva'); ir('#/venda/' + venda.id);
    } catch (err) { console.error(err); b.disabled = false; b.textContent = 'Salvar venda'; }
  };
}

// ---------- pedido de compra (para estoque ou para uma venda)
export async function formCompra({ itens = [], fornecedor_id, destino = 'Estoque', venda_id }) {
  const forn = await apoio('fornecedores');
  itens = itens.map(i => ({ ...i }));
  const campos = [
    { k: 'fornecedor_id', r: 'Fornecedor', t: 'select', op: [['', '—'], ...forn.map(f => [f.id, f.nome])], meia: true },
    { k: 'destino', r: 'Para', t: 'select', op: ['Estoque', 'Venda'], meia: true },
    { k: 'data', r: 'Data', t: 'date', meia: true }, { k: 'frete', r: 'Frete (total da carga)', t: 'money', meia: true },
    { k: 'transportadora', r: 'Transportadora' }, { k: 'condicao', r: 'Condição combinada', ph: 'ex.: 28/56/84' },
  ];
  const c = abrirModal('Pedido de compra', `<form class="form">${htmlCampos(campos, { fornecedor_id: fornecedor_id || '', destino, data: hoje() })}${BUSCA_ITEM}<div class="card destaque" data-total style="margin-top:8px"></div><div class="ajuda">A compra nasce “A pedir”. Quando fizer o pedido ao fornecedor, toque em “Pedido feito” para lançar as parcelas; quando a máquina chegar, em “Recebida”: aí ela entra no estoque.</div><div class="bts" style="margin-top:18px"><button type="button" class="bt bt-o" data-cancel>Cancelar</button><button class="bt bt-p">Salvar pedido</button></div></form>`);
  const tot = () => { c.querySelector('[data-total]').innerHTML = `<div class="s">Total</div><b style="font-size:20px">${rs(itens.reduce((s, i) => s + (i.quantidade || 0) * (i.valor_unit || 0), 0))}</b>`; };
  ligarItens(c, itens, false, tot);
  c.querySelector('[data-cancel]').onclick = fecharModal;
  c.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const x = lerCampos(c, campos);
    if (!itens.length) return toast('Adicione ao menos um item');
    if (!x.fornecedor_id) x.fornecedor_id = itens.find(i => i.produto?.fornecedor_id)?.produto.fornecedor_id || null;
    const compra = await q(db.from('compras').insert({ ...x, venda_id: venda_id || null, status: 'A pedir', descricao: itens.map(i => (i.quantidade > 1 ? i.quantidade + '× ' : '') + (i.produto?.nome || i.anuncio?.descricao || i.descricao)).join(' + '), valor: itens.reduce((s, i) => s + (i.quantidade || 0) * (i.valor_unit || 0), 0) }).select('id').single());
    await q(db.from('compra_itens').insert(itens.map(i => ({ compra_id: compra.id, produto_id: i.produto?.id || null, anuncio_id: i.anuncio?.id || null, descricao: i.produto?.nome || i.anuncio?.descricao || i.descricao, quantidade: i.quantidade || 1, valor_unit: i.valor_unit, vai_vitrine: x.destino === 'Estoque' }))));
    fecharModal(); toast('Pedido de compra criado'); ir('#/compra/' + compra.id);
  };
}
