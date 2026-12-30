// Relatórios do Financeiro: contas pagas, a pagar, recebidas, a receber e fluxo geral, em qualquer período, com PDF e Excel.
import { db, esc, rs, q, hoje, iso, dParse, dBR, somaDias, toast, apoio, nomeMes, abrirModal } from './lib.js?v=34';
import { tela, recarregar } from './app.js?v=34';
import { pdf, script, empresa, limpo } from './docs.js?v=34';

const TIPOS = {
  pagas: { n: 'Contas pagas', tipo: 'Pagar', campo: 'pago_em', data: 'Pago em', quem: 'Fornecedor' },
  apagar: { n: 'Contas a pagar', tipo: 'Pagar', aberto: true, campo: 'vencimento', data: 'Vencimento', quem: 'Fornecedor' },
  recebidas: { n: 'Contas recebidas', tipo: 'Receber', campo: 'pago_em', data: 'Recebido em', quem: 'Cliente' },
  areceber: { n: 'Contas a receber', tipo: 'Receber', aberto: true, campo: 'vencimento', data: 'Vencimento', quem: 'Cliente' },
  fluxo: { n: 'Fluxo geral', campo: 'pago_em', data: 'Data', quem: 'Fornecedor / cliente' },
};
const AZUL = '#0E4D8A', cent = v => Math.round((+v || 0) * 100), val = c => c / 100;
const br = c => val(c).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// períodos prontos; cada um vira [de, até]
function periodo(k) {
  const d = dParse(hoje()), y = d.getFullYear(), m = d.getMonth(), t = Math.floor(m / 3) * 3;
  const faixa = (a, b) => [iso(new Date(y, a, 1)), iso(new Date(y, b + 1, 0))];
  return { mes: faixa(m, m), passado: faixa(m - 1, m - 1), proximo: faixa(m + 1, m + 1), tri: faixa(t, t + 2), tripassado: faixa(t - 3, t - 1), ano: faixa(0, 11), tudo: ['', ''] }[k];
}
const CHIPS = {
  feito: [['mes', 'Este mês'], ['passado', 'Mês passado'], ['tri', 'Este trimestre'], ['tripassado', 'Trimestre passado'], ['ano', 'Este ano']],
  aberto: [['tudo', 'Tudo em aberto'], ['mes', 'Este mês'], ['proximo', 'Próximo mês'], ['tri', 'Este trimestre'], ['ano', 'Este ano']],
};
const st = { tipo: 'pagas', per: 'mes', de: '', ate: '' };

// lê em partes: o banco devolve no máximo 1.000 linhas por vez
async function ler(t, de, ate) {
  let tudo = [];
  for (let i = 0; ; i += 1000) {
    let c = db.from('lancamentos').select('id,tipo,categoria,descricao,pessoa_nome,valor,vencimento,pago_em,forma,fornecedores(nome)');
    if (t.tipo) c = c.eq('tipo', t.tipo);
    c = t.aberto ? c.is('pago_em', null) : c.not('pago_em', 'is', null);
    if (de) c = c.gte(t.campo, de);
    if (ate) c = c.lte(t.campo, ate);
    const p = await q(c.order(t.campo).order('id').range(i, i + 999));
    tudo = tudo.concat(p);
    if (p.length < 1000) return tudo;
  }
}
// saldo no fim do dia anterior ao período; só dá para calcular depois da data em que o saldo do banco foi informado
async function saldoAntes(de) {
  const c = (await apoio('contas'))[0];
  if (!c || !de || de <= c.data_saldo) return null;
  const movs = await ler(TIPOS.fluxo, somaDias(c.data_saldo, 1), somaDias(de, -1));
  return movs.reduce((s, l) => s + (l.tipo === 'Receber' ? 1 : -1) * cent(l.valor), cent(c.saldo_inicial));
}
const rotuloPeriodo = (de, ate) => {
  if (!de && !ate) return 'tudo em aberto';
  if (!de) return 'até ' + dBR(ate);
  if (!ate) return 'a partir de ' + dBR(de);
  const a = dParse(de), fim = iso(new Date(a.getFullYear(), a.getMonth() + 1, 0));
  return a.getDate() === 1 && ate === fim ? nomeMes(a.getFullYear(), a.getMonth()).toLowerCase() : `${dBR(de)} a ${dBR(ate)}`;
};

async function montar() {
  const t = TIPOS[st.tipo], [de, ate] = [st.de, st.ate];
  const [lancs, antes] = await Promise.all([ler(t, de, ate), st.tipo === 'fluxo' ? saldoAntes(de) : null]);
  let saldo = antes;
  const linhas = lancs.map(l => {
    const v = cent(l.valor), ent = l.tipo === 'Receber';
    if (saldo != null) saldo += ent ? v : -v;
    return { data: l[t.campo], quem: l.pessoa_nome || l.fornecedores?.nome || '', desc: l.descricao || '', cat: l.categoria || 'Sem categoria', forma: l.forma || '', ent, v, saldo };
  });
  const soma = f => linhas.filter(f).reduce((s, l) => s + l.v, 0), cats = {};
  linhas.forEach(l => { const k = (l.ent ? 'E' : 'S') + l.cat; cats[k] ||= { cat: l.cat, ent: l.ent, v: 0 }; cats[k].v += l.v; });
  const h = hoje();
  return { t, linhas, antes, saldoEm: (await apoio('contas'))[0]?.data_saldo, depois: saldo, entradas: soma(l => l.ent), saidas: soma(l => !l.ent), total: soma(() => true), vencidas: t.aberto ? soma(l => l.data < h) : 0,
    cats: Object.values(cats).sort((a, b) => b.ent - a.ent || b.v - a.v), rotulo: rotuloPeriodo(de, ate) };
}

// ---------- PDF
function docRelatorio(r, emp) {
  const fx = st.tipo === 'fluxo', temSaldo = fx && r.antes != null, D = s => ({ text: s, alignment: 'right', noWrap: true }), B = (s, x = {}) => ({ text: s, bold: true, ...x });
  const cab = [r.t.data, r.t.quem, 'Descrição', 'Categoria', ...(fx ? ['Entrada', 'Saída', ...(temSaldo ? ['Saldo'] : [])] : ['Forma', 'Valor (R$)'])];
  const num = i => fx ? i >= 4 : i === 5, vazias = n => Array(n).fill('');
  const corpo = [cab.map((c, i) => B(c, { alignment: num(i) ? 'right' : 'left', noWrap: true }))];
  if (temSaldo) corpo.push([B('Saldo anterior', { colSpan: 4 }), ...vazias(5), B(br(r.antes), { alignment: 'right' })]);
  r.linhas.forEach(l => corpo.push([{ text: dBR(l.data), noWrap: true }, l.quem || '–', l.desc, l.cat, ...(fx ? [D(l.ent ? br(l.v) : ''), D(l.ent ? '' : br(l.v)), ...(temSaldo ? [D(br(l.saldo))] : [])] : [l.forma || '–', D(br(l.v))])]));
  const qt = `Total (${r.linhas.length} lançamento${r.linhas.length === 1 ? '' : 's'})`, R = c => B(br(c), { alignment: 'right', noWrap: true });
  corpo.push(fx ? [B(qt, { colSpan: 4 }), ...vazias(3), R(r.entradas), R(r.saidas), ...(temSaldo ? [R(r.depois)] : [])] : [B(qt, { colSpan: 5 }), ...vazias(4), R(r.total)]);
  const lay = { hLineWidth: (i, n) => i === 1 || i === n.table.body.length - 1 ? 1 : i === 0 ? 0 : .4, vLineWidth: () => 0, hLineColor: (i, n) => i === 1 || i === n.table.body.length - 1 ? AZUL : '#C9CDD1', paddingTop: () => 3, paddingBottom: () => 3, paddingLeft: () => 4, paddingRight: () => 4 };
  return { pageSize: 'A4', pageOrientation: 'landscape', pageMargins: [34, 28, 34, 34], images: {}, defaultStyle: { font: 'Roboto', fontSize: 8.5, color: '#1D2329' },
    info: { title: `${r.t.n} – ${r.rotulo}` },
    footer: (p, n) => ({ margin: [34, 8, 34, 0], fontSize: 7.5, color: '#5B6570', columns: [`Gerado em ${dBR(hoje())}`, { text: `Página ${p} de ${n}`, alignment: 'right' }] }),
    content: [
      { columns: [{ image: 'logo', width: 40 }, { width: '*', margin: [8, 2, 0, 0], stack: [{ text: r.t.n, bold: true, fontSize: 15, color: AZUL }, { text: 'Período: ' + r.rotulo, fontSize: 9.5 }] }, { width: 'auto', alignment: 'right', margin: [0, 4, 0, 0], stack: [{ text: emp.razao_social || 'Armazém do Agro', bold: true }, emp.cnpj ? 'CNPJ ' + emp.cnpj : ''] }] },
      { margin: [0, 12, 0, 0], table: { headerRows: 1, dontBreakRows: true, widths: fx ? [58, 135, '*', 115, 58, 58, ...(temSaldo ? [62] : [])] : [62, 160, '*', 125, 48, 68], body: corpo }, layout: lay },
      { unbreakable: true, margin: [0, 16, 0, 0], stack: [B('Resumo por categoria', { fontSize: 10.5, color: AZUL, margin: [0, 0, 0, 4] }), { table: { widths: fx ? [170, 60, 80] : [170, 80], body: [
        fx ? [B('Categoria'), B('Tipo'), B('Valor (R$)', { alignment: 'right' })] : [B('Categoria'), B('Valor (R$)', { alignment: 'right' })],
        ...r.cats.map(c => fx ? [c.cat, c.ent ? 'Entrada' : 'Saída', D(br(c.v))] : [c.cat, D(br(c.v))]),
        fx ? [B('Entradas menos saídas', { colSpan: 2 }), '', R(r.entradas - r.saidas)] : [B('Total'), R(r.total)]] }, layout: lay }] },
    ] };
}

// ---------- Excel
let xl;
async function excel(r) {
  xl ||= script('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.mini.min.js').catch(e => { xl = null; throw e; });
  await xl;
  const X = window.XLSX, fx = st.tipo === 'fluxo', temSaldo = fx && r.antes != null;
  const dia = s => { const [y, m, d] = s.split('-').map(Number); return { t: 'n', v: Date.UTC(y, m - 1, d) / 864e5 + 25569, z: 'dd/mm/yyyy' }; };
  const din = c => ({ t: 'n', v: val(c), z: '#,##0.00' });
  const cab = [r.t.data, r.t.quem, 'Descrição', 'Categoria', 'Forma', ...(fx ? ['Entrada', 'Saída', ...(temSaldo ? ['Saldo'] : [])] : ['Valor'])];
  const linhas = [cab];
  if (temSaldo) linhas.push(['Saldo anterior', '', '', '', '', '', '', din(r.antes)]);
  r.linhas.forEach(l => linhas.push([dia(l.data), l.quem, l.desc, l.cat, l.forma, ...(fx ? [l.ent ? din(l.v) : '', l.ent ? '' : din(l.v), ...(temSaldo ? [din(l.saldo)] : [])] : [din(l.v)])]));
  linhas.push(['Total', '', '', '', '', ...(fx ? [din(r.entradas), din(r.saidas), ...(temSaldo ? [din(r.depois)] : [])] : [din(r.total)])]);
  const a = X.utils.aoa_to_sheet(linhas); a['!cols'] = [14, 34, 52, 28, 10, 13, 13, 13].map(wch => ({ wch }));
  const b = X.utils.aoa_to_sheet([['Categoria', 'Tipo', 'Valor'], ...r.cats.map(c => [c.cat, c.ent ? 'Entrada' : 'Saída', din(c.v)])]); b['!cols'] = [30, 10, 14].map(wch => ({ wch }));
  const w = X.utils.book_new(); X.utils.book_append_sheet(w, a, r.t.n); X.utils.book_append_sheet(w, b, 'Por categoria');
  return new Blob([X.write(w, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

async function gerar(tipo, r) {
  toast(tipo === 'pdf' ? 'Gerando o PDF…' : 'Gerando o Excel…');
  const blob = tipo === 'pdf' ? await pdf(docRelatorio(r, await empresa())) : await excel(r);
  const nome = `${limpo(`${r.t.n} - ${r.rotulo.replace(/\//g, '-')}`)}.${tipo === 'pdf' ? 'pdf' : 'xlsx'}`;
  const file = new File([blob], nome, { type: blob.type }), url = URL.createObjectURL(blob), pode = navigator.canShare?.({ files: [file] });
  const c = abrirModal(tipo === 'pdf' ? 'PDF pronto' : 'Excel pronto', `<div class="s" style="margin-bottom:12px">${esc(nome)}</div><div class="bts">${pode ? '<button class="bt bt-p" data-env>Enviar</button>' : ''}<a class="bt ${pode ? 'bt-o' : 'bt-p'}" href="${url}" download="${esc(nome)}">Baixar</a></div>`);
  c.querySelector('[data-env]')?.addEventListener('click', async () => { try { await navigator.share({ files: [file], title: nome }); } catch (e) { if (e.name !== 'AbortError') toast('Não abriu o envio. Use o Baixar.'); } });
}

// ---------- tela
export async function relatorios(seg) {
  const chips = CHIPS[TIPOS[st.tipo].aberto ? 'aberto' : 'feito'];
  if (st.per && !chips.some(c => c[0] === st.per)) st.per = chips[0][0];
  if (st.per) [st.de, st.ate] = periodo(st.per);
  const r = await montar(), fx = st.tipo === 'fluxo';
  const chip = (at, k, n, on) => `<button class="chip ${on ? 'on' : ''}" ${at}="${k}">${n}</button>`;
  const kv = (n, c, cls = '') => `<div class="kv"><span>${n}</span><span class="mono ${cls}">${rs(val(c))}</span></div>`;
  const main = tela({
    titulo: 'Financeiro', sub: 'Relatórios', aba: 'financeiro', topoExtra: seg,
    corpo: `<div class="chips" style="flex-wrap:wrap">${Object.entries(TIPOS).map(([k, t]) => chip('data-tipo', k, t.n, k === st.tipo)).join('')}</div>
      <div class="sec">Período</div><div class="chips">${chips.map(([k, n]) => chip('data-per', k, n, k === st.per)).join('')}</div>
      <div class="form"><div class="dupla"><div><label for="r_de">De</label><input type="date" id="r_de" value="${st.de}"></div><div><label for="r_ate">Até</label><input type="date" id="r_ate" value="${st.ate}"></div></div></div>
      <div class="card destaque" style="margin-top:12px"><div class="s">${esc(r.t.n)} · ${esc(r.rotulo)}</div><div style="font-size:26px;font-weight:800" class="mono">${rs(val(fx ? r.entradas - r.saidas : r.total))}</div><div class="s">${fx ? 'entradas menos saídas · ' : ''}${r.linhas.length} lançamento${r.linhas.length === 1 ? '' : 's'}${r.vencidas ? ` · ${rs(val(r.vencidas))} em atraso` : ''}</div></div>
      ${r.linhas.length ? `<div class="bts"><button class="bt bt-p" data-gerar="pdf">PDF</button><button class="bt bt-s" data-gerar="xlsx">Excel</button></div>` : ''}
      ${fx ? `<div class="card">${r.antes != null ? kv('Saldo anterior', r.antes) : ''}${kv('Entradas', r.entradas, 'entrada')}${kv('Saídas', -r.saidas, 'saida')}${r.antes != null ? kv('<b>Saldo no fim</b>', r.depois) : ''}</div>${r.antes == null ? '<div class="s" style="margin:8px 4px">O saldo do banco só aparece em períodos que começam depois de ${dBR(r.saldoEm)}, quando ele foi informado.</div>' : ''}` : ''}
      ${r.linhas.length ? `<div class="sec">Por categoria</div><div class="card">${r.cats.map(c => kv(esc(c.cat), fx && !c.ent ? -c.v : c.v, fx ? (c.ent ? 'entrada' : 'saida') : '')).join('')}</div>
      <div class="sec">Lançamentos <b>${r.linhas.length}</b></div><div class="card">${r.linhas.map(l => `<div class="kv"><span>${esc(l.desc)}<br><small>${dBR(l.data)}${l.quem ? ' · ' + esc(l.quem) : ''}</small></span><span class="mono ${fx ? (l.ent ? 'entrada' : 'saida') : ''}">${fx ? (l.ent ? '+ ' : '− ') : ''}${rs(val(l.v))}</span></div>`).join('')}</div>` : '<div class="vazio">Nada neste período.</div>'}`,
  });
  main.onclick = async e => {
    const t = e.target.closest('[data-tipo]'), p = e.target.closest('[data-per]'), g = e.target.closest('[data-gerar]');
    if (t) { const era = TIPOS[st.tipo].aberto; st.tipo = t.dataset.tipo; if (st.per && !!era !== !!TIPOS[st.tipo].aberto) st.per = TIPOS[st.tipo].aberto ? 'tudo' : 'mes'; return recarregar(); }
    if (p) { st.per = p.dataset.per; return recarregar(); }
    if (g) { g.disabled = true; try { await gerar(g.dataset.gerar, r); } catch (err) { console.error(err); toast('Não consegui gerar. Tente de novo.'); } g.disabled = false; }
  };
  main.onchange = e => {
    if (e.target.id !== 'r_de' && e.target.id !== 'r_ate') return;
    const de = main.querySelector('#r_de').value, ate = main.querySelector('#r_ate').value;
    if (de && ate && de > ate) return toast('A data inicial está depois da final');
    st.per = ''; st.de = de; st.ate = ate; recarregar();
  };
}
