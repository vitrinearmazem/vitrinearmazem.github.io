// Documentos em PDF: cotação, pedido de venda, proposta (financiamento) e ordem de faturamento. Mesmo conteúdo dos PDFs antigos.
import { db, esc, q, hoje, dBR, dParse, somaDias, num, toast, fmtFone, linkWa, formulario, abrirModal, fecharModal } from './lib.js?v=34';
import { calcula } from './sim.js?v=34';

const AZUL = '#0E4D8A', CINZA = '#5B6570', BORDA = '#C9CDD1';
const brl = v => 'R$ ' + (Math.round((+v || 0) * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const s_ = v => String(v ?? '').trim();
const semImport = t => s_(t).replace(/^Importado do comercial em [\d/]+\s*(\|\s*)?/i, '');
const dig = v => s_(v).replace(/\D/g, '');
export const fmtDoc = v => { const d = dig(v); return d.length === 14 ? d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : s_(v); };
const fmtIE = v => { const d = dig(v); return d.length === 12 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{3})/, '$1.$2.$3.$4') : s_(v); };
export function prazoTxt(p, base, semData) {
  const s = s_(p), m = s.match(/^(\d+)\s*(dias?)?$/i); if (!m) return s;
  const n = +m[1], d = n + (n === 1 ? ' dia' : ' dias');
  return semData ? 'Por volta de ' + d : `${d} – previsão por volta de ${dBR(somaDias(base || hoje(), n))}`;
}
export function extenso(valor) {
  const u = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const dz = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'], ct = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const c3 = n => { if (!n) return ''; if (n === 100) return 'cem'; const p = [], c = Math.floor(n / 100), r = n % 100; if (c) p.push(ct[c]); if (r) p.push(r < 20 ? u[r] : dz[Math.floor(r / 10)] + (r % 10 ? ' e ' + u[r % 10] : '')); return p.join(' e '); };
  const tot = Math.round(valor * 100), int = Math.floor(tot / 100), cent = tot % 100, ped = []; let resto = int;
  [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil'], [1, '', '']].forEach(([d, s, p]) => { const k = Math.floor(resto / d); resto %= d; if (k) ped.push({ k, t: d === 1e3 && k === 1 ? 'mil' : c3(k) + (s ? ' ' + (k === 1 ? s : p) : '') }); });
  let t = ''; ped.forEach((p, i) => { t += (i ? (i === ped.length - 1 && (p.k < 100 || p.k % 100 === 0) ? ' e ' : ', ') : '') + p.t; });
  if (int) t += (int >= 1e6 && int % 1e6 === 0 ? ' de' : '') + (int === 1 ? ' real' : ' reais');
  if (cent) t += (int ? ' e ' : '') + c3(cent) + (cent === 1 ? ' centavo' : ' centavos');
  return t || 'zero reais';
}

// ---------- blocos
const lay = (cor = BORDA) => ({ hLineWidth: () => .6, vLineWidth: () => .6, hLineColor: () => cor, vLineColor: () => cor, paddingLeft: () => 6, paddingRight: () => 6, paddingTop: () => 4, paddingBottom: () => 4 });
const sec = t => ({ text: t, bold: true, color: AZUL, fontSize: 8.5, margin: [0, 10, 0, 4] });
const par = (r, v) => ({ text: [{ text: r + ' ', bold: true }, s_(v)] });
const tab = (widths, body, extra = {}) => ({ table: { widths, body }, layout: lay(), ...extra });
const faixa = f => ({ table: { widths: ['*'], body: [[{ text: ['Máquinas e implementos novos e usados: confira a vitrine completa em ', { text: 'vitrinearmazem.com.br', bold: true }], alignment: 'center', color: AZUL, fontSize: f }]] }, layout: lay(AZUL) });
const cabecalho = (x, titulo, sub) => [
  { columns: [
    { image: 'logo', width: 48 },
    { width: '*', margin: [8, 2, 0, 0], stack: [{ text: 'ARMAZÉM DO AGRO', bold: true, color: AZUL, fontSize: 12 }, { text: `${x.emp.razao_social} · CNPJ ${x.emp.cnpj} · IE ${x.emp.ie}\n${x.emp.endereco_doc}\n${x.emp.whatsapp} · ${x.emp.email} · ${x.emp.extra}`, fontSize: 7, color: CINZA }] },
    { width: 135, alignment: 'right', stack: [{ text: titulo, bold: true, fontSize: 9.5 }, { text: 'Nº ' + x.numero, bold: true, color: AZUL, fontSize: 16 }, { text: sub, fontSize: 7.5, color: CINZA }] },
  ] },
  { canvas: [{ type: 'line', x1: 0, y1: 4, x2: 527, y2: 4, lineWidth: 1.5, lineColor: AZUL }] }];
const blocoCliente = x => [sec('CLIENTE'), tab(['55%', '45%'], [
  [par('Nome:', x.cli.nome), par('CPF/CNPJ:', fmtDoc(x.cli.doc))], [par('Inscr. Estadual:', fmtIE(x.cli.ie)), par('Telefone:', x.cli.tel)],
  [{ ...par('Endereço / Propriedade:', x.cli.endereco), colSpan: 2 }, {}], ...(x.cli.email ? [[{ ...par('E-mail:', x.cli.email), colSpan: 2 }, {}]] : [])])];
const blocoItens = x => [sec(x.itens.length > 1 ? 'ITENS' : 'ITEM'), tab([28, '*', 82, 88], [
  ['Qtd', 'Descrição', 'Valor unit.', 'Total'].map((t, i) => ({ text: t, bold: true, fillColor: '#EEF3F8', alignment: i > 1 ? 'right' : 'left' })),
  ...x.itens.map(i => [String(i.qtd), { stack: [i.desc, ...(i.info ? [{ text: i.info, fontSize: 7.5, color: CINZA, margin: [0, 1, 0, 0] }] : [])] }, { text: brl(i.unit), alignment: 'right' }, { text: brl(i.total), alignment: 'right' }]),
  ...(x.itens.length > 1 ? [[{ text: 'Total', colSpan: 3, bold: true, alignment: 'right' }, {}, {}, { text: brl(x.total), bold: true, alignment: 'right' }]] : [])])];
const condicoes = (l, t = 'CONDIÇÕES') => [sec(t), { text: l.map((s, i) => `${i + 1}. ${s}`).join('\n'), fontSize: 8, color: '#3A434B' }];
function pagamento(x) {
  let f;
  if (x.financ) f = (x.entrada > 0 ? `Entrada ${brl(x.entrada)}${x.fin.forma_entrada ? ` (${x.fin.forma_entrada})` : ''} + ` : '') + `financiado ${brl(x.financiado)}${x.fin.banco ? ' – ' + x.fin.banco : ''}`;
  else f = (x.v.condicao_pagamento || x.v.forma_pagamento || 'A combinar') + (x.troca ? ' – ' + brl(x.total - x.troca) : '');
  const b = [[{ text: [f, ...(x.venc ? ['   ·   ', { text: x.venc[0] + ' ', bold: true }, x.venc[1]] : [])] }, { text: brl(x.total), bold: true, alignment: 'right' }]];
  if (x.troca) b.push([{ text: `Equipamento usado recebido como parte do pagamento: ${s_(x.v.troca_descricao)} – ${brl(x.troca)}`, colSpan: 2 }, {}]);
  return [sec('FORMA DE PAGAMENTO'), tab(['*', 100], b)];
}
const base = (content, extra = {}) => ({ pageSize: 'A4', pageMargins: [34, 28, 34, 28], defaultStyle: { font: 'Roboto', fontSize: 9, color: '#1D2329' }, images: {}, content, ...extra });

export function docPedido(x) {
  const c = [];
  if (x.troca) c.push('O equipamento usado é recebido no estado em que se encontra, avaliado em comum acordo, e passa a ser do Armazém do Agro na entrega do equipamento novo.');
  if (x.financ) c.push('A entrega do equipamento fica condicionada à aprovação e liberação do crédito pelo agente financeiro.');
  c.push('O prazo de entrega depende da disponibilidade do fabricante; eventuais atrasos serão comunicados ao cliente.', 'Este pedido confirma a negociação entre as partes nas condições acima.');
  const ass = (a, b) => ({ width: '45%', alignment: 'center', fontSize: 8, stack: [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 230, y2: 0, lineWidth: .7 }] }, { text: a, margin: [0, 4, 0, 0] }, b] });
  return base([...cabecalho(x, 'PEDIDO DE VENDA', x.dataTxt), faixa(8), ...blocoCliente(x), ...blocoItens(x), ...pagamento(x),
    sec('ENTREGA'), tab(['55%', '45%'], [[par('Prazo:', x.prazo || 'A combinar'), par('Frete:', x.v.frete_por_conta || 'A combinar')], [{ ...par('Local de entrega:', x.v.local_entrega || x.cli.endereco || 'A combinar'), colSpan: 2 }, {}]]),
    ...(x.obs.length ? [sec('OBSERVAÇÕES'), tab(['*'], x.obs.map(o => [o]))] : []), ...condicoes(c),
    { unbreakable: true, stack: [{ columns: [ass('ARMAZÉM DO AGRO', 'Vitor Hernandes Plaza'), { width: '*', text: '' }, ass(x.cli.nome, 'Cliente')], margin: [0, 46, 0, 0] }] }]);
}
export function docOrdem(x) {
  const cp = x.compra, soma = x.pagtos.reduce((s, p) => s + p.valor, 0);
  return base([...cabecalho(x, 'ORDEM DE FATURAMENTO', `Venda de ${x.dataTxt}\nEmitida em ${dBR(hoje())}`), faixa(8), ...blocoCliente(x), ...blocoItens(x),
    sec('DADOS DA COMPRA'), cp ? tab(['40%', '30%', '30%'], [[cp.recebidoDe ? par('Usado recebido em troca de:', cp.recebidoDe) : par('Fornecedor:', cp.fornecedor), par('NF de compra:', cp.nf || 'não informada'), par('Faturamento:', cp.faturamento || 'não informado')]]) : tab(['*'], [['Venda sem compra vinculada (ex.: usado recebido em troca).']]),
    ...(x.pagtos.length ? [sec('FORMA DE PAGAMENTO'), tab(['*', 100], [...x.pagtos.map(p => [p.txt, { text: brl(p.valor), alignment: 'right' }]), [{ text: 'Total', bold: true, alignment: 'right' }, { text: brl(soma), bold: true, alignment: 'right' }]])] : pagamento(x)),
    ...condicoes(['Emitir a NF de venda conforme esta ordem.', 'Dados da máquina (série/chassi e classificação fiscal) conforme a NF de compra.', `Enviar a NF (PDF e XML) para ${x.emp.email}${x.cli.email ? ` e para o cliente (${x.cli.email})` : ''}.`], 'INSTRUÇÕES PARA O ESCRITÓRIO')]);
}
export function docProposta(x) {
  const fb = x.fab, N = x.cli.nome.toUpperCase(), cb = x.emp.conta_banco || {}, C = '#9AA3AB', T = (w, b, m = 8) => ({ table: { widths: w, body: b }, layout: lay(C), margin: [0, m, 0, 0] });
  const th = t => ({ text: t, bold: true, fillColor: '#E6E9EC', alignment: 'center' }), R = t => ({ text: t, alignment: 'right' }), M = t => ({ text: s_(t), alignment: 'center' });
  const res = (t, v, b) => [{ text: '', colSpan: 2, border: [false, false, false, false] }, {}, { text: t, colSpan: 4, alignment: 'right', bold: !!b }, {}, {}, {}, { text: brl(v), alignment: 'right', bold: !!b }];
  const bancoL = (t, a, b, c) => [{ text: [{ text: t, bold: true }, ' Banco: ' + s_(a)] }, 'Agência: ' + (s_(b) || 'X'), 'Conta bancária: ' + (s_(c) || 'X')];
  return base([{ text: 'PROPOSTA DE VENDA', bold: true, fontSize: 13, alignment: 'center' },
    T(['68%', '32%'], [[{ stack: [{ text: 'ARMAZEM IMPLEMENTOS AGRICOLAS LTDA', bold: true }, { text: [{ text: 'Endereço: ', bold: true }, 'RUA SEBASTIÃO RODRIGUES GOULART, 45   ', { text: 'Cidade: ', bold: true }, 'SAO JOSE DO RIO PRETO'] }, par('CNPJ:', x.emp.cnpj), par('Email:', x.emp.email), par('Fone:', x.emp.whatsapp)] }, { stack: [par('Nº:', String(x.numero).padStart(6, '0')), ' ', par('Data de emissão:', dBR(hoje()))] }]]),
    T(['*'], [[{ stack: [par('Emissor da ordem:', N), x.cli.endereco, par('CPF/CNPJ:', fmtDoc(x.cli.doc)), par('Fone:', x.cli.tel), par('E-MAIL:', x.cli.email)] }]]),
    T([40, 46, '*', 24, 22, 66, 70], [['Item', 'Material', 'Denominação do Item', 'Qtd.', 'UV', 'Preço Unitário', 'Preço Total'].map(th),
      ...x.itens.map((i, k) => [M(String((k + 1) * 10).padStart(6, '0')), M(k ? '' : x.fin.codigo), { stack: [i.desc + (!k && x.fin.finame ? ' - FINAME ' + x.fin.finame : ''), ...(!k && x.fin.ncm ? ['Classificação Fiscal: ' + x.fin.ncm] : []), ...(!k && fb ? [{ text: 'Dados do Fabricante', bold: true }, { text: `Razão Social: ${fb.razao_social || fb.nome}${fb.endereco ? ' - Endereço: ' + fb.endereco : ''}${fb.cidade ? ' Cidade: ' + [fb.cidade, fb.uf].filter(Boolean).join(' - ') : ''}${fb.cnpj ? ' CNPJ: ' + fb.cnpj : ''}${fb.telefone ? ' Fone: ' + fb.telefone : ''}` }] : [])] }, M(i.qtd), M('UN'), R(brl(i.unit)), R(brl(i.total))]),
      res('Valor com recurso próprio', x.troca + x.entrada), res('Valor para financiamento', x.financiado), res('Preço total', x.total, 1)], 10),
    T(['*'], [[{ stack: [par('Local de Entrega:', N), x.v.local_entrega || x.cli.endereco, { text: [{ text: 'CPF/CNPJ: ', bold: true }, fmtDoc(x.cli.doc) + '   ', { text: 'Fone: ', bold: true }, s_(x.cli.tel)] }, par('IE:', fmtIE(x.cli.ie))] }]]),
    T(['*', '22%', '28%'], [[{ ...par('O faturamento será realizado por:', 'ARMAZEM IMPLEMENTOS AGRICOLAS LTDA'), colSpan: 3 }, {}, {}], bancoL('', cb.banco, cb.agencia, cb.conta), bancoL('Instituição financeira:', x.fin.banco, x.fin.agencia, x.fin.conta), [{ ...par('Condição de pagamento:', 'FINANCIAMENTO'), colSpan: 3 }, {}, {}]]),
    { text: 'Comprometo-me a usar e aplicar os produtos deste pedido exclusivamente nas atividades agropecuárias concordando também com a sujeição deste pedido às condições gerais.', margin: [0, 12, 0, 0] },
    { text: 'DECLARAÇÃO', bold: true, alignment: 'center', margin: [0, 8, 0, 6] },
    { alignment: 'justify', text: `Declaramos ainda sob as penas de lei, que os produtos objeto deste pedido, não foram e nem serão financiados em quaisquer outras instituições, podendo assim, serem gravadas com exclusividade pelo título que materializar o crédito concedido pelo(a) ${x.fin.banco || 'instituição financeira'} para aquisição, responsabilizando-me (nos) pelo que possa ocorrer por falha ou omissão na presente declaração. Por ser verdade firmo (amos) a presente.` },
    { unbreakable: true, margin: [0, 44, 0, 0], stack: [{ canvas: [{ type: 'line', x1: 150, y1: 0, x2: 377, y2: 0, lineWidth: .7 }] }, { text: N, alignment: 'center', margin: [0, 4, 0, 0] }] }]);
}
export function docCotacao(x) {
  const parc = f => { const m = s_(f).match(/(\d+)\s*x/i); return m ? +m[1] : 0; };
  const d = dParse(hoje()), MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const th = (t, a) => ({ text: t, bold: true, color: CINZA, fontSize: 8, alignment: a || 'left' });
  return base([
    { columns: [{ image: 'logo', width: 70 }, { width: '*', margin: [10, 6, 0, 0], stack: [{ text: 'ARMAZÉM DO AGRO', bold: true, color: AZUL, fontSize: 18 }, { text: x.emp.extra, bold: true, color: AZUL, fontSize: 9 }, { text: `${x.emp.razao_social}\nCNPJ ${x.emp.cnpj} · IE ${x.emp.ie}`, fontSize: 7, color: CINZA, margin: [0, 3, 0, 0] }] }, { width: 110, alignment: 'right', margin: [0, 10, 0, 0], stack: [{ text: 'COTAÇÃO', bold: true, color: CINZA, fontSize: 9 }, { text: 'Nº ' + x.numero, bold: true, color: AZUL, fontSize: 21 }] }] },
    { canvas: [{ type: 'line', x1: 0, y1: 6, x2: 527, y2: 6, lineWidth: 2.2, lineColor: AZUL }] }, faixa(8.5),
    { text: 'PROPOSTA PREPARADA PARA', fontSize: 7.5, color: CINZA, margin: [0, 16, 0, 0] }, { text: x.cliente, bold: true, fontSize: 13 },
    { text: `São José do Rio Preto, ${String(d.getDate()).padStart(2, '0')} de ${MES[d.getMonth()]} de ${d.getFullYear()}`, fontSize: 8, color: CINZA },
    { text: `Agradecemos o seu interesse. Apresentamos nossa proposta para fornecimento ${x.itens.length > 1 ? 'dos seguintes equipamentos' : 'do seguinte equipamento'}:`, margin: [0, 12, 0, 0] },
    ...x.itens.map(i => ({ margin: [0, 12, 0, 0], layout: lay(), table: { widths: ['*', '36%', '24%'], dontBreakRows: true, headerRows: 1, keepWithHeaderRows: 2, body: [
      [{ text: `${String(i.qtd).padStart(2, '0')} × ${i.desc}${i.marca ? ' – Marca: ' + i.marca : ''}`, colSpan: 3, bold: true, color: AZUL, fontSize: 10.5, fillColor: '#EEF3F8' }, {}, {}],
      [th('Forma de pagamento'), th('Valor total', 'right'), th('Parcelas', 'right')],
      ...i.conds.map(c => { const t = c.preco * i.qtd, n = parc(c.forma); return [c.forma || 'A combinar', { alignment: 'right', stack: [{ text: brl(t), bold: true }, { text: extenso(t), fontSize: 6.5, color: '#7A848D' }] }, { text: n > 1 ? `${n}x de ${brl(t / n)}` : 'À vista', alignment: 'right' }]; }),
      [{ colSpan: 3, fontSize: 8, color: '#3A434B', text: [{ text: 'Frete: ', bold: true }, i.frete || 'A combinar', '   ·   ', { text: 'Prazo de entrega: ', bold: true }, i.prazo || 'A combinar'] }, {}, {}],
      ...(i.obs ? [[{ ...par('Observação:', i.obs), colSpan: 3, fillColor: '#FFF8E6' }, {}, {}]] : [])] } })),
    ...(x.obs ? [{ margin: [0, 14, 0, 0], ...tab(['*'], [[{ fillColor: '#F4F7FA', stack: [{ text: 'OBSERVAÇÕES', bold: true, color: AZUL, fontSize: 7.5 }, x.obs] }]]) }] : []),
    { margin: [0, 14, 0, 0], table: { widths: ['*'], body: [[{ text: [{ text: 'Validade da proposta: ', bold: true }, '15 dias, até ', { text: dBR(somaDias(hoje(), 15)), bold: true }, '.'] }]] }, layout: lay(AZUL) },
    { unbreakable: true, margin: [0, 20, 0, 0], stack: ['Atenciosamente,', { text: 'Vitor Hernandes Plaza', bold: true, margin: [0, 16, 0, 0] }, 'Comercial', 'WhatsApp ' + x.emp.whatsapp] },
  ], { pageMargins: [34, 30, 34, 40], footer: { text: `Armazém do Agro · Rua Sebastião Rodrigues Goulart, 45 · Vila Cassini · São José do Rio Preto/SP · Fone ${x.emp.fone_loja} · ${x.emp.email} · vitrinearmazem.com.br`, alignment: 'center', fontSize: 7, color: CINZA, margin: [34, 12, 34, 0] } });
}

// ---------- dados
export const empresa = async () => (await q(db.from('config').select('valor').eq('chave', 'empresa').single())).valor;
const diaUtilAntes = s => { let d = somaDias(s, -1); while ([0, 6].includes(dParse(d).getDay())) d = somaDias(d, -1); return d; };
export function montarVenda(v, itens, lancs, compras, emp) {
  const p = v.pessoas || {}, fin = v.financiamento || {}, total = +v.valor || 0, troca = +v.troca_valor || 0, financ = !!v.financiamento;
  // o valor da venda já inclui juros do boleto: reparte entre os itens para o total bater
  const bruto = itens.reduce((s, i) => s + (+i.quantidade || 1) * (+i.valor_unit || 0), 0); let acc = 0;
  const its = itens.map((i, k) => {
    const qtd = +i.quantidade || 1, a = i.anuncios, pr = i.produtos;
    const t = k === itens.length - 1 ? Math.round((total - acc) * 100) / 100 : Math.round((bruto ? qtd * (+i.valor_unit || 0) / bruto * total : 0) * 100) / 100; acc += t;
    const cond = a?.condicao && !/tanto/i.test(a.condicao) ? a.condicao : a ? '' : /tanto/i.test(v.negociacoes?.condicao || '') ? '' : s_(v.negociacoes?.condicao), ano = a?.ano && a.ano !== '0' ? a.ano : '';
    return { qtd, desc: i.descricao || pr?.nome || a?.descricao || v.descricao, unit: t / qtd, total: t, info: [(a?.marca || pr?.marca) && 'Marca: ' + (a?.marca || pr?.marca), cond, ano && 'Ano ' + ano].filter(Boolean).join(' · ') };
  });
  const rec = lancs.filter(l => l.tipo === 'Receber'), ehC = l => /cart/i.test(l.forma || '') || (!l.forma && /visa|master|elo|cart/i.test(v.forma_pagamento || ''));
  const ab = rec.filter(l => !ehC(l) && !/financ/i.test(l.forma || '') && l.vencimento);
  const venc = ab.length > 1 ? ['Vencimentos:', ab.map(l => `${dBR(l.vencimento)} (${brl(l.valor)})`).join(' · ')] : ab.length ? ['Vencimento:', dBR(ab[0].vencimento)] : v.vencimento_cliente ? [rec.some(ehC) ? 'Data combinada para passar o cartão:' : 'Vencimento:', dBR(v.vencimento_cliente)] : null;
  // cartão: no app novo o lançamento já entra líquido; no antigo era bruto. Mostra sempre o bruto e explica a taxa.
  const cart = rec.filter(ehC), somaC = cart.reduce((s, l) => s + +l.valor, 0), outros = rec.filter(l => !ehC(l)).reduce((s, l) => s + +l.valor, 0);
  const taxa = +v.taxa_cartao || lancs.filter(l => l.tipo === 'Pagar' && /taxa.*cart/i.test(l.categoria || '')).reduce((s, l) => s + +l.valor, 0);
  const liquido = taxa > 0 && Math.abs(somaC + taxa + outros + troca - total) < Math.abs(somaC + outros + troca - total);
  const pagtos = [...rec].sort((a, b) => (a.pago_em || a.vencimento || '9') < (b.pago_em || b.vencimento || '9') ? -1 : 1).map(l => {
    if (ehC(l)) {
      const t = somaC ? taxa * l.valor / somaC : 0, bt = +l.valor + (liquido ? t : 0), par = (`${s_(v.forma_pagamento)} ${s_(v.condicao_pagamento)}`.match(/\d+\s*x/i) || [''])[0];
      return { valor: bt, txt: `Cartão de crédito${par ? ' ' + par : ''} – ` + (l.pago_em ? `passado em ${dBR(diaUtilAntes(l.pago_em))}; creditado em conta em ${dBR(l.pago_em)}${t ? `: ${brl(bt - t)} líquido (taxa da maquininha ${brl(t)})` : ''}` : l.vencimento ? `a passar em ${dBR(l.vencimento)}` : 'data a combinar') };
    }
    return { valor: +l.valor, txt: `${l.forma || 'Pagamento'} – ${l.pago_em ? 'realizado em ' + dBR(l.pago_em) : l.vencimento ? 'vence em ' + dBR(l.vencimento) : 'data a combinar'}` };
  });
  if (troca) pagtos.push({ valor: troca, txt: 'Implemento usado recebido como parte do pagamento: ' + s_(v.troca_descricao) });
  const c = compras[0], entrada = financ ? Math.min(+fin.entrada || 0, total - troca) : 0;
  return { emp, v, fin, financ, numero: v.numero, itens: its, total, troca, entrada, financiado: total - troca - entrada, venc, pagtos, dataTxt: dBR(v.data), fab: v.fornecedores || itens[0]?.produtos?.fornecedores || null,
    prazo: prazoTxt(v.prazo_entrega, v.data) || (v.previsao_entrega ? 'Até ' + dBR(v.previsao_entrega) : ''), obs: [v.negociacoes?.obs_cliente, semImport(v.observacoes)].map(s_).filter((o, i, a) => o && a.indexOf(o) === i),
    compra: c ? { fornecedor: c.fornecedores?.nome || '', recebidoDe: c.fornecedores ? '' : c.pessoas ? c.pessoas.nome + (c.pessoas.cpf_cnpj ? ' – ' + fmtDoc(c.pessoas.cpf_cnpj) : '') : '', nf: c.nf, faturamento: c.faturamento ? dBR(c.faturamento) : '', recebida: c.status === 'Recebida' } : null,
    cli: { nome: s_(p.razao_social || p.nome), doc: p.cpf_cnpj, ie: p.ie, tel: fmtFone(p.telefone), email: s_(p.email), endereco: [[p.endereco, p.bairro].filter(Boolean).join(', '), [p.cidade, p.uf].filter(Boolean).join('/'), p.cep && 'CEP ' + p.cep].filter(Boolean).join(' – ') } };
}
async function lerVenda(id) {
  const [v, itens, lancs, compras, emp] = await Promise.all([
    q(db.from('vendas').select('*,pessoas!vendas_pessoa_id_fkey(*),negociacoes!vendas_negociacao_id_fkey(numero,obs_cliente,condicao),fornecedores!vendas_fornecedor_id_fkey(*)').eq('id', id).single()),
    q(db.from('venda_itens').select('*,produtos(nome,marca,fornecedores(*)),anuncios(numero,marca,descricao,condicao,ano)').eq('venda_id', id)),
    q(db.from('lancamentos').select('*').eq('venda_id', id).order('vencimento')),
    q(db.from('compras').select('*,fornecedores!compras_fornecedor_id_fkey(nome),pessoas!compras_recebido_de_fkey(nome,cpf_cnpj)').eq('venda_id', id)), empresa()]);
  return { v, itens: itens.length ? itens : [{ descricao: v.descricao, quantidade: 1, valor_unit: v.valor }], lancs, compras, emp };
}

// ---------- gerar, guardar e enviar
export const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
let lib;
export async function pdf(doc) {
  lib ||= (async () => {
    await script('https://cdn.jsdelivr.net/npm/pdfmake@0.2.12/build/pdfmake.min.js'); await script('https://cdn.jsdelivr.net/npm/pdfmake@0.2.12/build/vfs_fonts.js');
    const b = await (await fetch('/logo.jpg')).blob(); return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  })().catch(e => { lib = null; throw e; });
  doc.images = { logo: await lib };
  return new Promise((ok, no) => { try { window.pdfMake.createPdf(doc).getBlob(ok); } catch (e) { no(e); } });
}
export const limpo = s => s_(s).normalize('NFD').replace(/[^\w .-]/g, '').replace(/\s+/g, ' ').slice(0, 60).trim();
async function pronto(titulo, docs, { fone, msg, aoEnviar } = {}) {
  toast('Gerando o PDF…');
  const arqs = [];
  for (const d of docs) {
    const nome = limpo(d.nome) + '.pdf', blob = await pdf(d.doc), cam = `${d.pasta}/${nome.replace(/ /g, '_')}`;
    const { error } = await db.storage.from('documentos').upload(cam, blob, { contentType: 'application/pdf', upsert: true }); if (error) throw error;
    const { data } = await db.storage.from('documentos').createSignedUrl(cam, 30 * 86400);
    arqs.push({ nome, blob, url: data.signedUrl, file: new File([blob], nome, { type: 'application/pdf' }) });
  }
  const podeArq = navigator.canShare?.({ files: arqs.map(a => a.file) });
  const wa = linkWa(fone, `${msg}\n${arqs.map(a => a.url).join('\n')}`);
  const c = abrirModal(titulo, `${arqs.map(a => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(a.nome)}</div></div><a class="bt bt-s bt-mini" href="${esc(a.url)}" target="_blank" rel="noopener">Abrir</a><a class="bt bt-o bt-mini" href="${URL.createObjectURL(a.blob)}" download="${esc(a.nome)}">Baixar</a></div></div>`).join('')}<div class="bts" style="margin-top:12px">${podeArq ? '<button class="bt bt-p" data-share>Enviar o PDF</button>' : ''}${wa ? `<a class="bt bt-wa" data-wa href="${esc(wa)}" target="_blank" rel="noopener">Mandar o link no WhatsApp</a>` : ''}</div><div class="s">O link vale por 30 dias. O PDF fica guardado no sistema.</div>`);
  c.querySelector('[data-share]')?.addEventListener('click', async () => { try { await navigator.share({ files: arqs.map(a => a.file), text: msg }); aoEnviar?.(); } catch (e) { if (e.name !== 'AbortError') toast('Não abriu o envio. Use o link do WhatsApp.'); } });
  c.querySelector('[data-wa]')?.addEventListener('click', () => aoEnviar?.());
}
const falhou = e => { console.error(e); toast('Não consegui gerar o PDF. Tente de novo.'); };
const primeiro = n => s_(n).split(' ')[0];

export async function gerarPedido(id, depois) {
  const L = await lerVenda(id), { v } = L, fin = v.financiamento || {};
  const faltam = [!v.pessoas?.cpf_cnpj && 'CPF/CNPJ', !v.pessoas?.endereco && 'endereço'].filter(Boolean);
  formulario('Gerar pedido de venda', [
    { k: 'condicao_pagamento', r: 'Forma de pagamento no pedido', ajuda: faltam.length ? `Atenção: o cliente está sem ${faltam.join(' e ')} no cadastro.` : '' },
    { k: 'prazo_entrega', r: 'Prazo de entrega (dias ou texto)', meia: true }, { k: 'frete_por_conta', r: 'Frete', t: 'select', op: [...new Set(['', 'Por conta do Armazém', 'Por conta do cliente', 'A retirar na revenda', 'A retirar no fabricante', s_(v.frete_por_conta)])], meia: true },
    { k: 'local_entrega', r: 'Local de entrega', ph: 'vazio = endereço do cliente' }, { k: 'observacoes', r: 'Observações (saem no pedido)', t: 'area' },
    { k: 'financ', r: 'Financiado pelo banco (gera também a proposta)', t: 'check' },
  ], { condicao_pagamento: s_(v.condicao_pagamento || v.forma_pagamento).replace(/\s*\(juros [^)]*\)/, ''), prazo_entrega: v.prazo_entrega, frete_por_conta: v.frete_por_conta, local_entrega: v.local_entrega, observacoes: semImport(v.observacoes), financ: !!v.financiamento || /financ/i.test(v.forma_pagamento || '') }, async x => {
    const { financ, ...d } = x; d.financiamento = financ ? fin : null;
    await q(db.from('vendas').update(d).eq('id', id)); Object.assign(v, d);
    const emitir = async () => {
      try {
        const m = montarVenda(v, L.itens, L.lancs, L.compras, L.emp), quem = limpo(m.cli.nome).slice(0, 40), docs = [{ nome: `Pedido ${v.numero} - ${quem}`, pasta: 'pedidos', doc: docPedido(m) }];
        if (financ) docs.push({ nome: `Proposta ${v.numero} - ${quem}`, pasta: 'propostas', doc: docProposta(m) });
        await pronto('Pedido pronto', docs, { fone: v.pessoas?.telefone, msg: `Olá ${primeiro(m.cli.nome)}! Segue o pedido de venda nº ${v.numero} do Armazém do Agro.` });
        depois?.();
      } catch (e) { falhou(e); }
    };
    if (!financ) return void setTimeout(emitir, 50);
    setTimeout(() => formulario('Dados do financiamento', [
      { k: 'banco', r: 'Banco' }, { k: 'agencia', r: 'Agência do cliente', meia: true }, { k: 'conta', r: 'Conta do cliente', meia: true },
      { k: 'entrada', r: 'Entrada', t: 'money', meia: true }, { k: 'forma_entrada', r: 'Forma da entrada', meia: true }, { k: 'finame', r: 'Código FINAME', meia: true }, { k: 'ncm', r: 'NCM', meia: true }, { k: 'codigo', r: 'Código do material' },
      { k: 'a_banco', r: 'Banco do Armazém (fica salvo)' }, { k: 'a_agencia', r: 'Agência do Armazém', meia: true }, { k: 'a_conta', r: 'Conta do Armazém', meia: true },
    ], { ...fin, a_banco: L.emp.conta_banco?.banco, a_agencia: L.emp.conta_banco?.agencia, a_conta: L.emp.conta_banco?.conta }, async y => {
      const { a_banco, a_agencia, a_conta, ...f } = y; v.financiamento = f; L.emp.conta_banco = { banco: a_banco, agencia: a_agencia, conta: a_conta };
      await Promise.all([q(db.from('vendas').update({ financiamento: f }).eq('id', id)), q(db.from('config').update({ valor: L.emp }).eq('chave', 'empresa'))]);
      setTimeout(emitir, 50);
    }), 50);
  });
}
export async function gerarOrdem(id, depois) {
  try {
    const L = await lerVenda(id), m = montarVenda(L.v, L.itens, L.lancs, L.compras, L.emp);
    if (m.compra && !m.compra.recebida) return toast('A máquina ainda não foi recebida. Marque a compra como Recebida antes.');
    await pronto('Ordem de faturamento', [{ nome: `Ordem ${L.v.numero} - ${limpo(m.cli.nome).slice(0, 40)}`, pasta: 'ordens', doc: docOrdem(m) }], { fone: L.emp.whats_escritorio, msg: `Olá! Segue a ordem de faturamento da venda nº ${L.v.numero} (${m.cli.nome}) para emitir a NF.`, aoEnviar: async () => { await q(db.from('vendas').update({ ordem_enviada_em: hoje() }).eq('id', id)); depois?.(); } });
  } catch (e) { falhou(e); }
}
export async function gerarCotacao(neg, pessoa, sims) {
  const itens = sims.map(s => ({ qtd: +s.quantidade || 1, desc: s.item || neg.descricao, marca: s.fornecedores?.nome || s.anuncios?.marca || '', frete: s.frete_cotacao, prazo: prazoTxt(s.prazo_entrega, null, true), obs: s_(s.obs_item),
    conds: (s.sim_condicoes || []).map(c => ({ forma: c.forma_pagamento, preco: Math.round(calcula(s, c.forma_pagamento, c.margem, c.preco_praticado).preco * 100) / 100 })).filter(c => c.preco > 0).sort((a, b) => a.preco - b.preco) })).filter(i => i.conds.length);
  if (!itens.length) return toast('Faça uma simulação com preço antes');
  const emitir = async quais => { try { await pronto('Cotação pronta', [{ nome: `Cotacao ${neg.numero} - ${limpo(pessoa.nome).slice(0, 40)}`, pasta: 'cotacoes', doc: docCotacao({ emp: await empresa(), numero: neg.numero, cliente: pessoa.nome, obs: s_(neg.obs_cliente), itens: quais }) }], { fone: pessoa.telefone, msg: `Olá ${primeiro(pessoa.nome)}! Segue a cotação nº ${neg.numero} do Armazém do Agro. Vale por 15 dias.` }); } catch (e) { falhou(e); } };
  if (itens.length === 1) return emitir(itens);
  formulario('O que entra na cotação?', itens.map((i, k) => ({ k: 'i' + k, r: `${i.qtd} × ${i.desc}`, t: 'check' })), Object.fromEntries(itens.map((_, k) => ['i' + k, true])), async x => { const l = itens.filter((_, k) => x['i' + k]); if (l.length) setTimeout(() => emitir(l), 50); });
}
