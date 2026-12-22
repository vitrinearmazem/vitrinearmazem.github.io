// De onde o site lê e para onde envia os dados (um lugar só para todas as páginas).
// USAR_BANCO_NOVO = false: planilha (Apps Script). true: banco novo (Supabase).
// Teste sem mudar para o público: abrir com ?novo=1 (fica valendo naquele aparelho até abrir com ?novo=0).
(function () {
  var USAR_BANCO_NOVO = false;
  var PLANILHA = 'https://script.google.com/macros/s/AKfycbzX6TfdgbSE6N6R-M7saDM5BScIjwjVEjWdaNIK5jP4ZJbDtTA94IgqaYWDQddXPmjM/exec';
  var BANCO = 'https://ghpixgbohihgeprlvzcy.supabase.co/functions/v1/site';
  var teste = false;
  try {
    var p = new URLSearchParams(location.search).get('novo');
    if (p === '1') localStorage.setItem('fonte_nova', '1');
    if (p === '0') localStorage.removeItem('fonte_nova');
    teste = localStorage.getItem('fonte_nova') === '1';
  } catch (e) {}
  window.BANCO_NOVO = USAR_BANCO_NOVO || teste;
  window.FONTE_PLANILHA = PLANILHA;
  window.FONTE = window.BANCO_NOVO ? BANCO : PLANILHA;
  if (teste && !USAR_BANCO_NOVO) addEventListener('DOMContentLoaded', function () {
    var d = document.createElement('div');
    d.textContent = 'TESTE – banco novo'; d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;background:#C0392B;color:#fff;font:600 12px Arial;padding:4px 8px;border-radius:6px;pointer-events:none';
    document.body.appendChild(d);
  });
})();
