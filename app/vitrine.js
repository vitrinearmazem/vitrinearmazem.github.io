// Vitrine Armazém (classificado, resultado no Vitor Vip): anúncios, ofertantes e comissões.
import { db, esc, rs, rs0, q, hoje, dBR, dCurta, somaDias, tag, tagAcao, toast, confirmar, botaoWa, bolinhaWa, fotoUrl, fotoMini, enviarFotos, linkWa, tagsOrigem, menu, iniciais, formulario, MES_CURTO, nomeMes } from './lib.js?v=31';
import { tela, recarregar } from './app.js?v=31';
import { formAnuncio, formNegociacao, formVenda } from './forms.js?v=31';

const ABAS = [['anuncios', 'Anúncios'], ['ofertantes', 'Ofertantes'], ['comissoes', 'Comissões'], ['tv', 'TV']];
const seg = a => `<div class="seg">${ABAS.map(([k, n]) => `<a href="#/vitrine/${k}" class="${k === a ? 'on' : ''}">${n}</a>`).join('')}</div>`;
export const resultadoVip = v => v.comissao_recebida != null ? (+v.comissao_recebida - (+v.comissao_parceiro || 0)) : ((+v.valor || 0) - (+v.custo || 0) - (+v.frete || 0) - (+v.outras_despesas || 0) - (+v.comissao_parceiro || 0));

export async function telaVitrine(aba) {
  if (aba === 'ofertantes') return ofertantes();
  if (aba === 'comissoes') return comissoes();
  if (aba === 'tv') return tvLoja();
  return anuncios();
}

// onde o item está anunciado fora do site (Kit anúncio)
const REDES = [['facebook', 'Facebook'], ['olx', 'OLX (rodízio)']];
const postadoEm = d => d ? (d < '2001' ? 'já postado' : 'postado em ' + dCurta(d)) : '';
const tirarDoAr = a => ['Vendido', 'Retirado'].includes(a.status) && (a.postado_facebook || a.postado_olx) && !a.divulgacao_tirada_em;

let filtroAn = 'ar';
async function anuncios() {
  const lista = await q(db.from('anuncios').select('id,numero,descricao,marca,ano,valor,status,dono,fotos,confirmado_em,data,postado_facebook,postado_olx,divulgacao_tirada_em,pessoas:ofertante_id(nome),negociacoes!negociacoes_anuncio_id_fkey(id)').neq('dono', 'armazem').order('numero', { ascending: false }));
  const limite = somaDias(hoje(), -15);
  const FIL = [['ar', 'No ar', a => a.status === 'Disponível'], ['analise', 'Em análise', a => a.status === 'Em análise'], ['confirmar', 'A confirmar', a => a.status === 'Disponível' && a.dono === 'terceiro' && (!a.confirmado_em || a.confirmado_em < limite) && a.data < limite], ['postar', 'Falta postar', a => a.status === 'Disponível' && !a.postado_facebook], ['tirar', 'Tirar do Facebook/OLX', tirarDoAr], ['vendidos', 'Vendidos', a => a.status === 'Vendido'], ['retirados', 'Retirados', a => a.status === 'Retirado'], ['todos', 'Todos', () => true]];
  const corpo = (s = '') => {
    const fn = FIL.find(f => f[0] === filtroAn)[2];
    const f = lista.filter(a => fn(a) && (!s || `${a.numero} ${a.marca} ${a.descricao} ${a.pessoas?.nome}`.toLowerCase().includes(s)));
    return `<div class="chips" style="margin-bottom:8px">${FIL.filter(([k, , fx]) => !['postar', 'tirar'].includes(k) || k === filtroAn || lista.some(fx)).map(([k, r, fx]) => `<button class="chip ${k === filtroAn ? 'on' : ''}" data-f="${k}">${r} ${lista.filter(fx).length}</button>`).join('')}</div>`
      + (f.length ? f.map(a => `<div class="card" data-href="#/anuncio/${a.id}"><div class="row">${fotoUrl(a.fotos?.[0]) ? `<img class="foto" src="${esc(fotoMini(a.fotos[0]))}" width="52" height="52" loading="lazy" alt="">` : '<div class="foto" style="width:52px;height:52px"></div>'}<div class="f"><div class="t">${esc([a.marca, a.descricao].filter(Boolean).join(' '))}${a.ano && a.ano !== '0' ? ' · ' + esc(a.ano) : ''}</div><div class="s">Nº ${a.numero} · ${rs0(a.valor)} · ${esc(a.pessoas?.nome || (a.dono === 'particular' ? 'Particular' : ''))}</div>${a.negociacoes?.length ? tag(a.negociacoes.length + ' interessado' + (a.negociacoes.length > 1 ? 's' : ''), 't-g') : ''}${a.postado_facebook && !a.divulgacao_tirada_em ? tag('Facebook', 't-b') : ''}${a.postado_olx && !a.divulgacao_tirada_em ? tag('OLX', 't-b') : ''}</div>${tag(a.status)}</div></div>`).join('') : '<div class="vazio">Nenhum anúncio aqui.</div>');
  };
  const main = tela({ titulo: 'Vitrine Armazém', aba: 'vitrine', busca: 'Nº, marca, máquina ou ofertante', topoExtra: seg('anuncios'), fab: () => formAnuncio({ status: 'Disponível' }), corpo: corpo() });
  const inp = document.querySelector('[data-busca]');
  inp.oninput = () => (main.innerHTML = corpo(inp.value.toLowerCase().trim()));
  main.onclick = e => { const b = e.target.closest('[data-f]'); if (b) { filtroAn = b.dataset.f; main.innerHTML = corpo(inp.value.toLowerCase().trim()); } };
}

export async function telaAnuncio(id) {
  const [a, priv, negs, avisos] = await Promise.all([
    q(db.from('anuncios').select('*,pessoas:ofertante_id(id,nome,telefone,cidade,origem),produtos!anuncios_produto_id_fkey(id,codigo)').eq('id', id).single()),
    q(db.from('anuncios_privado').select('*').eq('anuncio_id', id).maybeSingle()),
    q(db.from('negociacoes').select('id,numero,data,descricao,status,proposta,motivo_perda,pessoa_id,origem,como_conheceu,observacoes,parceiro_id,criado_por,visto_em,parceiro:pessoas!negociacoes_parceiro_id_fkey(nome),pessoas!negociacoes_pessoa_id_fkey(nome,telefone)').eq('anuncio_id', id).order('data', { ascending: false })),
    q(db.from('eventos').select('negociacao_id,data').eq('anuncio_id', id).eq('tipo', 'aviso_preco')),
  ]);
  const of = a.pessoas;
  const nomeItem = [a.marca, a.descricao].filter(Boolean).join(' ');
  const baixou = a.status === 'Disponível' && +a.valor_anterior > +a.valor;
  const avisado = n => avisos.find(v => v.negociacao_id === n.id && (!a.baixou_em || v.data.slice(0, 10) >= a.baixou_em));
  const textoBaixou = n => `Olá, ${(n.pessoas?.nome || '').split(' ')[0]}! Aqui é o Vitor, da Vitrine Armazém. O item que você procurou, ${nomeItem}, baixou de ${rs0(a.valor_anterior)} para ${rs0(a.valor)}. Ainda tem interesse? Fotos aqui: https://vitrinearmazem.com.br/#item-${a.numero}`;
  const cartaoInteressado = n => {
    const av = baixou && n.status !== 'Finalizado' && linkWa(n.pessoas?.telefone, textoBaixou(n)), ja = av && avisado(n);
    return `<div class="card" data-href="#/pessoa/${n.pessoa_id}?n=${n.id}"><div class="row"><div class="f"><div class="t">${esc(n.pessoas?.nome || '')}</div><div class="s">Nº ${n.numero} · ${dBR(n.data)}${n.status === 'Perdido' && n.motivo_perda ? ' · ' + esc(n.motivo_perda) : ''}</div>${n.proposta ? tag('Ofereceu ' + rs0(n.proposta), n.proposta >= a.valor ? 't-g' : 't-a') : ''}${tagsOrigem(n)}${tag(n.status)}</div>${bolinhaWa(n.pessoas?.telefone)}</div>
      ${av ? `<div class="bts" style="margin-bottom:0"><a class="bt ${ja ? 'bt-o' : 'bt-g'}" href="${esc(av)}" target="_blank" rel="noopener" data-avisar="${n.id}">${ja ? 'Avisado em ' + dCurta(ja.data.slice(0, 10)) + ' · avisar de novo' : 'Avisar que baixou'}</a></div>` : ''}</div>`;
  };
  const fotos = (a.fotos || []).filter(fotoUrl);
  const kv = [['Categoria', a.categoria], ['Condição', a.condicao], ['Estado', a.estado], ['Ano', a.ano && a.ano !== '0' ? a.ano : ''], ['Horímetro / km', a.horimetro], ['Quantidade', a.quantidade > 1 ? a.quantidade : ''], ['Região', a.regiao], ['Valor anterior', a.valor_anterior ? rs0(a.valor_anterior) : ''], ['Oferta até', a.oferta_ate ? dBR(a.oferta_ate) : ''], ['Confirmado em', a.confirmado_em ? dBR(a.confirmado_em) : 'nunca'], ['Como conheceu', a.como_conheceu], ['Pedido de troca', a.pedido_troca]].filter(([, v]) => v);
  const main = tela({
    titulo: [a.marca, a.descricao].filter(Boolean).join(' '), voltar: 'Voltar', aba: a.dono === 'armazem' ? 'armazem' : 'vitrine',
    sub: `Nº ${a.numero} ${tag(a.status)} ${tag(a.dono === 'armazem' ? 'Armazém' : a.dono === 'particular' ? 'Particular (Vitor Vip)' : 'Terceiro', 't-c')}`,
    corpo: `${fotos.length ? `<div class="negs">${fotos.map((f, i) => `<img class="foto" data-foto="${i}" src="${esc(f)}" loading="lazy" style="width:260px;height:190px;scroll-snap-align:start;cursor:pointer" alt="Foto ${i + 1}">`).join('')}</div>` : ''}
      <div class="bts" style="margin-top:0"><label class="bt bt-o" style="cursor:pointer;text-align:center">${fotos.length ? '+ Fotos' : 'Adicionar fotos'}<input type="file" accept="image/*" multiple hidden data-fotos></label></div>
      <div class="num" style="color:var(--azul);margin:4px 2px 8px">${rs0(a.valor)}</div>
      ${a.status === 'Em análise' ? '<div class="bts"><button class="bt bt-p" data-a="aprovar">Aprovar e publicar</button></div>' : ''}
      <div class="priv"><div class="rot">🔒 SÓ VOCÊ VÊ</div>
        ${of ? `<div class="row" style="margin-top:8px"><div class="av">${esc(iniciais(of.nome))}</div><a class="f" href="#/pessoa/${of.id}"><div class="t">${esc(of.nome)}</div><div class="s">Ofertante · ${esc(of.cidade || '')}</div></a>${bolinhaWa(of.telefone)}</div>` : a.dono !== 'terceiro' ? `<div class="s" style="margin-top:6px">${a.dono === 'armazem' ? 'Estoque do Armazém' : 'Particular do Vitor'}</div>` : ''}
        ${[['Pede (dono)', priv?.valor_dono ? rs0(priv.valor_dono) : ''], ['Menor valor aceito', priv?.menor_valor ? rs0(priv.menor_valor) : ''], ['Custo', priv?.custo ? rs0(priv.custo) : ''], ['Obs.', priv?.observacoes]].filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>
      <div class="bts">${a.status === 'Disponível' ? '<button class="bt bt-s" data-a="confirmado">Confirmado hoje</button>' : ''}<button class="bt bt-g" data-a="interessado">+ Interessado</button><button class="bt bt-o" data-a="editar">Editar</button></div>
      ${a.status === 'Disponível' || a.status === 'Em análise' ? `<div class="bts"><button class="bt bt-o" data-a="vendemos">Vendemos</button><button class="bt bt-o" data-a="vendidodono">Vendido pelo dono</button><button class="bt bt-r" data-a="retirar">Retirar</button></div>` : ''}
      <div class="sec">Interessados <b>${negs.length}</b></div>${negs.length ? [...negs].sort((x, y) => (y.proposta || 0) - (x.proposta || 0)).map(cartaoInteressado).join('') : '<div class="vazio">Ninguém ainda.</div>'}
      <div class="sec">Divulgação <a href="https://vitrinearmazem.com.br/anuncio.html?n=${a.numero}" target="_blank" rel="noopener" style="text-transform:none;letter-spacing:0">Abrir kit</a></div><div class="card" style="padding:6px 13px">${REDES.filter(([k]) => k !== 'olx' || a.postado_olx || a.status === 'Disponível').map(([k, r]) => `<div class="row" style="padding:7px 0"><div class="f"><div class="t" style="font-size:14px">${r}</div><div class="s">${postadoEm(a['postado_' + k]) || 'não postado'}${a['postado_' + k] && a.divulgacao_tirada_em ? ' · tirado do ar em ' + dCurta(a.divulgacao_tirada_em) : ''}</div></div>${!a['postado_' + k] && a.status === 'Disponível' ? `<button class="bt bt-s bt-mini" data-postei="${k}">Postei</button>` : a['postado_' + k] && !a.divulgacao_tirada_em ? `<button class="bt bt-o bt-mini" data-desfaz="${k}">Desmarcar</button>` : ''}</div>`).join('')}${tirarDoAr(a) ? '<div class="bts"><button class="bt bt-r" data-tirei>Já tirei do Facebook/OLX</button></div>' : ''}</div>
      <div class="sec">Dados</div><div class="card">${kv.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>
      ${a.descricao_site || a.observacoes ? `<div class="sec">Texto do anúncio</div><div class="card" style="white-space:pre-line">${esc(a.descricao_site || a.observacoes)}</div>` : ''}`,
  });
  const muda = async (x, msg) => { await q(db.from('anuncios').update(x).eq('id', a.id)); toast(msg); recarregar(); };
  main.querySelector('[data-fotos]').onchange = async e => {
    if (!e.target.files.length) return;
    try { const novas = await enviarFotos(e.target.files, a.numero); await muda({ fotos: [...fotos, ...novas] }, 'Fotos adicionadas'); }
    catch (err) { console.error(err); toast('Não consegui enviar essa foto. Tente outra.'); }
  };
  main.onclick = async e => {
    const ft = e.target.closest('[data-foto]');
    if (ft) {
      const i = +ft.dataset.foto;
      return menu(`Foto ${i + 1}`, [
        ...(i ? [{ t: 'Usar como capa', f: () => muda({ fotos: [fotos[i], ...fotos.filter((_, k) => k !== i)] }, 'Capa trocada') }] : []),
        { t: 'Ver grande', f: () => window.open(fotos[i], '_blank') },
        { t: 'Tirar do anúncio', f: () => muda({ fotos: fotos.filter((_, k) => k !== i) }, 'Foto tirada') },
      ]);
    }
    const av = e.target.closest('[data-avisar]');
    if (av) { const n = negs.find(x => x.id === av.dataset.avisar); db.from('eventos').insert({ negociacao_id: n.id, pessoa_id: n.pessoa_id, anuncio_id: a.id, tipo: 'aviso_preco', texto: `Avisado que o anúncio Nº ${a.numero} baixou de ${rs0(a.valor_anterior)} para ${rs0(a.valor)}`, autor: 'Vitor' }).then(() => recarregar()); return; }
    const po = e.target.closest('[data-postei]'), de = e.target.closest('[data-desfaz]');
    if (po) return muda({ ['postado_' + po.dataset.postei]: hoje(), divulgacao_tirada_em: null }, 'Marcado como postado');
    if (de) return muda({ ['postado_' + de.dataset.desfaz]: null }, 'Desmarcado');
    if (e.target.closest('[data-tirei]')) return muda({ divulgacao_tirada_em: hoje() }, 'Marcado: fora do ar');
    const ac = e.target.closest('[data-a]')?.dataset.a;
    if (ac === 'aprovar' && !fotos.length) return toast('Adicione ao menos uma foto antes de publicar');
    if (ac === 'aprovar') return muda({ status: 'Disponível', confirmado_em: hoje(), data: a.data || hoje() }, 'Publicado na vitrine');
    if (ac === 'confirmado') return muda({ confirmado_em: hoje() }, 'Confirmado');
    if (ac === 'editar') return formAnuncio({ ...a, ...(priv ? { p_valor_dono: priv.valor_dono, p_menor_valor: priv.menor_valor, p_custo: priv.custo, p_obs: priv.observacoes } : {}) });
    if (ac === 'interessado') return formNegociacao({ anuncio_id: a.id, descricao: [a.marca, a.descricao].filter(Boolean).join(' '), categoria: a.categoria, marca: a.marca, condicao: a.condicao, valor_estimado: a.valor });
    if (ac === 'vendemos') return formVenda({ destino: a.dono === 'armazem' ? 'armazem' : 'vitor_vip', itens: [{ anuncio: a, quantidade: 1, valor_unit: a.valor, custo_unit: priv?.custo || null }] });
    if (ac === 'vendidodono') { if (await confirmar('Vendido pelo dono', 'O anúncio sai do ar como vendido, sem negócio nosso.', 'Confirmar')) { await q(db.from('anuncios_privado').upsert({ anuncio_id: a.id, observacoes: [priv?.observacoes, `Vendido pelo próprio dono (baixa em ${dBR(hoje())}) – sem venda nossa.`].filter(Boolean).join(' ') })); return muda({ status: 'Vendido' }, 'Baixa feita'); } }
    if (ac === 'retirar') { if (await confirmar('Retirar da vitrine', 'O anúncio sai do ar.', 'Retirar')) return muda({ status: 'Retirado' }, 'Retirado'); }
  };
}

async function ofertantes() {
  const conf = await q(db.rpc('admin_confirmacoes'));
  const msg = c => `Olá ${(c.nome || '').split(' ')[0]}! Aqui é o Vitor, do Armazém do Agro. Pra manter a Vitrine em dia, confirma pra mim se seus equipamentos continuam disponíveis? É só tocar aqui: https://vitrinearmazem.com.br/confirmar.html?o=${c.id}&k=${c.chave}`;
  const [lista, oa, on] = await Promise.all([
    q(db.from('pessoas').select('id,nome,telefone,cidade,eh_parceiro,anuncios!anuncios_ofertante_id_fkey(id,status)').eq('eh_ofertante', true).order('nome')),
    q(db.from('anuncios').select('como_conheceu,ofertante_id').not('como_conheceu', 'is', null)),
    q(db.from('negociacoes').select('como_conheceu,pessoa_id').not('como_conheceu', 'is', null)),
  ]);
  // como conheceram a Vitrine: conta pessoas, não anúncios
  const origem = {};
  for (const x of [...oa, ...on]) { const k = x.como_conheceu === 'Indicação' ? 'Indicação de amigo' : x.como_conheceu; if (k) (origem[k] ||= new Set()).add(x.ofertante_id || x.pessoa_id); }
  const como = Object.entries(origem).map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1]);
  tela({
    titulo: 'Vitrine Armazém', aba: 'vitrine', topoExtra: seg('ofertantes'),
    corpo: (conf.length ? `<div class="sec">Pedir confirmação <b>${conf.length}</b></div>${conf.map(c => `<div class="card"><div class="row"><div class="f"><div class="t">${esc(c.nome)} (${c.qtd})</div><div class="s">${esc(c.itens)}</div></div>${linkWa(c.telefone, msg(c)) ? `<a class="bt bt-wa bt-mini" href="${esc(linkWa(c.telefone, msg(c)))}" target="_blank" rel="noopener">Enviar</a>` : ''}</div></div>`).join('')}` : '')
      + (como.length ? `<details class="card"><summary class="t" style="cursor:pointer">Como conheceram a Vitrine</summary>${como.map(([k, n]) => `<div class="kv"><span>${esc(k)}</span><span>${n} ${n === 1 ? 'pessoa' : 'pessoas'}</span></div>`).join('')}</details>` : '') + '<div class="sec">Todos</div>' + lista.map(p => {
      const ar = (p.anuncios || []).filter(a => a.status === 'Disponível').length;
      return `<div class="card" data-href="#/pessoa/${p.id}"><div class="row"><div class="av">${esc(iniciais(p.nome))}</div><div class="f"><div class="t">${esc(p.nome)}</div><div class="s">${esc(p.cidade || '')} · ${(p.anuncios || []).length} anúncio${(p.anuncios || []).length === 1 ? '' : 's'}${ar ? `, ${ar} no ar` : ''}</div>${p.eh_parceiro ? tag('Parceiro', 't-b') : ''}</div>${bolinhaWa(p.telefone)}</div></div>`;
    }).join(''),
  });
}

async function comissoes() {
  const vendas = await q(db.from('vendas').select('id,data,descricao,valor,custo,frete,outras_despesas,comissao_recebida,comissao_parceiro,recebimento,pessoas!vendas_pessoa_id_fkey(nome)').eq('destino', 'vitor_vip').order('data', { ascending: false }));
  const porMes = {};
  vendas.forEach(v => { const k = (v.data || '').slice(0, 7); (porMes[k] ||= []).push(v); });
  const meses = Object.keys(porMes).sort().reverse();
  const atual = hoje().slice(0, 7);
  const totalAtual = (porMes[atual] || []).reduce((s, v) => s + resultadoVip(v), 0);
  const max = Math.max(1, ...meses.map(m => porMes[m].reduce((s, v) => s + resultadoVip(v), 0)));
  tela({
    titulo: 'Vitrine Armazém', aba: 'vitrine', topoExtra: seg('comissoes'),
    corpo: `<div class="card destaque"><div class="s">Vitor Vip em ${nomeMes(+atual.slice(0, 4), +atual.slice(5) - 1).toLowerCase()}</div><div style="font-size:26px;font-weight:800">${rs0(totalAtual)}</div><div class="s">${(porMes[atual] || []).length} negócio${(porMes[atual] || []).length === 1 ? '' : 's'} fechado${(porMes[atual] || []).length === 1 ? '' : 's'}</div></div>
      <div class="sec">Por mês</div><div class="card barras">${meses.slice(0, 8).map(m => { const t = porMes[m].reduce((s, v) => s + resultadoVip(v), 0); return `<div style="margin-bottom:8px"><div class="row"><span class="f">${MES_CURTO[+m.slice(5) - 1]}/${m.slice(2, 4)}</span><b class="mono">${rs0(t)}</b></div><div class="b"><i style="width:${Math.max(2, t / max * 100)}%"></i></div></div>`; }).join('')}</div>
      <div class="sec">Negócios</div>${vendas.map(v => `<div class="card" data-href="#/venda/${v.id}"><div class="row"><div class="f"><div class="t">${esc(v.descricao)}</div><div class="s">${dBR(v.data)} · ${esc(v.pessoas?.nome || '')} ${v.recebimento === 'A receber' ? tagAcao('A receber', 't-b', 'recebido', v.id) : ''}</div></div><div class="t mono entrada">${rs0(resultadoVip(v))}</div></div></div>`).join('')}`,
  });
}

// ---------- TV da loja: o que passa na tela (tv.html lê daqui)
async function tvLoja() {
  const lista = await q(db.from('tv_videos').select('*').order('ordem').order('criado_em'));
  const main = tela({
    titulo: 'Vitrine Armazém', sub: 'Vídeos da TV da loja', aba: 'vitrine', topoExtra: seg('tv'),
    corpo: `<div class="bts" style="margin-top:0"><label class="bt bt-p" style="cursor:pointer;text-align:center">+ Vídeo<input type="file" accept="video/*" hidden data-video></label><a class="bt bt-o" href="/tv.html" target="_blank" rel="noopener">Abrir a TV</a></div>`
      + (lista.length ? lista.map((v, i) => `<div class="card" style="${v.ativo ? '' : 'opacity:.55'}"><div class="row"><div class="f"><div class="t">${i + 1}. ${esc(v.titulo)}</div>${v.ativo ? '' : '<div class="s">Fora da TV</div>'}</div><button class="bt bt-s bt-mini" data-agora="${v.id}">Passar agora</button><button class="bt bt-o bt-mini" data-mais="${v.id}" aria-label="Mais opções">⋯</button></div></div>`).join('') : '<div class="vazio">Nenhum vídeo. A TV mostra as máquinas da vitrine.</div>')
      + '<div class="s" style="margin:8px 4px">Eles passam nessa ordem, sem som. “Passar agora” troca o vídeo da TV em até 15 segundos.</div>',
  });
  const avisarTv = video_id => q(db.from('tv_comando').update({ video_id, em: new Date().toISOString() }).eq('id', 1));
  const muda = async (x, id, msg) => { await q(db.from('tv_videos').update(x).eq('id', id)); await avisarTv(null); toast(msg); recarregar(); };
  main.querySelector('[data-video]').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 50 * 1024 * 1024) return toast('Esse vídeo passa de 50 MB. Mande uma versão menor (a do WhatsApp serve).');
    formulario('Novo vídeo da TV', [{ k: 'titulo', r: 'Nome do vídeo' }], { titulo: f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ') }, async x => {
      toast('Enviando o vídeo…');
      const nome = `${Date.now()}.${(f.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      const { error } = await db.storage.from('tv').upload(nome, f, { contentType: f.type || 'video/mp4', cacheControl: '31536000' });
      if (error) { toast('Não consegui enviar esse vídeo'); throw error; }
      await q(db.from('tv_videos').insert({ titulo: x.titulo || 'Vídeo', url: db.storage.from('tv').getPublicUrl(nome).data.publicUrl, ordem: Math.max(0, ...lista.map(v => v.ordem)) + 1 }));
      await avisarTv(null); toast('Vídeo na TV'); recarregar();
    });
  };
  main.onclick = async e => {
    const a = e.target.closest('[data-agora]'), m = e.target.closest('[data-mais]');
    if (a) { await avisarTv(a.dataset.agora); return toast('A TV troca em até 15 segundos'); }
    if (!m) return;
    const i = lista.findIndex(v => v.id === m.dataset.mais), v = lista[i];
    const trocar = async o => { await q(db.from('tv_videos').update({ ordem: o.ordem }).eq('id', v.id)); await muda({ ordem: v.ordem }, o.id, 'Ordem trocada'); };
    menu(v.titulo, [
      ...(i ? [{ t: 'Subir', f: () => trocar(lista[i - 1]) }] : []), ...(i < lista.length - 1 ? [{ t: 'Descer', f: () => trocar(lista[i + 1]) }] : []),
      { t: v.ativo ? 'Tirar da TV' : 'Voltar para a TV', s: v.ativo ? 'Fica guardado aqui' : '', f: () => muda({ ativo: !v.ativo }, v.id, v.ativo ? 'Fora da TV' : 'De volta na TV') },
      { t: 'Mudar o nome', f: () => formulario('Nome do vídeo', [{ k: 'titulo', r: 'Nome' }], v, async x => { await q(db.from('tv_videos').update(x).eq('id', v.id)); recarregar(); }) },
      { t: 'Ver o vídeo', f: () => window.open(v.url, '_blank') },
      { t: 'Excluir', f: async () => { if (!(await confirmar('Excluir vídeo', `Apagar "${v.titulo}"? Não dá para desfazer.`, 'Excluir'))) return; await q(db.from('tv_videos').delete().eq('id', v.id)); const n = v.url.split('/object/public/tv/')[1]; if (n) await db.storage.from('tv').remove([n]); await avisarTv(null); toast('Excluído'); recarregar(); } },
    ]);
  };
}
