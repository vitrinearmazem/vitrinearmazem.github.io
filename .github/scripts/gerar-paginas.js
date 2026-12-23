// ===== Vitrine Armazém – gera uma página por máquina =====
// Roda no GitHub (tarefa "Páginas das máquinas"), todo dia às 7h e pelo botão Run workflow.
//  - Lê os dados da vitrine no Apps Script (o mesmo link que o site usa).
//  - Máquina na vitrine: página completa (fotos, preço, ficha, WhatsApp, Quem vende).
//  - Máquina que saiu: a página continua no ar, com selo VENDIDO (ou INDISPONÍVEL),
//    até 3 parecidas da mesma categoria e o botão "Encomendar uma parecida".
//  - Se o nome da máquina mudar, o endereço antigo vira um atalho para o novo.
//  - Atualiza o sitemap.xml (vitrine + todas as páginas de máquinas).
//  - Capa para a prévia do link (WhatsApp, Facebook, Google): 1200x630 com a foto INTEIRA
//    no meio e a própria foto desfocada no fundo, em maquinas/capas/<nº>.jpg
//    (sem isso o WhatsApp corta a foto). Só refaz quando a foto muda.
// O controle fica em maquinas/estado.json (não apague).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
let sharp = null;
try { sharp = require('sharp'); } catch (e) { console.log('Sem o sharp: as prévias usam a foto original.'); }

// Mesma fonte do site: a chave USAR_BANCO_NOVO do fonte.js decide (planilha ou banco novo)
const FONTE = fs.readFileSync(path.join(__dirname, '..', '..', 'fonte.js'), 'utf8');
const URL_DADOS = /USAR_BANCO_NOVO = true/.test(FONTE) ? FONTE.match(/BANCO = '([^']+)'/)[1] : FONTE.match(/PLANILHA = '([^']+)'/)[1] + '?formato=json';
const SITE = 'https://vitrinearmazem.com.br/';
const RAIZ = path.join(__dirname, '..', '..');
const PASTA = path.join(RAIZ, 'maquinas');
const ARQ_ESTADO = path.join(PASTA, 'estado.json');
const PASTA_CAPAS = path.join(PASTA, 'capas');
const WHATS = '5517981991295';

// ---------- utilidades ----------
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
const titulo = i => (i.marca && String(i.desc || '').toLowerCase().indexOf(String(i.marca).toLowerCase()) < 0 ? i.marca + ' ' : '') + (i.desc || '');
const tituloLink = i => (i.marca ? i.marca + ' ' : '') + (i.desc || '');   // igual ao index.html (para o endereço)
const arquivoDe = i => i.n + '-' + (slug(tituloLink(i)) || 'maquina') + '.html';
const brl = v => Number(v) > 0 ? 'R$ ' + Math.round(Number(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : 'Consulte';
const ehVeiculo = i => /ve[ií]c/i.test(String(i.cat || ''));
const horTexto = i => Number(i.hor) > 0 ? Math.round(Number(i.hor)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (ehVeiculo(i) ? ' km' : ' h') : '';
const hojeIso = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);   // data de Brasília
const jsonLd = o => JSON.stringify(o).replace(/</g, '\\u003c');

const PLURAL = {
  'Trator': 'todos os tratores', 'Implemento': 'todos os implementos', 'Acessório': 'todos os acessórios',
  'Colheitadeira': 'todas as colheitadeiras', 'Veículos': 'todos os veículos',
  'Pulverizador Autopropelido': 'todos os pulverizadores autopropelidos', 'Outro': 'todos os outros itens'
};
const todosDa = cat => PLURAL[cat] || ('todos os itens de ' + String(cat || '').toLowerCase());

// ---------- peças da página ----------
const CSS = `
:root{--azul:#0E4D8A;--navy:#0B3C6B;--navy2:#072B4D;--amar:#F7A200;--amar2:#FFB42A;--amaresc:#8A5E00;--amarcl:#FFE9BE;--fundo:#EFEADF;--texto:#16202A;--sec:#57616C;--linha:#E3DED1;--verde:#1C7A39}
*{box-sizing:border-box}
html,body{margin:0}
body{font-family:Barlow,Arial,sans-serif;background:var(--fundo);color:var(--texto);font-size:16px}
h1,.sc{font-family:"Saira Condensed",Arial,sans-serif}
svg{display:block}
a{color:var(--azul)}
.wrap{max-width:680px;margin:0 auto;min-height:100vh;display:flex;flex-direction:column;background:var(--fundo)}
.cab{background:var(--navy2);color:#fff;padding:12px 16px;padding-top:calc(12px + env(safe-area-inset-top,0px));display:flex;align-items:center;gap:11px;text-decoration:none}
.cab img{width:40px;height:40px;border-radius:9px;background:#fff;object-fit:contain}
.cab b{display:block;font-family:"Saira Condensed",Arial,sans-serif;font-size:21px;font-weight:800;line-height:1;text-transform:uppercase;letter-spacing:.3px}
.cab span{font-size:12.5px;color:#A9C6E4;font-weight:600}
.stripe{height:6px;background:repeating-linear-gradient(135deg,var(--amar) 0 14px,#0C3157 14px 28px)}
.trilha{padding:12px 16px 0;font-size:13px;color:var(--sec)}
.trilha a{color:var(--sec)}
.fwrap{margin:12px 16px 0;position:relative}
.fotos{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:14px;background:#1b2b3a;aspect-ratio:4/3;scrollbar-width:none}
.fotos::-webkit-scrollbar{display:none}
.fotos .ft{flex:none;width:100%;height:100%;position:relative;overflow:hidden;scroll-snap-align:start}
.fotos .ft .bg{position:absolute;inset:-24px;background:center/cover no-repeat;filter:blur(18px) brightness(.8)}
.fotos .ft img{position:relative;display:block;width:100%;height:100%;object-fit:contain}
.semfoto{width:100%;display:flex;align-items:center;justify-content:center;background:#E4DECF url('/logo.jpg') center/40% no-repeat;color:var(--sec)}
.cinza .ft{filter:grayscale(1)}
.cont{position:absolute;bottom:10px;right:10px;background:rgba(0,0,0,.6);color:#fff;font-size:13px;padding:3px 11px;border-radius:999px}
.selo{position:absolute;top:0;left:0;color:#fff;font-family:"Saira Condensed",Arial,sans-serif;font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:.4px;padding:5px 15px 5px 11px;clip-path:polygon(0 0,100% 0,88% 100%,0 100%)}
.selo.vend{background:var(--verde)}.selo.ind{background:#5B6570}.selo.res{background:#C0392B}
.topo{padding:15px 16px 0;display:flex;flex-direction:column;gap:2px}
.cat{font-family:"Saira Condensed",Arial,sans-serif;font-weight:700;font-size:14px;color:var(--amaresc);text-transform:uppercase;letter-spacing:.5px}
h1{margin:0;font-size:30px;font-weight:800;line-height:1}
.sub{font-size:15px;color:var(--sec);margin-top:4px}
.prbox{margin:13px 16px 0;display:flex;align-items:center;gap:8px;background:var(--navy);border-radius:12px;padding:12px 15px;position:relative;overflow:hidden}
.prbox::before{content:'';position:absolute;left:0;top:0;bottom:0;width:7px;background:repeating-linear-gradient(135deg,var(--amar) 0 9px,#0C3157 9px 18px)}
.prbox .l{font-family:"Saira Condensed",Arial,sans-serif;font-weight:700;font-size:13px;color:#9FC0E0;text-transform:uppercase;letter-spacing:.5px;margin-left:7px}
.prbox .preco{font-family:"Saira Condensed",Arial,sans-serif;font-weight:900;font-size:33px;color:var(--amar2);margin-left:auto;line-height:.9}
.acoes{padding:13px 16px 0;display:flex;flex-direction:column;gap:9px}
.bt{display:flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;border-radius:11px;padding:14px;font-family:"Saira Condensed",Arial,sans-serif;font-weight:800;font-size:17px;text-transform:uppercase;letter-spacing:.3px}
.bt svg{width:19px;height:19px;flex:none}
.bt.zap{background:var(--verde);color:#fff}
.bt.sec{background:#fff;color:var(--navy);border:2px solid var(--navy);font-size:15px;padding:12px}
.dupla{display:flex;gap:9px}.dupla .bt{flex:1;padding:12px 8px}
.box{margin:16px 16px 0;background:#fff;border:2px solid var(--linha);border-radius:12px;padding:14px}
.box .tt{font-family:"Saira Condensed",Arial,sans-serif;font-size:18px;font-weight:800;text-transform:uppercase;letter-spacing:.3px;margin-bottom:11px}
.ficha{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.ficha .f{background:#fff;border:2px solid var(--linha);border-radius:11px;padding:9px 11px;display:flex;align-items:center;gap:10px}
.ficha .f .ci2{width:33px;height:33px;border-radius:8px;background:var(--navy);display:flex;align-items:center;justify-content:center;flex:none;color:var(--amar)}
.ficha .f .ci2 svg{width:19px;height:19px}
.ficha small{display:block;font-size:11px;color:var(--sec);text-transform:uppercase;letter-spacing:.4px}
.ficha b{font-family:"Saira Condensed",Arial,sans-serif;font-weight:800;font-size:16px}
.fichabox{background:none;border:0;padding:0}
.texto{margin:14px 16px 0;font-size:15px;line-height:1.5;color:var(--sec)}
.info{font-size:15px;line-height:1.55}
.quem .rot{font-family:"Saira Condensed",Arial,sans-serif;font-weight:700;font-size:12px;color:var(--amaresc);text-transform:uppercase;letter-spacing:.4px}
.quem .nm{font-family:"Saira Condensed",Arial,sans-serif;font-size:21px;font-weight:800;color:var(--navy);margin:3px 0 6px}
.quem p{margin:0 0 8px;font-size:15px;line-height:1.5}
.quem .end{font-size:14px;line-height:1.6;color:#374151}
.quem a{font-size:15px;font-weight:700}
.vt{margin:18px 16px 0;padding-top:14px;border-top:2px solid var(--linha);display:flex;flex-direction:column;gap:8px}
.vt .tt{font-family:"Saira Condensed",Arial,sans-serif;font-size:18px;font-weight:800;text-transform:uppercase;letter-spacing:.3px}
.aviso{margin:14px 16px 0;background:var(--amarcl);border:2px solid var(--amar);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px}
.aviso p{margin:0;font-size:15px;line-height:1.5;color:#4A3B14}
.par{margin:18px 16px 0;display:flex;flex-direction:column;gap:10px}
.par .tt{font-family:"Saira Condensed",Arial,sans-serif;font-size:18px;font-weight:800;text-transform:uppercase;letter-spacing:.3px}
.pc{display:flex;gap:12px;background:#fff;border:2px solid var(--linha);border-radius:12px;padding:10px;text-decoration:none;color:var(--texto)}
.pc .f{width:96px;height:74px;border-radius:9px;background:#E4DECF center/cover no-repeat;flex-shrink:0}
.pc .n{font-family:"Saira Condensed",Arial,sans-serif;font-size:16px;font-weight:800;line-height:1.1}
.pc .s{font-size:13px;color:var(--sec)}
.pc .v{font-family:"Saira Condensed",Arial,sans-serif;font-size:19px;font-weight:900;color:var(--amar);margin-top:2px}
.rod{margin-top:24px;background:var(--navy2);color:#9FC0E0;padding:16px;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));font-size:13px;line-height:1.5}
:focus-visible{outline:3px solid var(--amar);outline-offset:2px}
`;

// Google Analytics (mesmo código das páginas principais da vitrine)
const GA_TAG = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-V9E0Y74FPG"></script>' +
  "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-V9E0Y74FPG');</script>";

const ICONE_ZAP = '<svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.3L3 21l2.2-5.2A8.4 8.4 0 1 1 21 11.5z"></path></svg>';
// Ícones de uma cor só (herdam a cor do texto do botão)
const ICONE_INT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.2-5.6A8.4 8.4 0 1 1 21 11.5z"/></svg>';
const ICONE_PROP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.4"/></svg>';
const ICONE_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5 15.4 6.5M8.6 13.5 15.4 17.5"/></svg>';
// Ícones da ficha (traço, uma cor)
const IC = {
  cat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.4"/></svg>',
  marca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7v6c0 5 4 8 9 9 5-1 9-4 9-9V7z"/></svg>',
  ano: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>',
  hora: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 13l4-2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 7 9 18l-5-5"/></svg>'
};

function cabeca(t, desc, url, capa, ld, indexar, nItem) {
  return '<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8">' +
    // Link compartilhado (termina em ?v=1): a pessoa vai direto para a página completa do item na Vitrine.
    // A prévia do WhatsApp continua usando a foto desta página, e quem chega pelo Google fica aqui.
    (nItem != null ? '<script>if(/[?&]v=1/.test(location.search))location.replace("/#item-' + encodeURIComponent(nItem) + '");</script>' : '') +
    GA_TAG +
    // Analytics: registra a abertura da página da máquina (com o número), igual ao site
    (nItem != null ? '<script>gtag("event","ver_maquina",' + jsonLd({ item: String(nItem), nome: t }) + ');</script>' : '') +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<title>' + esc(t) + '</title>' +
    '<meta name="description" content="' + esc(desc) + '">' +
    (indexar ? '' : '<meta name="robots" content="noindex">') +
    '<link rel="canonical" href="' + esc(url) + '">' +
    '<meta property="og:title" content="' + esc(t) + '">' +
    '<meta property="og:description" content="' + esc(desc) + '">' +
    (capa && capa.url
      ? '<meta property="og:image" content="' + esc(capa.url) + '">' +
        (capa.larg ? '<meta property="og:image:width" content="' + capa.larg + '"><meta property="og:image:height" content="' + capa.alt + '">' : '')
      : '<meta property="og:image" content="' + SITE + 'logo-jumil.jpg">') +
    '<meta property="og:url" content="' + esc(url) + '"><meta property="og:type" content="product">' +
    '<meta property="og:site_name" content="Vitrine Armazém"><meta property="og:locale" content="pt_BR">' +
    '<meta name="theme-color" content="#0E4D8A"><link rel="icon" href="/icon-192.png">' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link href="https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@600;700;800;900&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">' +
    '<style>' + CSS + '</style>' +
    '<script type="application/ld+json">' + jsonLd(ld) + '</script>' +
    '</head><body><div class="wrap">' +
    '<a class="cab" href="/"><img src="/logo.jpg" alt="Armazém do Agro"><div><b>Vitrine Armazém</b><span>Tratores e implementos · Rio Preto/SP</span></div></a><div class="stripe"></div>';
}

function quemVende(cfg) {
  return '<div class="box quem"><div class="rot">Quem vende</div><div class="nm">Armazém do Agro</div>' +
    '<p>Nossa loja em São José do Rio Preto: tratores, implementos e peças, novos e usados. Revenda oficial Jumil.</p>' +
    '<div class="end">Rua Sebastião Rodrigues Goulart, 45 · Vila Cassini<br>Loja (17) 3388-0422 · WhatsApp (17) 98199-1295</div>' +
    (cfg.chegar ? '<a href="' + esc(cfg.chegar) + '" target="_blank" rel="noopener">Como chegar na loja</a>' : '') +
    '</div>';
}

const RODAPE = '<div class="rod">Armazém do Agro · Revenda oficial Jumil<br>Rua Sebastião Rodrigues Goulart, 45 · São José do Rio Preto/SP</div></div>';

function blocoFotos(i, selo, cinza) {
  const fotos = (i.fotos || []).filter(Boolean);
  const imgs = fotos.length
    ? fotos.map((f, k) => '<div class="ft"><div class="bg" style="background-image:url(\'' + esc(f) + '\')"></div>' +
        '<img ' + (k ? 'loading="lazy" ' : '') + 'src="' + esc(f) + '" alt="' + esc(titulo(i)) + (k ? ' – foto ' + (k + 1) : '') + '"></div>').join('')
    : '<div class="semfoto">Foto em breve</div>';
  return '<div class="fwrap' + (cinza ? ' cinza' : '') + '"><div class="fotos" id="fotos">' + imgs + '</div>' + selo +
    (fotos.length > 1 && !cinza ? '<span class="cont" id="cont">1/' + fotos.length + ' ⇆</span>' : '') + '</div>';
}

const SCRIPT_FOTOS = '<script>(function(){var f=document.getElementById("fotos"),c=document.getElementById("cont");' +
  'if(f&&c)f.addEventListener("scroll",function(){c.textContent=(Math.round(f.scrollLeft/f.clientWidth)+1)+"/"+f.children.length+" ⇆";});})();</script>';

function ldProduto(i, url, disponibilidade) {
  const o = {
    '@context': 'https://schema.org', '@type': 'Product', name: titulo(i), sku: String(i.n),
    description: (infoUmaLinha(i) ? infoUmaLinha(i) + ' ' : '') + textoMaquina(i), category: i.cat || undefined,
    image: (i.fotos || []).filter(Boolean),
    itemCondition: i.cond === 'Novo' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer', url: url, priceCurrency: 'BRL', availability: disponibilidade,
      seller: { '@type': 'Organization', name: 'Armazém do Agro' },
      // Entrega: o site não envia (retirada ou frete a combinar com o vendedor)
      shippingDetails: {
        '@type': 'OfferShippingDetails', doesNotShip: true,
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'BR' }
      },
      // Devolução: sem devolução (decisão do Vitor em 24/11/2026)
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy', applicableCountry: 'BR',
        returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted'
      }
    }
  };
  if (i.marca) o.brand = { '@type': 'Brand', name: i.marca };
  if (Number(i.valor) > 0) o.offers.price = Math.round(Number(i.valor));
  return o;
}

// Descrição da máquina (coluna "Descrição no site" da aba Ofertas). Vazia = só o texto padrão.
const infoDe = i => String(i.info || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
const infoUmaLinha = i => infoDe(i).replace(/\s*\n+\s*/g, ' ').trim();
function blocoInfo(i) {
  const t = infoDe(i);
  return t ? '<div class="box"><div class="tt">Sobre a máquina</div><div class="info">' + esc(t).replace(/\n/g, '<br>') + '</div></div>' : '';
}
function descMeta(i) {   // descrição para o Google (até ~155 caracteres)
  const base = [titulo(i), i.ano, String(i.cond || '').toLowerCase()].filter(Boolean).join(', ') + (i.regiao ? ', em ' + i.regiao : '') + '.';
  const extra = infoUmaLinha(i);
  const t = extra ? base + ' ' + extra : textoMaquina(i);
  return t.length > 155 ? t.slice(0, 152).replace(/\s+\S*$/, '') + '…' : t;
}

function textoMaquina(i) {
  const partes = [titulo(i), i.ano, String(i.cond || '').toLowerCase()].filter(Boolean).join(', ');
  return partes + (i.regiao ? ', disponível em ' + i.regiao : '') +
    '. À venda pelo Armazém do Agro, loja de máquinas e implementos em São José do Rio Preto, que atende produtores de toda a região. ' +
    'Fale com a gente pelo WhatsApp para fotos, vídeo e condições de pagamento.';
}

// ---------- página: máquina disponível ----------
function paginaDisponivel(i, cfg, capa) {
  const url = SITE + 'maquinas/' + arquivoDe(i);
  const t = titulo(i);
  const sub = [i.ano, i.cond, i.regiao].filter(Boolean).join(' · ');
  const tituloAba = t + (i.ano ? ' ' + i.ano : '') + (i.cond ? ' ' + String(i.cond).toLowerCase() : '') +
    (i.regiao ? ' em ' + i.regiao : '') + ' | Vitrine Armazém';
  const reservado = i.disp === 'Reservado';
  const ficha = [['Categoria', i.cat, IC.cat], ['Marca', i.marca, IC.marca], ['Ano', i.ano, IC.ano], ['Condição', i.cond, IC.check],
    ['Estado', i.estado && i.estado !== i.cond ? i.estado : '', IC.marca], [ehVeiculo(i) ? 'KM' : 'Horímetro', horTexto(i), IC.hora],
    ['Região', i.regiao, IC.pin], ['Nº na vitrine', i.n, IC.cat]]
    .filter(x => x[1] !== '' && x[1] != null).map(x => '<div class="f"><span class="ci2">' + x[2] + '</span><div><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b></div></div>').join('');
  const zap = i.link || ('https://wa.me/' + WHATS + '?text=' + encodeURIComponent('Olá Vitor! Vi na Vitrine Armazém o item nº ' + i.n + ' – ' + t + '.'));

  return cabeca(tituloAba, descMeta(i), url, capa,
      ldProduto(i, url, reservado ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/InStock'), true, i.n) +
    '<div class="trilha"><a href="/">Vitrine</a> › <a href="/#cat-' + encodeURIComponent(i.cat || '') + '">' + esc(i.cat) + '</a> › ' + esc(i.desc) + '</div>' +
    blocoFotos(i, reservado ? '<span class="selo res">Reservado</span>' : '', false) +
    '<div class="topo"><div class="cat">' + esc(i.cat || 'Máquina') + ' · Nº ' + esc(i.n) + '</div><h1>' + esc(t) + '</h1>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' +
    '<div class="prbox"><span class="l">Preço</span><span class="preco">' + brl(i.valor) + '</span></div>' +
    '<div class="acoes"><a class="bt zap" href="' + esc(zap) + '" target="_blank" rel="noopener">' + ICONE_ZAP + 'Chamar no WhatsApp</a>' +
    '<a class="bt sec" href="/?acao=interesse#item-' + encodeURIComponent(i.n) + '">' + ICONE_INT + 'Tenho interesse</a>' +
    '<div class="dupla"><a class="bt sec" href="/?acao=proposta#item-' + encodeURIComponent(i.n) + '">' + ICONE_PROP + 'Fazer proposta</a>' +
    '<a class="bt sec" href="/?acao=compartilhar#item-' + encodeURIComponent(i.n) + '">' + ICONE_SHARE + 'Compartilhar</a></div></div>' +
    '<div class="box fichabox"><div class="tt">Ficha da máquina</div><div class="ficha">' + ficha + '</div></div>' +
    blocoInfo(i) +
    '<div class="texto">' + esc(textoMaquina(i)) + '</div>' +
    quemVende(cfg) +
    '<div class="vt"><div class="tt">Veja também</div>' +
    '<a href="/#cat-' + encodeURIComponent(i.cat || '') + '">Ver ' + esc(todosDa(i.cat)) + ' da vitrine</a>' +
    (cfg.encomendar ? '<a href="' + esc(cfg.encomendar) + '" target="_blank" rel="noopener">Não achou? Encomende sua máquina</a>' : '') +
    '</div>' + RODAPE + SCRIPT_FOTOS + '</body></html>\n';
}

// ---------- página: máquina vendida / indisponível ----------
function paginaSaiu(i, arquivo, situacao, parecidas, cfg, capa) {
  const url = SITE + 'maquinas/' + arquivo;
  const t = titulo(i);
  const vendido = situacao === 'Vendido';
  const sub = (i.cat ? i.cat + ' · ' : '') + (vendido ? 'Vendido pelo Armazém do Agro' : 'Não está mais disponível');
  const encomendar = cfg.encomendar ||
    ('https://wa.me/' + WHATS + '?text=' + encodeURIComponent('Olá Vitor! Procuro um parecido com o item nº ' + i.n + ' – ' + t + '.'));
  const lista = parecidas.map(p =>
    '<a class="pc" href="/maquinas/' + esc(arquivoDe(p)) + '"><div class="f"' +
    ((p.fotos || [])[0] ? ' style="background-image:url(\'' + esc(String(p.fotos[0]).replace(/sz=w\d+/, 'sz=w300')) + '\')"' : '') + '></div>' +
    '<div><div class="n">' + esc(titulo(p)) + '</div><div class="s">' + esc([p.ano, p.cond].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="v">' + brl(p.valor) + '</div></div></a>').join('');

  return cabeca(t + (vendido ? ' – vendido' : '') + ' | Vitrine Armazém',
      (vendido ? 'Vendido pelo Armazém do Agro. ' : '') + 'Procura um ' + t + ' parecido? O Armazém do Agro encontra para você.', url,
      capa, ldProduto(i, url, vendido ? 'https://schema.org/SoldOut' : 'https://schema.org/OutOfStock'), true) +
    '<div class="trilha"><a href="/">Vitrine</a> › <a href="/#cat-' + encodeURIComponent(i.cat || '') + '">' + esc(i.cat) + '</a> › ' + esc(i.desc) + '</div>' +
    blocoFotos(i, vendido ? '<span class="selo vend">VENDIDO</span>' : '<span class="selo ind">INDISPONÍVEL</span>', true) +
    '<div class="topo"><h1>' + esc(t) + '</h1><div class="sub">' + esc(sub) + '</div></div>' +
    '<div class="aviso"><p>' + (vendido ? 'Esta máquina já foi vendida.' : 'Esta máquina não está mais na vitrine.') +
    ' Procura uma parecida? A gente encontra para você.</p>' +
    '<a class="bt zap" href="' + esc(encomendar) + '" target="_blank" rel="noopener">Encomendar uma parecida</a></div>' +
    '<div class="par">' + (lista ? '<div class="tt">Parecidas disponíveis agora</div>' + lista : '') +
    '<a href="/#cat-' + encodeURIComponent(i.cat || '') + '" style="font-size:15px;margin-top:4px">Ver ' + esc(todosDa(i.cat)) + ' da vitrine</a></div>' +
    quemVende(cfg) + RODAPE + '</body></html>\n';
}

// Capa 1200x630 para a prévia do link: foto inteira no meio, a mesma foto desfocada no fundo.
// Devolve { url, larg, alt }. Se não der (sem foto, sem sharp, foto fora do ar), usa a foto original.
async function capaDe(n, foto, e) {
  if (!foto) return null;
  const original = { url: foto };
  if (!sharp) return original;
  const versao = crypto.createHash('md5').update(String(foto)).digest('hex').slice(0, 8);
  const arq = path.join(PASTA_CAPAS, n + '.jpg');
  const pronta = { url: SITE + 'maquinas/capas/' + n + '.jpg?v=' + versao, larg: 1200, alt: 630 };
  if (e && e.capaVersao === versao && fs.existsSync(arq)) return pronta;
  try {
    const r = await fetch(foto, { redirect: 'follow' });
    if (!r.ok) throw new Error('foto ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const fundo = await sharp(buf).rotate().resize(1200, 630, { fit: 'cover' }).blur(28)
      .modulate({ brightness: 0.75 }).toBuffer();
    const frente = await sharp(buf).rotate().resize(1200, 630, { fit: 'inside' }).toBuffer();
    if (!fs.existsSync(PASTA_CAPAS)) fs.mkdirSync(PASTA_CAPAS, { recursive: true });
    await sharp(fundo).composite([{ input: frente, gravity: 'center' }]).jpeg({ quality: 82 }).toFile(arq);
    if (e) e.capaVersao = versao;
    return pronta;
  } catch (err) {
    console.log('Capa do nº ' + n + ' não gerada (' + err.message + '); usando a foto original.');
    return original;
  }
}

// Endereço antigo (o nome da máquina mudou): leva para o novo
function paginaAtalho(novo) {
  const url = SITE + 'maquinas/' + novo;
  return '<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8"><title>Vitrine Armazém</title>' +
    '<meta name="robots" content="noindex"><link rel="canonical" href="' + url + '">' +
    '<meta http-equiv="refresh" content="0; url=' + novo + '"></head>' +
    '<body><a href="' + novo + '">Abrir a página da máquina</a></body></html>\n';
}

// ---------- principal ----------
async function main() {
  const r = await fetch(URL_DADOS, { redirect: 'follow' });
  if (!r.ok) throw new Error('Dados da vitrine indisponíveis (' + r.status + ')');
  const dados = await r.json();
  if (!dados || !Array.isArray(dados.itens)) throw new Error('Dados da vitrine sem a lista de itens.');

  if (!fs.existsSync(PASTA)) fs.mkdirSync(PASTA, { recursive: true });
  let estado = {};
  if (fs.existsSync(ARQ_ESTADO)) estado = JSON.parse(fs.readFileSync(ARQ_ESTADO, 'utf8'));

  // Proteção: se a vitrine vier vazia de repente, não marca tudo como vendido
  const ativosAntes = Object.values(estado).filter(e => e.situacao === 'Disponível').length;
  if (!dados.itens.length && ativosAntes > 3) throw new Error('A vitrine veio vazia; nada foi alterado.');

  const linkCfg = nome => {
    const c = (dados.config || []).find(x => String(x.opcao || '').toLowerCase().indexOf(nome) >= 0);
    return c ? c.link : '';
  };
  const cfg = { encomendar: linkCfg('encomendar'), chegar: linkCfg('chegar') };
  const saidas = {};
  (dados.saidas || []).forEach(s => { saidas[String(s.n)] = String(s.sit || ''); });

  const hoje = hojeIso();
  const ativos = {};
  dados.itens.forEach(i => { ativos[String(i.n)] = i; });

  // 1) Máquinas na vitrine
  for (const i of dados.itens) {
    const n = String(i.n);
    const arq = arquivoDe(i);
    const antigo = estado[n];
    if (antigo && antigo.arquivo && antigo.arquivo !== arq) {
      fs.writeFileSync(path.join(PASTA, antigo.arquivo), paginaAtalho(arq));
      antigo.antigos = (antigo.antigos || []).concat(antigo.arquivo);
    }
    const dadosItem = {
      n: i.n, cat: i.cat, cond: i.cond, marca: i.marca, desc: i.desc, ano: i.ano, estado: i.estado,
      regiao: i.regiao, valor: i.valor, hor: i.hor, fotos: i.fotos, disp: i.disp
    };
    const marca = { capaVersao: antigo && antigo.capaVersao };
    const capa = await capaDe(n, (i.fotos || [])[0], marca);
    const html = paginaDisponivel(i, cfg, capa);
    const caminho = path.join(PASTA, arq);
    const mudou = !fs.existsSync(caminho) || fs.readFileSync(caminho, 'utf8') !== html;
    if (mudou) fs.writeFileSync(caminho, html);
    estado[n] = {
      arquivo: arq, situacao: 'Disponível', dados: dadosItem,
      antigos: (antigo && antigo.antigos) || [],
      capaVersao: marca.capaVersao,
      atualizado: mudou || !antigo ? hoje : (antigo.atualizado || hoje)
    };
  }

  // 2) Máquinas que saíram da vitrine
  for (const n of Object.keys(estado)) {
    if (ativos[n]) continue;
    const e = estado[n];
    const situacao = saidas[n] === 'Vendido' ? 'Vendido' : 'Indisponível';
    const base = e.dados || {};
    const parecidas = dados.itens.filter(p => p.cat === base.cat)
      .sort((a, b) => Math.abs((a.valor || 0) - (base.valor || 0)) - Math.abs((b.valor || 0) - (base.valor || 0)))
      .slice(0, 3);
    const capa = await capaDe(n, (base.fotos || [])[0], e);
    const html = paginaSaiu(base, e.arquivo, situacao, parecidas, cfg, capa);
    const caminho = path.join(PASTA, e.arquivo);
    const mudou = !fs.existsSync(caminho) || fs.readFileSync(caminho, 'utf8') !== html;
    if (mudou) fs.writeFileSync(caminho, html);
    if (e.situacao === 'Disponível') e.saiuEm = hoje;
    if (mudou) e.atualizado = hoje;
    e.situacao = situacao;
  }

  // 3) Sitemap
  const urls = ['  <url><loc>' + SITE + '</loc><changefreq>daily</changefreq><priority>1.0</priority></url>']
    .concat(Object.keys(estado).sort((a, b) => Number(b) - Number(a)).map(n => {
      const e = estado[n];
      return '  <url><loc>' + SITE + 'maquinas/' + e.arquivo + '</loc><lastmod>' + (e.atualizado || hoje) + '</lastmod>' +
        '<priority>' + (e.situacao === 'Disponível' ? '0.8' : '0.4') + '</priority></url>';
    }));
  fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');

  fs.writeFileSync(ARQ_ESTADO, JSON.stringify(estado, null, 1));
  const disp = Object.values(estado).filter(e => e.situacao === 'Disponível').length;
  console.log('Páginas: ' + disp + ' disponíveis, ' + (Object.keys(estado).length - disp) + ' vendidas/indisponíveis.');
}

main().catch(e => { console.error(e.message); process.exit(1); });
