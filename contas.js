// Contas do mês, desconto e MEI: as contas das abas EQUILIBRIO (ou META), DESCONTOS e MEI 2027 das planilhas, com os números que o app já tem.
var MGContas = (function () {
  'use strict';
  var M = typeof MGMotor !== 'undefined' ? MGMotor : require('./motor.js');
  var DIAS = 26;                                          // dias de trabalho no mês, como na planilha
  // Valores de 2027 conferidos para a edição 2027 da planilha: salário mínimo do Decreto 13.219, de 23/12/2026.
  var MEI = { ano: 2027, salario: 1743, cbsIbs: 1, icms: 1, iss: 5, limite: 110000, mes: 9166.67, folga: 1.2 };
  function n(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function cent(v) { return Math.round(v * 100) / 100; }

  // O que uma venda deixa para pagar as contas. Quando a hora sai dos custos do mês, ela já é parte dessas contas e volta para cá.
  function venda(seg, item, canal, precoNovo) {
    var r = M.preco(seg, item, canal);
    if (!r.viavel) return null;
    var hoje = n(item.precoHoje) > 0, p = precoNovo != null ? precoNovo : (hoje ? item.precoHoje : r.preco), hora = 0;
    if ((seg.config || {}).horaModo === 'custos') hora = r.partes.maoDeObra / (n(item.rende) > 0 ? item.rende : 1) * (n(item.porVenda) > 0 ? item.porVenda : 1);
    return { preco: p, hoje: hoje, deixa: p * (1 - r.taxas) - r.custoVenda + hora, foraDaFaixa: r.foraDaFaixa };
  }
  function quantas(total, deixa) { return deixa > 0.005 ? Math.ceil(cent(total) / deixa - 1e-9) : null; }

  // Quantas vendas pagam as contas do mês: vendendo só um produto, e misturando todos (a média do que cada venda deixa).
  function pagar(seg, canal) {
    var total = M.totalFixos(seg), horas = (seg.config || {}).horaModo === 'custos' ? M.horasVendaveis(seg.config) : 0;
    var itens = (seg.itens || []).map(function (it, i) {
      var v = venda(seg, it, canal);
      if (!v || v.foraDaFaixa || !(M.preco(seg, it, canal).custoVenda > 0)) return null;
      var q = quantas(total, v.deixa);
      return { i: i, nome: it.nome, preco: v.preco, hoje: v.hoje, deixa: v.deixa, vendas: q, cabem: horas > 0 && n(it.minutos) > 0 ? Math.floor(horas * 60 / it.minutos) : null };
    }).filter(Boolean).sort(function (a, b) { return b.deixa - a.deixa; });
    var bons = itens.filter(function (x) { return x.vendas !== null; }), media = bons.reduce(function (s, x) { return s + x.deixa; }, 0) / (bons.length || 1);
    var mix = bons.length ? quantas(total, media) : null;
    return { total: total, itens: itens, media: bons.length ? media : null, vendas: mix, porDia: mix === null ? null : Math.ceil(mix / DIAS) };
  }

  // Desconto: quanto a sobra cai e quanto a mais precisa vender para ficar com o mesmo dinheiro.
  function desconto(seg, item, canal, d) {
    var a = venda(seg, item, canal); if (!a) return null;
    var por = cent(a.preco * (1 - d)), b = venda(seg, item, canal, por);
    return { de: a.preco, por: por, antes: a.deixa, depois: b.deixa, extra: a.deixa > 0.005 && b.deixa > 0.005 ? a.deixa / b.deixa - 1 : null };
  }

  // MEI: tipo 'com' (comércio ou indústria), 'serv' (serviços) ou 'dois'.
  function das(tipo) {
    if (!/^(com|serv|dois)$/.test(tipo || '')) return 0;
    return cent(MEI.salario * 0.05 + MEI.cbsIbs + (tipo === 'serv' ? 0 : MEI.icms) + (tipo === 'com' ? 0 : MEI.iss));
  }
  // abriu = mês em que abriu o MEI em 2027 (0 = já era MEI antes). mesAtual = 1 a 12, dentro de 2027.
  function limite(abriu, vendido, mesAtual) {
    var teto = n(abriu) > 0 ? cent(MEI.mes * (13 - abriu)) : MEI.limite, falta = cent(teto - vendido), meses = 13 - Math.max(mesAtual || 1, n(abriu) || 1);
    return { teto: teto, folga: cent(teto * MEI.folga), usado: vendido / teto, falta: falta, porMes: falta > 0 ? falta / meses : 0, passou: vendido > teto + 0.005, saiu: vendido > teto * MEI.folga + 0.005 };
  }
  return { DIAS: DIAS, MEI: MEI, venda: venda, pagar: pagar, desconto: desconto, das: das, limite: limite };
})();
if (typeof module !== 'undefined') module.exports = MGContas;
