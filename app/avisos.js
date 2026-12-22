// Avisos do sistema: notificação no aparelho e a lista dos últimos avisos.
import { db, esc, q, toast, abrirModal, SUPABASE_URL } from './lib.js?v=21';
import { tela } from './app.js?v=21';

const FN = SUPABASE_URL + '/functions/v1/avisos';
const b64 = s => { const p = (s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(p), c => c.charCodeAt(0)); };
export const podeAvisar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const registro = () => navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).then(() => navigator.serviceWorker.getRegistration('/app/'));
export async function avisosLigados() { if (!podeAvisar() || Notification.permission !== 'granted') return false; const r = await navigator.serviceWorker.getRegistration('/app/'); return !!(r && r.scope.endsWith('/app/') && await r.pushManager.getSubscription()); }
const nomeAparelho = () => /Android/i.test(navigator.userAgent) ? 'Celular Android' : /iPhone|iPad/i.test(navigator.userAgent) ? 'iPhone' : 'Computador';

const espera = ms => new Promise(ok => setTimeout(ok, ms));
// o Android às vezes recusa a primeira tentativa: limpa e tenta de novo
async function assinar(r, applicationServerKey) {
  let erro;
  for (const ms of [0, 1500, 4000]) {
    await espera(ms);
    try { return (await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }); }
    catch (e) { erro = e; if (e.name === 'NotAllowedError') break; }
  }
  throw erro;
}
async function falhou(e) {
  const brave = !!navigator.brave, marca = brave ? 'Brave' : (navigator.userAgentData?.brands || []).map(b => b.brand).filter(b => !/not/i.test(b)).join(', ') || navigator.userAgent;
  await db.from('push_falhas').insert({ aparelho: nomeAparelho(), navegador: `${marca} | ${matchMedia('(display-mode: standalone)').matches ? 'app instalado' : 'navegador'}`, erro: `${e.name}: ${e.message}`.slice(0, 500) });
  const dica = brave ? '<p>Este navegador é o <b>Brave</b>, que vem com os avisos desligados. Abra Configurações › Privacidade e segurança do Brave, ligue <b>Usar serviços do Google para mensagens push</b>, feche o Brave e tente de novo.</p>'
    : /push service|registration failed/i.test(e.message) ? '<p>O celular não conseguiu falar com o serviço de avisos do Google. Desligue VPN ou bloqueador de anúncios, se usar, e abra o app direto no <b>Chrome</b> (menu ⋮ › Abrir no Chrome).</p>' : '';
  abrirModal('Os avisos não ligaram', `${dica || '<p>O navegador recusou o registro. Já anotei o motivo para corrigir.</p>'}<p class="s">Motivo: ${esc(e.message || e.name)}</p>`);
}

export async function ligarAvisos() {
  if (!podeAvisar()) return toast('Este navegador não aceita notificação. Use o Chrome.');
  if (await Notification.requestPermission() !== 'granted') return toast('A notificação está bloqueada. Libere no cadeado, ao lado do endereço.');
  try {
    const r = await registro();
    if (!r.active) await new Promise(ok => { const w = r.installing || r.waiting; w.addEventListener('statechange', () => w.state === 'activated' && ok()); setTimeout(ok, 5000); });
    const chave = await (await fetch(FN + '?acao=chave')).text();
    const s = await assinar(r, b64(chave));
    const j = s.toJSON();
    await q(db.from('push_aparelhos').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, nome: nomeAparelho() }, { onConflict: 'endpoint' }));
    await q(db.from('avisos').insert({ titulo: 'Avisos ligados', mensagem: `${nomeAparelho()}: os avisos do Armazém chegam por aqui.` }));
    toast('Avisos ligados neste aparelho');
  } catch (e) { console.error(e); await falhou(e); }
}
export async function desligarAvisos() {
  const r = await navigator.serviceWorker.getRegistration('/app/'), s = await r?.pushManager.getSubscription();
  if (s) { await q(db.from('push_aparelhos').delete().eq('endpoint', s.endpoint)); await s.unsubscribe(); }
  toast('Avisos desligados neste aparelho');
}
export async function telaAvisos() {
  const [l, ligado] = await Promise.all([q(db.from('avisos').select('id,titulo,mensagem,criado_em').order('id', { ascending: false }).limit(30)), avisosLigados()]);
  const quando = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const main = tela({ titulo: 'Avisos', voltar: 'Voltar', aba: 'hoje', corpo: (ligado ? '' : '<div class="card"><div class="t">Receber os avisos neste aparelho</div><div class="bts" style="margin:10px 0 0"><button class="bt bt-p" data-ligar>Ligar avisos</button></div></div>')
    + (l.length ? l.map(a => `<div class="card"><div class="s">${quando(a.criado_em)}</div><div class="t">${esc(a.titulo)}</div><div style="white-space:pre-line;margin-top:4px">${esc(a.mensagem)}</div></div>`).join('') : '<div class="vazio">Nenhum aviso ainda.</div>') });
  main.onclick = async e => { if (e.target.closest('[data-ligar]')) { await ligarAvisos(); telaAvisos(); } };
}
