/* Tabela de preços dos produtos digitais da Facilite (valores em centavos).
   A MESMA tabela e a MESMA conta ficam no sistema (painel, worker.js): o sistema refaz a conta
   e é ele que vale na cobrança. Mudou um preço aqui? Mude lá também. */
/* Dados de quem vende, para o contrato e o rodapé (Decreto 7.962/2013). Enquanto estiver vazio, nada aparece.
   Ex.: { razao: 'Nome ou razão social', doc: 'CNPJ 00.000.000/0001-00', endereco: 'Rua, número, bairro, Itacaré/BA', email: 'contato@…' } */
const FAC_EMPRESA = { razao: '', doc: '', endereco: '', email: '' };
const FAC_PRECOS = {
  versao: '2026-12-22',
  prazos: {
    1: { nome: 'Mensal', meses: 1, desc: 0, impl: 1 },
    6: { nome: '6 meses', meses: 6, desc: 0.10, impl: 0.5 },
    12: { nome: '12 meses', meses: 12, desc: 0.20, impl: 0 }
  },
  pacotes: {
    essencial: { nome: 'Essencial', sub: 'Site + robô de atendimento', mensal: { 1: 44700, 6: 39700, 12: 34700 }, impl: { 1: 149700, 6: 74700, 12: 0 }, servicos: ['site', 'robo'], extras: [] },
    reservas: { nome: 'Profissional', sub: 'Tudo do Essencial + anúncios que trazem hóspedes', mensal: { 1: 99700, 6: 87700, 12: 79700 }, impl: { 1: 199700, 6: 99700, 12: 0 }, servicos: ['site', 'robo', 'trafego', 'precos'], extras: ['otimizacao'] },
    marca: { nome: 'Premium', sub: 'Tudo do Profissional + redes sociais, influenciadores e brindes', mensal: { 1: 149700, 6: 134700, 12: 119700 }, impl: { 1: 299700, 6: 149700, 12: 0 }, servicos: ['site', 'robo', 'trafego', 'precos', 'instapro', 'gads'], extras: ['otimizacao', 'identidade', 'fotovideo', 'consultoria'] }
  },
  servicos: {
    site: { nome: 'Sistema Facilite + site com reservas', mensal: 19700, impl: 149700 },
    robo: { nome: 'Robô de IA no WhatsApp', mensal: 29700, impl: 49700 },
    trafego: { nome: 'Tráfego pago no Instagram e Facebook', mensal: 49700, impl: 29700 },
    gads: { nome: 'Google Ads', mensal: 29700, impl: 0 },
    insta: { nome: 'Instagram Essencial', mensal: 49700, impl: 0 },
    instapro: { nome: 'Instagram Pro', mensal: 79700, impl: 0 },
    precos: { nome: 'Revisão mensal de preços', mensal: 14700, impl: 0 }
  },
  extras: {
    fotos: { nome: 'Ensaio de fotos', valor: 45000, porImovel: true },
    video: { nome: 'Ensaio de vídeo', valor: 45000, porImovel: true },
    fotovideo: { nome: 'Ensaio de fotos e vídeo', valor: 75000, porImovel: true },
    otimizacao: { nome: 'Otimização dos anúncios Airbnb e Booking', valor: 49700, porImovel: true },
    anuncio: { nome: 'Novo anúncio em plataforma (Booking, Vrbo, Decolar)', valor: 29700, porImovel: true },
    identidade: { nome: 'Identidade visual', valor: 49700, porImovel: false },
    consultoria_online: { nome: 'Consultoria do imóvel (online)', valor: 34700, porImovel: true },
    consultoria: { nome: 'Consultoria do imóvel (presencial)', valor: 59700, porImovel: true },
    kit: { nome: 'Kit do anfitrião (contrato, regras e guia do hóspede)', valor: 29700, porImovel: false },
    estudo: { nome: 'Estudo de preço da região', valor: 19700, porImovel: true }
  },
  descQtd: { 2: 0.05, 3: 0.08, 4: 0.10 },     // monte o seu: desconto por quantidade de serviços mensais
  pixAvista: 0.05,                           // Pix à vista do período (6 ou 12 meses)
  tipos: { casa: 'Casa, chalé ou apartamento', pousada: 'Pousada ou hotel', hostel: 'Hostel' },                       // tipos de hospedagem: casa entra por imóvel; pousada, hotel e hostel por faixa de hóspedes por dia
  faixas: [{ ate: 15, fator: 1.3 }, { ate: 30, fator: 1.7 }, { ate: 60, fator: 2.3 }, { ate: 100, fator: 3 }],
  mesmoLugar: 0.15,                          // cada acomodação a mais no mesmo lugar, com um site só
  adicional: [1, 0.8, 0.8, 0.7, 0.7],        // imóveis em endereços diferentes: 1º cheio, 2º e 3º com 20% off, 4º e 5º com 30% off
  implAdicional: 0.5,                        // implantação de cada imóvel a mais (endereços diferentes)
  maxImoveis: 5
};

/* Conta do pedido. sel = { pacote | servicos[], extras[], prazo, imoveis, mesmoLugar, forma }
   forma: 'cartao' (assinatura mensal), 'pix_mensal' (Pix todo mês), 'pix_avista' (período todo no Pix) */
function facCalc(sel) {
  const P = FAC_PRECOS, out = { erros: [] };
  const prazo = [1, 6, 12].includes(+sel.prazo) ? +sel.prazo : 12, pz = P.prazos[prazo];
  const tipo = P.tipos[sel.tipo] ? sel.tipo : 'casa';
  let fator = 1, hospedes = 0, faixaAte = 0;
  if (tipo !== 'casa') {
    hospedes = Math.max(0, parseInt(sel.hospedes, 10) || 0);
    const fx = P.faixas.find(f => hospedes <= f.ate);
    if (!hospedes) out.erros.push('Escolha quantos hóspedes vocês recebem por dia.');
    else if (!fx) out.erros.push('Para mais de ' + P.faixas[P.faixas.length - 1].ate + ' hóspedes por dia, a gente faz uma proposta pelo WhatsApp.');
    else { fator = fx.fator; faixaAte = fx.ate; }
  }
  const n = tipo === 'casa' ? Math.min(P.maxImoveis, Math.max(1, parseInt(sel.imoveis, 10) || 1)) : 1;
  const mesmo = n > 1 && !!sel.mesmoLugar;
  let forma = ['cartao', 'pix_mensal', 'pix_avista'].includes(sel.forma) ? sel.forma : 'cartao';
  if (forma === 'pix_avista' && prazo === 1) forma = 'pix_mensal';
  const r100 = v => Math.round(v / 100) * 100;
  let baseM = 0, baseI = 0, implPz = 0, servicos = [], inclusos = [], nome = '';
  const pac = sel.pacote && P.pacotes[sel.pacote];
  if (pac) {
    nome = 'Pacote ' + pac.nome; baseM = pac.mensal[prazo]; baseI = pac.impl[1]; implPz = pac.impl[prazo];
    servicos = pac.servicos.slice(); inclusos = pac.extras.slice();
  } else {
    servicos = [...new Set((sel.servicos || []).filter(k => P.servicos[k]))];
    if (servicos.includes('insta') && servicos.includes('instapro')) servicos = servicos.filter(k => k !== 'insta');
    if (servicos.includes('gads') && !servicos.includes('trafego')) out.erros.push('O Google Ads só pode ser contratado junto com o tráfego pago no Instagram e Facebook.');
    if (servicos.includes('trafego') && !servicos.includes('site') && !servicos.includes('robo')) out.erros.push('O tráfego pago precisa do site ou do robô: sem eles, o anúncio não tem para onde levar.');
    if (!servicos.length) out.erros.push('Escolha pelo menos um serviço mensal.');
    const soma = servicos.reduce((s, k) => s + P.servicos[k].mensal, 0);
    const dq = P.descQtd[Math.min(servicos.length, 4)] || 0;
    baseM = r100(soma * (1 - dq) * (1 - pz.desc)); baseI = servicos.reduce((s, k) => s + P.servicos[k].impl, 0); implPz = baseI * pz.impl;
    nome = 'Plano personalizado'; out.descQtd = dq;
  }
  const fatM = mesmo ? 1 + P.mesmoLugar * (n - 1) : P.adicional.slice(0, n).reduce((a, b) => a + b, 0);
  const fatI = mesmo ? 1 : 1 + P.implAdicional * (n - 1);
  const mensal = r100(baseM * fatM * fator);
  const implantacao = r100(implPz * fatI * fator);
  const implCheia = r100(baseI * fatI * fator);
  const extras = [];
  for (const k of [...new Set([...(sel.extras || []), ...inclusos])]) {
    const e = P.extras[k]; if (!e) continue;
    const q = e.porImovel && !mesmo ? n : 1, inc = inclusos.includes(k);
    extras.push({ k, nome: e.nome, qtd: q, valor: inc ? 0 : r100(e.valor * fator) * q, incluso: inc });
  }
  const extrasTotal = extras.reduce((s, e) => s + e.valor, 0);
  const periodo = forma === 'pix_avista' ? r100(mensal * pz.meses * (1 - P.pixAvista)) : 0;
  const hoje = forma === 'pix_avista' ? periodo + implantacao + extrasTotal : mensal + implantacao + extrasTotal;
  Object.assign(out, {
    nome, pacote: pac ? sel.pacote : null, servicos, prazo, prazoNome: pz.nome, meses: pz.meses, imoveis: n, mesmoLugar: mesmo, forma,
    tipo, tipoNome: P.tipos[tipo], hospedes, faixaAte, fator,
    mensal, implantacao, implCheia, extras, extrasTotal, periodo, hoje,
    contratoTotal: forma === 'pix_avista' ? hoje : mensal * pz.meses + implantacao + extrasTotal,
    ok: out.erros.length === 0
  });
  return out;
}
if (typeof module !== 'undefined') module.exports = { FAC_PRECOS, facCalc };
