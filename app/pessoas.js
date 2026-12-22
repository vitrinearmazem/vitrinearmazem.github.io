// Pessoas: lista e ficha com um cartão por negociação e a linha do tempo de cada uma.
import { lerAchados, blocoDemanda, cliqueAchado } from './achados.js?v=23';
import { tipoDe } from './encaixe.js?v=23';
import { gerarCotacao } from './docs.js?v=23';
import { db, esc, rs, rs0, q, hoje, dBR, dCurta, iniciais, fmtFone, botaoWa, linkTel, linkWa, bolinhaWa, tag, STATUS_ABERTOS, CANAIS, canal, ehNova, tagsOrigem, quando, toast, formulario, abrirModal, fecharModal, htmlCampos, lerCampos } from './lib.js?v=23';
import { tela, ir, recarregar } from './app.js?v=23';
import { formNegociacao, formPessoa, formVenda } from './forms.js?v=23';
import { listaSims, htmlSims, formSimulacao, virouNegocio } from './sim.js?v=23';

const FILTROS = [['todos', 'Todos'], ['clientes', 'Clientes'], ['ofertantes', 'Ofertantes'], ['parceiros', 'Parceiros']];

const segP = a => `<div class="seg"><a href="#/pessoas" class="${a === 'pessoas' ? 'on' : ''}">Pessoas</a><a href="#/pessoas/demandas" class="${a === 'demandas' ? 'on' : ''}">Demandas</a></div>`;

// ---------- todas as demandas, com filtro de situação e de origem
let dSit = 'abertas', dCanal = '';
export async function telaDemandas() {
  const lista = await q(db.from('negociacoes').select('id,numero,data,descricao,marca,categoria,motivo_perda,status,proximo_contato,pessoa_id,origem,como_conheceu,observacoes,parceiro_id,criado_por,visto_em,parceiro:pessoas!negociacoes_parceiro_id_fkey(nome),pessoas!negociacoes_pessoa_id_fkey(nome,telefone)').order('numero', { ascending: false }));
  const SIT = [['abertas', 'Abertas', n => STATUS_ABERTOS.includes(n.status)], ['novas', 'Novas', ehNova], ['adiadas', 'Adiadas', n => n.status === 'Adiou'], ['fechadas', 'Fechadas', n => n.status === 'Finalizado'], ['perdidas', 'Perdidas', n => n.status === 'Perdido']];
  const corpo = (s = '') => {
    if (dSit === 'procurados') return `<div class="chips" style="margin-bottom:8px">${SIT.map(([k, r, fn]) => `<button class="chip" data-sit="${k}">${r} ${lista.filter(fn).length}</button>`).join('')}<button class="chip on" data-sit="procurados">Mais procurados</button></div>` + maisProcurados(lista);
    const base = lista.filter(n => !s || `${n.numero} ${n.descricao} ${n.pessoas?.nome} ${n.parceiro?.nome || ''}`.toLowerCase().includes(s));
    const naSit = base.filter(SIT.find(x => x[0] === dSit)[2]);
    const f = naSit.filter(n => !dCanal || canal(n) === dCanal);
    return `<div class="chips">${SIT.map(([k, r, fn]) => `<button class="chip ${k === dSit ? 'on' : ''}" data-sit="${k}">${r} ${base.filter(fn).length}</button>`).join('')}<button class="chip" data-sit="procurados">Mais procurados</button></div>
      <div class="chips" style="margin-bottom:8px"><button class="chip ${!dCanal ? 'on' : ''}" data-canal="">Todas as origens</button>${CANAIS.map(([k, r]) => `<button class="chip ${k === dCanal ? 'on' : ''}" data-canal="${k}">${r} ${naSit.filter(n => canal(n) === k).length}</button>`).join('')}</div>`
      + (f.length ? f.map(n => `<div class="card" data-href="#/pessoa/${n.pessoa_id}?n=${n.id}"><div class="row"><div class="f"><div class="t">${esc(n.pessoas?.nome || '—')}</div><div class="s">Nº ${n.numero} · ${esc(n.descricao || '')}</div><div class="s">${dBR(n.data)}${STATUS_ABERTOS.includes(n.status) && n.proximo_contato ? ' · retorno ' + quando(n.proximo_contato) : ''}</div>${tagsOrigem(n)}${tag(n.status)}</div>${bolinhaWa(n.pessoas?.telefone)}</div></div>`).join('') : '<div class="vazio">Nenhuma demanda nesse filtro.</div>');
  };
  const main = tela({ titulo: 'Demandas', busca: 'Nº, máquina, cliente ou parceiro', aba: 'pessoas', topoExtra: segP('demandas'), fab: () => formNegociacao({}), corpo: corpo() });
  const inp = document.querySelector('[data-busca]');
  const desenha = () => { main.innerHTML = corpo(inp.value.toLowerCase().trim()); };
  inp.oninput = desenha;
  main.onclick = e => {
    const s = e.target.closest('[data-sit]'), c = e.target.closest('[data-canal]');
    if (s) { dSit = s.dataset.sit; desenha(); } else if (c) { dCanal = c.dataset.canal; desenha(); }
  };
}

// o que mais pedem, contando as perdidas (ajuda a decidir o que comprar para revender)
const NOMES = { rocadeira: 'Roçadeira', gps: 'GPS / barra de luz', vagao: 'Vagão / misturador', caminhao: 'Caminhão', outros: 'Outros' };
function maisProcurados(lista) {
  const g = {}; lista.forEach(n => (g[tipoDe(n)] ||= []).push(n));
  return Object.entries(g).sort((a, b) => (a[0] === 'outros') - (b[0] === 'outros') || b[1].length - a[1].length).map(([t, l]) => {
    const m = {}; l.forEach(n => { if (n.marca) m[n.marca] = (m[n.marca] || 0) + 1; });
    const ab = l.filter(n => STATUS_ABERTOS.includes(n.status)).length, na = l.filter(n => /não acha/i.test(n.motivo_perda || '')).length;
    return `<details class="card"><summary class="row" style="cursor:pointer;list-style:none"><div class="f"><div class="t">${esc(NOMES[t] || t[0].toUpperCase() + t.slice(1))}</div><div class="s">${Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => esc(k) + (v > 1 ? ' ' + v : '')).join(' · ')}</div>${ab ? tag(ab + ' em aberto', 't-b') : ''}${na ? tag(na + ' não achamos', 't-v') : ''}</div><div class="num">${l.length}</div></summary>${l.map(n => `<div class="kv" data-href="#/pessoa/${n.pessoa_id}?n=${n.id}" style="cursor:pointer"><span>Nº ${n.numero} · ${esc(n.descricao || '')}</span><span>${tag(n.status)}</span></div>`).join('')}</details>`;
  }).join('');
}

export async function telaPessoas(filtro = 'todos') {
  let qq = db.from('pessoas').select('id,nome,telefone,cidade,eh_cliente,eh_ofertante,eh_parceiro,negociacoes!negociacoes_pessoa_id_fkey(id,status)').order('nome');
  if (filtro === 'clientes') qq = qq.eq('eh_cliente', true);
  if (filtro === 'ofertantes') qq = qq.eq('eh_ofertante', true);
  if (filtro === 'parceiros') qq = qq.eq('eh_parceiro', true);
  const lista = await q(qq);
  const linha = p => {
    const ab = (p.negociacoes || []).filter(n => STATUS_ABERTOS.includes(n.status)).length;
    return `<div class="card" data-href="#/pessoa/${p.id}"><div class="row"><div class="av">${esc(iniciais(p.nome))}</div><div class="f"><div class="t">${esc(p.nome)}</div><div class="s">${esc(p.telefone || 'sem telefone')}${p.cidade ? ' · ' + esc(p.cidade) : ''}</div>
      ${p.eh_parceiro ? tag('Parceiro', 't-b') : ''}${p.eh_ofertante ? tag('Ofertante', 't-a') : ''}${ab ? tag(ab + ' aberta' + (ab > 1 ? 's' : ''), 't-g') : ''}</div>${bolinhaWa(p.telefone)}</div></div>`;
  };
  const corpo = (lst) => `<div class="chips" style="margin-bottom:8px">${FILTROS.map(([k, n]) => `<a class="chip ${k === filtro ? 'on' : ''}" href="#/pessoas/${k}">${n}</a>`).join('')}</div>` + (lst.length ? lst.map(linha).join('') : '<div class="vazio">Ninguém aqui.</div>');
  const main = tela({ titulo: 'Pessoas', sub: `${lista.length} cadastradas`, busca: 'Nome, telefone ou cidade', aba: 'pessoas', topoExtra: segP('pessoas'), fab: () => formPessoa({}), corpo: corpo(lista) });
  const inp = document.querySelector('[data-busca]');
  inp.oninput = () => {
    const s = inp.value.toLowerCase().trim(), d = s.replace(/\D/g, '');
    const f = !s ? lista : lista.filter(p => (p.nome || '').toLowerCase().includes(s) || (p.cidade || '').toLowerCase().includes(s) || (d.length >= 3 && (p.telefone || '').replace(/\D/g, '').includes(d)));
    main.innerHTML = corpo(f);
  };
}

const ladoDe = n => n.anuncios ? (n.anuncios.dono === 'armazem' ? 'Armazém' : 'Vitrine') : n.produto_id ? 'Armazém' : 'Procura';
// texto para mandar aos parceiros no WhatsApp: sem o nome do cliente e sem o valor que ele quer pagar
const textoDivulgar = n => 'https://wa.me/?text=' + encodeURIComponent(`🔎 Procuro para cliente: ${n.descricao}${n.condicao && n.condicao !== 'Tanto faz' ? ` (${n.condicao.toLowerCase()})` : ''}\nVocê tem ou sabe quem tem? Me chama citando a procura Nº ${n.numero}.\nVitor – (17) 98199-1295 · vitrinearmazem.com.br`);
const grupo = s => STATUS_ABERTOS.includes(s) ? 'abertas' : s === 'Finalizado' ? 'fechadas' : 'perdidas';

export async function telaPessoa(id, negSel) {
  const [p, negs, vendas, eventos, anuncios] = await Promise.all([
    q(db.from('pessoas').select('*').eq('id', id).single()),
    q(db.from('negociacoes').select('*,parceiro:pessoas!negociacoes_parceiro_id_fkey(nome),anuncios!negociacoes_anuncio_id_fkey(id,numero,dono,descricao,marca,valor),produtos!negociacoes_produto_id_fkey(codigo,nome)').eq('pessoa_id', id).order('data', { ascending: false }).order('numero', { ascending: false })),
    q(db.from('vendas').select('id,numero,data,destino,descricao,valor,comissao_recebida,negociacao_id').eq('pessoa_id', id).order('data', { ascending: false })),
    q(db.from('eventos').select('*').eq('pessoa_id', id).order('data', { ascending: false })),
    q(db.from('anuncios').select('id,numero,descricao,marca,valor,status').eq('ofertante_id', id).order('numero', { ascending: false })),
  ]);
  const sims = negs.length ? await q(db.from('simulacoes').select('*,sim_condicoes(*),produtos!simulacoes_produto_id_fkey(id,codigo,nome,fornecedor_id),anuncios!simulacoes_anuncio_id_fkey(id,numero,descricao,marca,dono),fornecedores!simulacoes_fornecedor_id_fkey(nome)').in('negociacao_id', negs.map(n => n.id)).order('data', { ascending: false })) : [];
  await listaSims(null).catch(() => {});
  const achados = await lerAchados(negs.filter(n => STATUS_ABERTOS.includes(n.status)).map(n => n.id));
  let filtro = 'todas';
  const cont = { todas: negs.length, abertas: 0, fechadas: 0, perdidas: 0 };
  negs.forEach(n => cont[grupo(n.status)]++);
  let sel = negs.find(n => n.id === negSel) || negs.find(n => STATUS_ABERTOS.includes(n.status)) || negs[0];

  // abriu a demanda: deixa de ser "Nova" (a etiqueta some na próxima vez)
  const marcarVista = n => { if (n && ehNova(n)) db.from('negociacoes').update({ visto_em: new Date().toISOString() }).eq('id', n.id).then(() => {}); };
  marcarVista(sel);

  const timeline = n => {
    const evs = [];
    if (STATUS_ABERTOS.includes(n.status) && n.proximo_contato) evs.push({ d: n.proximo_contato, c: 'a', r: 'Próximo contato', x: n.status === 'Adiou' ? 'Adiou – retomar' : 'Retornar' });
    if (n.status === 'Perdido') evs.push({ d: null, c: 'r', r: 'Perdida', x: n.motivo_perda || 'Sem motivo anotado' });
    vendas.filter(v => v.negociacao_id === n.id).forEach(v => evs.push({ d: v.data, c: 'g', r: 'Negócio fechado', x: `${v.descricao} · ${v.destino === 'vitor_vip' ? 'Vitor Vip' + (v.comissao_recebida ? ' · comissão ' + rs(v.comissao_recebida) : '') : 'Armazém · ' + rs(v.valor)}`, link: `#/venda/${v.id}` }));
    eventos.filter(e => e.negociacao_id === n.id).forEach(e => evs.push({ d: e.data, c: e.tipo === 'encaixe' ? 'g' : '', r: e.tipo === 'contato' || e.tipo === 'nota' ? 'Anotação' : e.tipo === 'marketplace' ? 'Facebook Marketplace' : e.tipo === 'aviso_preco' ? 'Aviso de preço' : e.tipo, x: e.texto }));
    evs.sort((a, b) => (b.d || '9999') < (a.d || '9999') ? -1 : 1);
    const abertura = { d: n.data, c: '', r: `Negociação Nº ${n.numero} aberta`, x: [n.descricao, n.marca, n.condicao, n.valor_estimado ? 'valor ' + rs0(n.valor_estimado) : '', n.origem ? 'origem ' + n.origem : '', n.como_conheceu].filter(Boolean).join(' · ') + (n.observacoes ? '\n' + n.observacoes : '') };
    evs.push(abertura);
    return `<div class="card" style="padding:14px 14px 4px"><div class="tl">${evs.map(e => `<div class="ev ${e.c}"><div class="d">${e.d ? dCurta(String(e.d).slice(0, 10)) + ' · ' : ''}${esc(e.r)}</div><div class="x">${e.link ? `<a href="${e.link}">${esc(e.x)}</a>` : esc(e.x)}</div></div>`).join('')}</div></div>`;
  };

  const blocoNegs = () => {
    const lst = negs.filter(n => filtro === 'todas' || grupo(n.status) === filtro);
    if (lst.length && !lst.includes(sel)) sel = lst[0];
    if (!negs.length) return '<div class="vazio">Nenhuma negociação ainda.</div>';
    return `<div class="chips" style="margin:4px 0 8px">${[['todas', 'Todas'], ['abertas', 'Abertas'], ['fechadas', 'Fechadas'], ['perdidas', 'Perdidas']].map(([k, r]) => `<button class="chip ${k === filtro ? 'on' : ''}" data-filtro="${k}">${r} ${cont[k]}</button>`).join('')}</div>
      <div class="negs">${lst.map(n => `<button class="nb ${n === sel ? 'on' : ''}" data-neg="${n.id}"><div class="t">${esc(n.descricao || '—')}</div><div class="s">Nº ${n.numero} · ${ladoDe(n)}</div>${tag(n.status)}${tagsOrigem({ ...n, pessoas: p })}</button>`).join('')}</div>
      ${sel && lst.includes(sel) ? `<div class="sec" style="margin-top:6px"><span>${esc(sel.descricao)}</span>${STATUS_ABERTOS.includes(sel.status) && !sel.anuncios ? ` <a href="${esc(textoDivulgar(sel))}" target="_blank" rel="noopener" style="text-transform:none;letter-spacing:0">Divulgar</a>` : ''}</div>
        ${sel.anuncios ? `<div class="card" data-href="#/anuncio/${sel.anuncios.id}"><div class="s" style="margin:0">Anúncio Nº ${sel.anuncios.numero}</div><div class="t">${esc([sel.anuncios.marca, sel.anuncios.descricao].filter(Boolean).join(' '))} · ${rs0(sel.anuncios.valor)}</div></div>` : ''}
        ${timeline(sel)}
        ${htmlSims(sims.filter(x => x.negociacao_id === sel.id))}
        ${sims.some(x => x.negociacao_id === sel.id) ? '<div class="bts"><button class="bt bt-o" data-acao="cotacao">Gerar cotação em PDF</button></div>' : ''}
        <div class="bts"><button class="bt bt-p" data-acao="anotar">+ Anotar</button>${STATUS_ABERTOS.includes(sel.status) ? '<button class="bt bt-s" data-acao="simular">Simular</button><button class="bt bt-g" data-acao="fechar">Fechar negócio</button><button class="bt bt-o" data-acao="perdida">Perdida</button>' : '<button class="bt bt-o" data-acao="reabrir">Reabrir</button>'}<button class="bt bt-o" data-acao="editar">Editar</button></div>${blocoDemanda(achados, sel.id)}` : '<div class="vazio">Nenhuma nesse filtro.</div>'}`;
  };

  const dados = () => {
    const kv = [['Telefone', fmtFone(p.telefone)], ['Outro telefone', fmtFone(p.telefone2)], ['Cidade', [p.cidade, p.uf].filter(Boolean).join(' / ')], ['E-mail', p.email], ['CPF/CNPJ', p.cpf_cnpj], ['Inscrição estadual', p.ie], ['Razão social', p.razao_social !== p.nome ? p.razao_social : ''], ['Endereço', [p.endereco, p.bairro, p.cep].filter(Boolean).join(', ')], ['Origem', p.origem], ['Tipo de parceiro', p.parceiro_tipo], ['Observações', p.observacoes]].filter(([, v]) => v);
    return `<div class="card">${kv.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('') || '<div class="s">Sem dados extras.</div>'}${!p.cpf_cnpj ? '<div class="kv"><span>CPF/CNPJ, IE, endereço</span><span><a href="#" data-acao="editarpessoa"><b>Completar</b></a></span></div>' : ''}</div>`;
  };

  const corpo = () => `
    <div class="sec">Negociações</div>${blocoNegs()}
    ${anuncios.length ? `<div class="sec">Anúncios na Vitrine <b>${anuncios.length}</b></div>${anuncios.map(a => `<div class="card" data-href="#/anuncio/${a.id}"><div class="row"><div class="f"><div class="t">Nº ${a.numero} · ${esc([a.marca, a.descricao].filter(Boolean).join(' '))}</div><div class="s">${rs0(a.valor)}</div></div>${tag(a.status)}</div></div>`).join('')}` : ''}
    ${vendas.length ? `<div class="sec">Comprou <b>${vendas.length}</b></div>${vendas.map(v => `<div class="card" data-href="#/venda/${v.id}"><div class="row"><div class="f"><div class="t">${esc(v.descricao)}</div><div class="s">${dBR(v.data)}${v.numero ? ' · Venda ' + v.numero : ''}</div></div><div class="t mono">${rs0(v.valor)}</div></div></div>`).join('')}` : ''}
    <div class="sec">Dados <a href="#" data-acao="editarpessoa" style="text-transform:none;letter-spacing:0">Editar</a></div>${dados()}`;

  const tel = linkTel(p.telefone);
  const main = tela({
    titulo: p.nome, voltar: 'Voltar', aba: 'pessoas',
    sub: `${esc(fmtFone(p.telefone) || 'sem telefone')} ${p.eh_parceiro ? tag('Parceiro', 't-b') : ''}${p.eh_ofertante ? tag('Ofertante', 't-a') : ''}${p.eh_cliente ? tag('Cliente', 't-c') : ''}`,
    topoExtra: `<div class="bts" style="margin-bottom:0">${botaoWa(p.telefone)}${tel ? `<a class="bt bt-s" href="${tel}">Ligar</a>` : ''}<button class="bt bt-o" data-acao="nova">+ Negociação</button></div>${p.eh_ofertante && p.telefone ? `<div class="bts" style="margin:8px 0 0"><button class="bt bt-o" data-acao="acesso">${p.auth_user ? 'Mandar link de nova senha' : 'Mandar acesso ao site'}</button></div>` : ''}`,
    corpo: corpo(),
  });
  const redesenhar = () => { main.innerHTML = corpo(); };
  document.getElementById('app').onclick = async ev => {
    if (cliqueAchado(ev, achados)) return;
    const f = ev.target.closest('[data-filtro]'); if (f) { filtro = f.dataset.filtro; return redesenhar(); }
    const n = ev.target.closest('[data-neg]'); if (n) { sel = negs.find(x => x.id === n.dataset.neg); marcarVista(sel); history.replaceState(null, '', `#/pessoa/${id}?n=${sel.id}`); return redesenhar(); }
    const es = ev.target.closest('[data-editsim]'); if (es) return formSimulacao(sel, sims.find(x => x.id === es.dataset.editsim));
    const vn = ev.target.closest('[data-virou]'); if (vn) { const [sid, cid] = vn.dataset.virou.split('|'); return virouNegocio(sel, sims, sid, cid); }
    const a = ev.target.closest('[data-acao]'); if (!a) return;
    ev.preventDefault();
    const acao = a.dataset.acao;
    if (acao === 'acesso') {
      const jan = window.open('', '_blank');   // abre já no toque: o navegador bloqueia depois da espera
      try {
        const t = await q(db.rpc('admin_gerar_acesso', { p: id }));
        const u = linkWa(p.telefone, `Olá ${(p.nome || '').split(' ')[0]}! Aqui é o Vitor, do Armazém do Agro. Agora você pode acompanhar seus anúncios na Vitrine, mandar fotos e mudar seu preço. Crie sua senha aqui (o link é só seu, vale 7 dias e funciona uma vez): https://vitrinearmazem.com.br/conta.html?c=${t}`);
        if (jan) jan.location = u; else location.href = u;
      } catch (e) { if (jan) jan.close(); toast('Não consegui gerar o link'); }
      return;
    }
    if (acao === 'cotacao') { a.disabled = true; await gerarCotacao(sel, p, sims.filter(x => x.negociacao_id === sel.id)); a.disabled = false; return; }
    if (acao === 'nova') return formNegociacao({ pessoa_id: id });
    if (acao === 'editarpessoa') return formPessoa(p);
    if (acao === 'editar') return formNegociacao(sel);
    if (acao === 'fechar') return formVenda({ negociacao: sel, pessoa_id: id });
    if (acao === 'anotar') return anotar(sel);
    if (acao === 'simular') return formSimulacao(sel);
    if (acao === 'perdida') return perder(sel);
    if (acao === 'reabrir') { await q(db.from('negociacoes').update({ status: 'Pesquisando', proximo_contato: hoje() }).eq('id', sel.id)); toast('Reaberta'); return recarregar(); }
  };
}

export function anotar(n) {
  const campos = [
    { k: 'texto', r: 'O que aconteceu', t: 'area' },
    { k: 'proposta', r: 'Quanto o cliente ofereceu (se ofereceu)', t: 'money' },
    { k: 'proximo_contato', r: 'Próximo contato', t: 'date', meia: true },
    { k: 'status', r: 'Situação', t: 'select', op: ['Pesquisando', 'Sem resposta', 'Adiou'], meia: true },
  ];
  formulario(`Anotar · Nº ${n.numero}`, campos, { proposta: n.proposta, proximo_contato: n.proximo_contato, status: STATUS_ABERTOS.includes(n.status) ? n.status : 'Pesquisando' }, async v => {
    if (v.proposta && +v.proposta !== +n.proposta) v.texto = [v.texto, 'Ofereceu ' + rs0(v.proposta)].filter(Boolean).join(' – ');
    if (v.texto) await q(db.from('eventos').insert({ negociacao_id: n.id, pessoa_id: n.pessoa_id, tipo: 'nota', texto: v.texto, autor: 'Vitor' }));
    await q(db.from('negociacoes').update({ proposta: v.proposta, proximo_contato: v.proximo_contato, status: v.status }).eq('id', n.id));
    toast('Anotado'); recarregar();
  });
}
function perder(n) {
  formulario(`Perdida · Nº ${n.numero}`, [{ k: 'motivo', r: 'Por que perdeu?', t: 'select', op: ['Comprou em outro lugar', 'Achou caro', 'Desistiu', 'Não achamos a máquina', 'Sem resposta', 'Outro'] }, { k: 'obs', r: 'Detalhe (opcional)', t: 'area' }], {}, async v => {
    const motivo = [v.motivo, v.obs].filter(Boolean).join(' – ');
    await q(db.from('negociacoes').update({ status: 'Perdido', motivo_perda: motivo }).eq('id', n.id));
    await q(db.from('eventos').insert({ negociacao_id: n.id, pessoa_id: n.pessoa_id, tipo: 'nota', texto: 'Perdida: ' + motivo, autor: 'Vitor' }));
    toast('Marcada como perdida'); recarregar();
  });
}
