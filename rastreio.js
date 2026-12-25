/* Facilite · Google Analytics 4 + Pixel da Meta
   GA4: propriedade "Facilite ADM - site" (G-XNWT2XR332)
   Pixel: conjunto de dados "Facilite ADM site" (1862448044962622), portfólio Princy Fotografia
   Uso nas páginas: <script src="rastreio.js"></script> no <head>; eventos com facTrack(nome, dados).
   Endereços com chave de pedido (k) ou de briefing (c) nunca vão para o Google nem para a Meta. */
(function () {
  var GA = 'G-XNWT2XR332', PX = '1862448044962622';
  var SECRET = ['k', 'c', 'token', 'chave'];
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var noPixel = /\/briefing(\.html)?$/.test(path); // depois da compra: só GA, sem remarketing

  function limpar(u) {
    try {
      var x = new URL(u, location.href);
      SECRET.forEach(function (p) { x.searchParams.delete(p) });
      x.hash = '';
      return x.toString();
    } catch (e) { return location.origin + location.pathname }
  }
  function temSegredo(u) {
    try { var x = new URL(u, location.href); return SECRET.some(function (p) { return x.searchParams.has(p) }) } catch (e) { return false }
  }

  /* ---------- origem do visitante (primeiro e último toque) ---------- */
  var q = new URLSearchParams(location.search), o = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'].forEach(function (k) { if (q.get(k)) o[k] = q.get(k).slice(0, 150) });
  var ref = document.referrer && document.referrer.indexOf(location.origin) !== 0 ? limpar(document.referrer).slice(0, 200) : '';
  if (Object.keys(o).length || ref) {
    o.referrer = ref; o.entrada = limpar(location.href).slice(0, 200); o.quando = new Date().toISOString();
    try {
      if (!localStorage.getItem('fac-origem')) localStorage.setItem('fac-origem', JSON.stringify(o));
      localStorage.setItem('fac-origem-ult', JSON.stringify(o));
    } catch (e) {}
  }
  window.facOrigem = function () {
    try { return { primeira: JSON.parse(localStorage.getItem('fac-origem') || 'null'), ultima: JSON.parse(localStorage.getItem('fac-origem-ult') || 'null') } } catch (e) { return {} }
  };

  /* ---------- Google Analytics 4 ---------- */
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments) };
  var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
  document.head.appendChild(s);
  gtag('js', new Date());
  // vale para todos os envios (inclusive rolagem e cliques automáticos), sem chave de pedido
  gtag('set', { page_location: limpar(location.href), page_referrer: document.referrer ? limpar(document.referrer) : '' });
  // a chave do pedido (k) e o token do briefing (c) também estão na lista de "ocultar dados" do fluxo no GA4
  gtag('config', GA, {
    page_location: limpar(location.href),
    page_referrer: document.referrer ? limpar(document.referrer) : '',
    page_title: document.title
  });

  /* ---------- Pixel da Meta ---------- */
  // Só carrega em endereços sem chave secreta; a página do pedido (com k) usa o pixel já carregado antes.
  var pixelOn = !noPixel && !temSegredo(location.href);
  if (pixelOn) {
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s)
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PX);
    fbq('track', 'PageView');
  }

  /* ---------- eventos ----------
     nome: chave do mapa abaixo. dados: {value, currency, content_name, id (para não contar duas vezes), ...}
     Cada evento sai para o GA4 (nome do GA) e, se tiver par, para a Meta. */
  var MAPA = {
    ver_planos:       ['view_item_list', 'ViewContent'],
    iniciar_contrato: ['begin_checkout', 'InitiateCheckout'],
    dados_ok:         ['add_shipping_info', null],
    contrato_ok:      ['add_payment_info', 'AddPaymentInfo'],
    cadastro:         ['generate_lead', 'Lead'],
    compra:           ['purchase', 'Purchase'],
    whatsapp:         ['contato_whatsapp', 'Contact'],
    form_contato:     ['form_contato', 'Contact'],
    briefing_enviado: ['briefing_enviado', null]
  };
  window.facTrack = function (nome, d) {
    d = d || {};
    var m = MAPA[nome] || [nome, null], u = limpar(location.href);
    try {
      gtag('set', { page_location: u });
      var g = { page_location: u };
      for (var k in d) if (k !== 'id' && k !== 'meta') g[k] = d[k];
      if (nome === 'compra' && d.id) g.transaction_id = d.id;
      if (nome === 'cadastro' && d.id) g.pedido_id = d.id;
      gtag('event', m[0], g);
      // qualify_lead já é evento principal (conversão) na propriedade: conta como cadastro concluído
      if (nome === 'cadastro') gtag('event', 'qualify_lead', { page_location: u, value: d.value, currency: d.currency, pedido_id: d.id });
    } catch (e) {}
    if (!m[1] || !window.fbq || !pixelOn) return;
    try {
      var p = {};
      ['value', 'currency', 'content_name', 'content_category', 'num_items'].forEach(function (k) { if (d[k] != null) p[k] = d[k] });
      if (d.meta) for (var j in d.meta) p[j] = d.meta[j];
      var opt = d.id ? { eventID: nome + '-' + d.id } : undefined;
      // se o endereço tem a chave do pedido, tira por um instante para a Meta não receber
      var real = location.href, sujo = temSegredo(real);
      if (sujo) history.replaceState(history.state, '', u);
      fbq('track', m[1], p, opt);
      if (nome === 'cadastro') fbq('track', 'CompleteRegistration', p, d.id ? { eventID: 'cr-' + d.id } : undefined);
      if (sujo) history.replaceState(history.state, '', real);
    } catch (e) {}
  };

  /* ---------- cliques no WhatsApp, em qualquer página ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"],a[href*="api.whatsapp.com"]');
    if (!a) return;
    facTrack('whatsapp', { link_text: (a.textContent || '').trim().slice(0, 60) });
    // botão de contratar: abre o WhatsApp com o plano escolhido e conta como começo de contratação (público "Começou a contratar")
    if (a.dataset.ct) facTrack('iniciar_contrato', { value: +a.dataset.v || 0, currency: 'BRL', content_name: a.dataset.ct, meta: { content_category: 'produtos digitais' } });
  }, true);
})();
