// Funções de apoio do app Armazém: banco, formatação, modal, formulários e seletores.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

export const SUPABASE_URL = 'https://ghpixgbohihgeprlvzcy.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_GHDkvGJSpExuLwV3vtiLpA_6wOc6z2m';
export const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

// ---------- texto e números
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const rs = v => v == null || v === '' || isNaN(v) ? '—' : BRL.format(+v);
export const rs0 = v => v == null || v === '' || isNaN(v) ? '—' : BRL0.format(+v);
export const num = s => {
  if (s == null) return null;
  if (typeof s === 'number') return s;
  s = String(s).replace(/R\$|\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
};
export const iniciais = n => (n || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
export const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- datas (sempre no fuso local)
export const hoje = () => { const d = new Date(); return iso(d); };
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dParse = s => { if (!s) return null; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const somaDias = (s, n) => { const d = dParse(s); d.setDate(d.getDate() + n); return iso(d); };
export const somaMeses = (s, n) => { const d = dParse(s); const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, ult)); return iso(d); };
export const diasAte = s => Math.round((dParse(s) - dParse(hoje())) / 864e5);
export const dBR = s => { if (!s) return '—'; const [y, m, d] = s.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
export const dCurta = s => { if (!s) return ''; const [y, m, d] = s.slice(0, 10).split('-'); return y === hoje().slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y.slice(2)}`; };
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const dExtenso = s => { const d = dParse(s); return `${DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1)}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
export const nomeMes = (y, m) => `${MESES[m][0].toUpperCase() + MESES[m].slice(1)} de ${y}`;
export const quando = s => {
  if (!s) return '';
  const n = diasAte(s);
  if (n === 0) return 'hoje'; if (n === -1) return 'ontem'; if (n === 1) return 'amanhã';
  if (n < 0) return `há ${-n} dias`; return `em ${n} dias`;
};

// ---------- telefone / WhatsApp
export const digitos = s => { let d = String(s || '').replace(/\D/g, ''); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return d; };
export const fmtFone = s => { const d = digitos(s); if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return s || ''; };
export const linkWa = (s, texto) => { const d = digitos(s); if (d.length < 10) return null; return `https://wa.me/55${d}${texto ? '?text=' + encodeURIComponent(texto) : ''}`; };
export const linkTel = s => { const d = digitos(s); return d.length >= 10 ? `tel:+55${d}` : null; };
export const ICONE_WA = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.3-.1.7.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.6 1.5.3.2.5.1.7-.1l.9-1.1c.2-.3.4-.3.7-.2l2 1c.3.1.5.2.6.3.1.2.1.7-.1 1.3z"/></svg>';
export const botaoWa = (fone, texto, rotulo = 'WhatsApp') => { const l = linkWa(fone, texto); return l ? `<a class="bt bt-wa" href="${esc(l)}" target="_blank" rel="noopener">${ICONE_WA}${rotulo}</a>` : ''; };
export const bolinhaWa = fone => { const l = linkWa(fone); return l ? `<a class="bt bt-wa bt-mini" style="border-radius:50%;width:38px;height:38px;padding:0" href="${esc(l)}" target="_blank" rel="noopener" aria-label="WhatsApp" data-pare>${ICONE_WA}</a>` : ''; };

// ---------- avisos rápidos
let tTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(tTimer); tTimer = setTimeout(() => (t.hidden = true), 2600);
}
export async function q(promessa) {
  const { data, error } = await promessa;
  if (error) { console.error(error); toast('Erro: ' + (error.message || 'falha ao salvar')); throw error; }
  return data;
}

// ---------- modal
const M = () => document.getElementById('modal');
export function abrirModal(titulo, html, aoMontar) {
  const m = M();
  m.innerHTML = `<div class="caixa" role="dialog" aria-modal="true"><div class="cab"><h2>${esc(titulo)}</h2><button class="x" aria-label="Fechar">×</button></div><div class="corpo">${html}</div></div>`;
  m.hidden = false;
  m.querySelector('.x').onclick = fecharModal;
  m.onclick = e => { if (e.target === m) fecharModal(); };
  aoMontar?.(m.querySelector('.corpo'));
  return m.querySelector('.corpo');
}
export function fecharModal() { const m = M(); m.hidden = true; m.innerHTML = ''; }
export function confirmar(titulo, texto, rotulo = 'Confirmar') {
  return new Promise(res => {
    const c = abrirModal(titulo, `<p>${esc(texto)}</p><div class="bts"><button class="bt bt-o" data-n>Cancelar</button><button class="bt bt-p" data-s>${esc(rotulo)}</button></div>`);
    c.querySelector('[data-n]').onclick = () => { fecharModal(); res(false); };
    c.querySelector('[data-s]').onclick = () => { fecharModal(); res(true); };
  });
}
export function menu(titulo, opcoes) {
  const c = abrirModal(titulo, opcoes.map((o, i) => `<button class="card" data-i="${i}"><div class="t">${esc(o.t)}</div>${o.s ? `<div class="s">${esc(o.s)}</div>` : ''}</button>`).join(''));
  c.querySelectorAll('[data-i]').forEach(b => (b.onclick = () => { fecharModal(); opcoes[+b.dataset.i].f(); }));
}

// ---------- formulários genéricos
// campo: {k, r(rótulo), t: text|num|money|date|select|area|check|pessoa|fornecedor|tel, op:[...], ajuda, meia}
export function htmlCampos(campos, v = {}) {
  let out = '', meia = null;
  const um = c => {
    const val = v[c.k] ?? c.padrao ?? '';
    const id = 'f_' + c.k;
    if (c.t === 'check') return `<label class="chk"><input type="checkbox" id="${id}" ${val ? 'checked' : ''}> ${esc(c.r)}</label>`;
    let inp;
    if (c.t === 'select') inp = `<select id="${id}">${(c.op || []).map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(val) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
    else if (c.t === 'area') inp = `<textarea id="${id}">${esc(val)}</textarea>`;
    else if (c.t === 'date') inp = `<input type="date" id="${id}" value="${esc(val ? String(val).slice(0, 10) : '')}">`;
    else if (c.t === 'money' || c.t === 'num') inp = `<input id="${id}" inputmode="decimal" value="${val === null || val === '' ? '' : esc(c.t === 'money' ? String(val).replace('.', ',') : val)}" ${c.ph ? `placeholder="${esc(c.ph)}"` : ''}>`;
    else if (c.t === 'pessoa') inp = `<div data-picker="pessoa" id="${id}" data-valor="${esc(val)}"></div>`;
    else inp = `<input id="${id}" ${c.t === 'tel' ? 'inputmode="tel"' : ''} value="${esc(val)}" ${c.ph ? `placeholder="${esc(c.ph)}"` : ''} autocomplete="off">`;
    return `<div><label for="${id}">${esc(c.r)}</label>${inp}${c.ajuda ? `<div class="ajuda">${esc(c.ajuda)}</div>` : ''}</div>`;
  };
  for (const c of campos) {
    if (c.meia) { if (meia) { out += `<div class="dupla">${um(meia)}${um(c)}</div>`; meia = null; } else meia = c; continue; }
    if (meia) { out += um(meia); meia = null; }
    out += um(c);
  }
  if (meia) out += um(meia);
  return out;
}
export function lerCampos(raiz, campos) {
  const o = {};
  for (const c of campos) {
    const e = raiz.querySelector('#f_' + c.k);
    if (!e) continue;
    if (c.t === 'check') o[c.k] = e.checked;
    else if (c.t === 'money' || c.t === 'num') o[c.k] = num(e.value);
    else if (c.t === 'pessoa') o[c.k] = e.dataset.valor || null;
    else o[c.k] = e.value.trim() === '' ? null : e.value.trim();
  }
  return o;
}
export function formulario(titulo, campos, v, aoSalvar, extra = '') {
  const c = abrirModal(titulo, `<form class="form">${htmlCampos(campos, v)}${extra}<div class="bts" style="margin-top:18px"><button type="button" class="bt bt-o" data-cancel>Cancelar</button><button class="bt bt-p">Salvar</button></div></form>`);
  montarPickers(c);
  c.querySelector('[data-cancel]').onclick = fecharModal;
  const f = c.querySelector('form');
  f.onsubmit = async e => {
    e.preventDefault();
    const b = f.querySelector('.bt-p'); b.disabled = true; b.textContent = 'Salvando…';
    try { await aoSalvar(lerCampos(c, campos), c); fecharModal(); } catch (err) { console.error(err); b.disabled = false; b.textContent = 'Salvar'; }
  };
  return c;
}

// ---------- seletor de pessoa (busca por nome ou telefone, com opção de cadastrar na hora)
export function montarPickers(raiz) {
  raiz.querySelectorAll('[data-picker="pessoa"]').forEach(async el => {
    el.innerHTML = `<input placeholder="Nome ou telefone" autocomplete="off"><div class="opcoes" hidden></div>`;
    const inp = el.querySelector('input'), box = el.querySelector('.opcoes');
    if (el.dataset.valor) {
      const p = await q(db.from('pessoas').select('nome,telefone').eq('id', el.dataset.valor).maybeSingle());
      if (p) inp.value = p.nome + (p.telefone ? ' · ' + p.telefone : '');
    }
    let t;
    inp.oninput = () => {
      el.dataset.valor = '';
      clearTimeout(t);
      t = setTimeout(async () => {
        const s = inp.value.trim();
        if (s.length < 2) { box.hidden = true; return; }
        const d = digitos(s);
        let qq = db.from('pessoas').select('id,nome,telefone,cidade').limit(8);
        qq = d.length >= 4 ? qq.ilike('telefone', `%${d.slice(-4)}%`) : qq.ilike('nome', `%${s}%`);
        const r = await q(qq);
        box.innerHTML = r.map(p => `<button type="button" data-id="${p.id}">${esc(p.nome)}<span style="color:var(--tx2)"> · ${esc(p.telefone || '')} ${esc(p.cidade || '')}</span></button>`).join('')
          + `<button type="button" data-novo><b>+ Cadastrar “${esc(s)}”</b></button>`;
        box.hidden = false;
        box.querySelectorAll('[data-id]').forEach(b => (b.onclick = () => { el.dataset.valor = b.dataset.id; inp.value = b.textContent; box.hidden = true; }));
        box.querySelector('[data-novo]').onclick = async () => {
          const ehFone = digitos(s).length >= 10;
          const nome = ehFone ? (prompt2('Nome da pessoa') || s) : s;
          const novo = await q(db.from('pessoas').insert({ nome, telefone: ehFone ? fmtFone(s) : null, eh_cliente: true }).select('id,nome,telefone').single());
          el.dataset.valor = novo.id; inp.value = novo.nome + (novo.telefone ? ' · ' + novo.telefone : ''); box.hidden = true;
        };
      }, 220);
    };
  });
}
function prompt2(t) { try { return window.prompt(t); } catch { return null; } }

// ---------- regras de pagamento (um lugar só)
// boleto parcelado: juros sobre o valor a prazo e parcelas a cada 28 dias; cartão: cai no próximo dia útil, já sem a taxa da maquininha
export const cent = v => Math.round((v + Number.EPSILON) * 100) / 100;
export const proxDiaUtil = s => { let d = somaDias(s, 1); while ([0, 6].includes(dParse(d).getDay())) d = somaDias(d, 1); return d; };
export function regraPagamento(f, data) {
  const nome = f?.nome || '';
  const boleto = /^Boleto/.test(nome), aVista = /vista/.test(nome), cartao = +f?.taxa > 0;
  return {
    boleto, cartao, juros: boleto ? +f.juros || 0 : 0, taxa: cartao ? +f.taxa : 0,
    parcelas: boleto ? +f.parcelas || 1 : 1, intervalo: boleto ? 28 : null,
    primeiro: boleto ? somaDias(data, aVista ? 7 : 28) : cartao ? proxDiaUtil(data) : data,
    tipo: cartao ? 'Cartão' : boleto ? 'Boleto' : /Dinheiro/.test(nome) ? 'Dinheiro' : /Financ/.test(nome) ? 'Financiamento' : 'Pix',
  };
}
export function contaPagamento(f, { itens, troca = 0, somarJuros = true, data }) {
  const r = regraPagamento(f, data);
  const aPrazo = Math.max(0, itens - (troca || 0));
  const juros = somarJuros ? cent(aPrazo * r.juros) : 0;
  const cobrado = cent(aPrazo + juros);
  const taxa = cent(cobrado * r.taxa);
  return { ...r, juros, taxaPct: r.taxa, taxa, total: cent(itens + juros), receber: cent(cobrado - taxa) };
}

// ---------- cache simples de listas de apoio
const cache = {};
export async function apoio(nome) {
  if (cache[nome]) return cache[nome];
  const consultas = {
    formas: () => db.from('formas_pagamento').select('*').order('ordem'),
    categorias: () => db.from('categorias_fin').select('nome,tipo,grupo_dre').order('nome'),
    fornecedores: () => db.from('fornecedores').select('id,nome').order('nome'),
    parceiros: () => db.from('pessoas').select('id,nome').eq('eh_parceiro', true).order('nome'),
    contas: () => db.from('contas').select('*'),
  };
  cache[nome] = await q(consultas[nome]());
  return cache[nome];
}
export const limparApoio = n => { delete cache[n]; };

export const STATUS_ABERTOS = ['Pesquisando', 'Sem resposta', 'Adiou'];
export const corStatus = s => ({ Pesquisando: 't-b', 'Sem resposta': 't-a', Adiou: 't-c', Perdido: 't-v', Finalizado: 't-g', 'Disponível': 't-g', 'Em análise': 't-a', Vendido: 't-c', Retirado: 't-c', Reservado: 't-a', Rascunho: 't-c', 'A pedir': 't-a', 'Aguardando entrega': 't-b', Recebida: 't-g' }[s] || 't-c');
export const tag = (txt, cls) => txt ? `<span class="tag ${cls || corStatus(txt)}">${esc(txt)}</span>` : '';
// etiqueta que resolve a pendência na hora (tocar abre a confirmação; quem trata é o acaoVenda, em armazem.js)
export const tagAcao = (txt, cls, acao, id) => `<button type="button" class="tag tag-bt ${cls}" data-acaovenda="${acao}|${id}">${esc(txt)} ›</button>`;
// de onde veio a demanda e se ainda não foi aberta
export const CANAIS = [['marketplace', 'Marketplace'], ['parceiro', 'Parceiro'], ['site', 'Site'], ['manual', 'Manual']];
export const canal = n => /^Facebook Marketplace/i.test(n.como_conheceu || n.observacoes || '') ? 'marketplace'
  : n.parceiro_id || n.origem === 'Parceiro' ? 'parceiro'
  : n.criado_por === 'Site' || /pela vitrine/i.test(n.observacoes || '') || n.como_conheceu === 'Vitrine (site)' ? 'site' : 'manual';
export const ehNova = n => n.criado_por !== 'Vitor' && !n.visto_em;
export const tagsOrigem = n => {
  const c = canal(n), parc = n.parceiro?.nome;
  return (ehNova(n) ? tag('Nova', 't-v') : '') + (c === 'marketplace' ? tag('Marketplace', 't-b') : c === 'parceiro' ? tag(parc && parc !== n.pessoas?.nome ? 'Parceiro: ' + parc : 'Parceiro', 't-a') : c === 'site' ? tag('Site', 't-g') : tag('Manual', 't-c'));
};
export const fotoUrl = f => (f && /^https?:/.test(f)) ? f : null;

// versão pequena (listas) das fotos guardadas no nosso banco
export const fotoMini = f => fotoUrl(f)?.replace(/(\/storage\/v1\/object\/public\/fotos\/.+)\.jpg$/, '$1_p.jpg') || null;
async function reduzir(arquivo, lado, q) {
  const im = await createImageBitmap(arquivo);
  const e = Math.min(1, lado / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * e); c.height = Math.round(im.height * e);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('foto inválida')), 'image/jpeg', q));
}
// manda as fotos (grande + pequena) e devolve os endereços
export async function enviarFotos(arquivos, numero) {
  const urls = [];
  for (const [i, a] of [...arquivos].entries()) {
    toast(`Enviando foto ${i + 1} de ${arquivos.length}…`);
    const base = `${numero}/${Date.now()}_${i + 1}`;
    for (const [nome, lado, qual] of [[base + '.jpg', 1600, .82], [base + '_p.jpg', 420, .75]]) {
      const { error } = await db.storage.from('fotos').upload(nome, await reduzir(a, lado, qual), { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (error) throw error;
    }
    urls.push(db.storage.from('fotos').getPublicUrl(base + '.jpg').data.publicUrl);
  }
  return urls;
}

// ---------- comprovante de pagamento (foto ou PDF, guardado em pasta privada)
export async function guardarComprovante(id, arquivo) {
  const pdf = arquivo.type === 'application/pdf';
  toast('Enviando o comprovante…');
  try {
    const caminho = `comprovantes/${id}_${Date.now()}.${pdf ? 'pdf' : 'jpg'}`;
    const { error } = await db.storage.from('documentos').upload(caminho, pdf ? arquivo : await reduzir(arquivo, 1600, .8), { contentType: pdf ? 'application/pdf' : 'image/jpeg' });
    if (error) throw error;
    await q(db.from('lancamentos').update({ comprovante: caminho }).eq('id', id));
    toast('Comprovante guardado'); return true;
  } catch (e) { console.error(e); toast('Não consegui guardar esse comprovante'); return false; }
}
export function anexarComprovante(id, depois) {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*,application/pdf' });
  i.onchange = async () => { if (i.files[0] && await guardarComprovante(id, i.files[0])) depois?.(); };
  i.click();
}
export async function verComprovante(caminho) {
  const w = window.open('', '_blank');   // abre já, senão o celular bloqueia
  let url = /^https:/.test(caminho) ? caminho : null;
  if (!url) url = (await db.storage.from('documentos').createSignedUrl(caminho, 600)).data?.signedUrl;
  if (!url) { w?.close(); return toast('Não achei esse comprovante'); }
  if (w) { w.opener = null; w.location = url; } else location.href = url;
}
export const opcoesComprovante = (l, depois) => l.comprovante
  ? [{ t: 'Ver comprovante', f: () => verComprovante(l.comprovante) }, { t: 'Trocar comprovante', f: () => anexarComprovante(l.id, depois) }]
  : [{ t: 'Anexar comprovante', s: 'Foto ou PDF', f: () => anexarComprovante(l.id, depois) }];
