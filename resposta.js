// "Achou caro?": a resposta pronta para quem recebeu o orçamento, já com a conta feita. Não usa IA, não mexe em tela nem em nuvem.
// Só promete o que está no orçamento. Testes: bun testes/resposta.js
var MGResposta = (function () {
  'use strict';
  var P = typeof module !== 'undefined' ? require('./pedidos.js') : MGPedidos;
  var SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function n(x) { var v = Number(x); return isFinite(v) ? v : 0; }
  function brl(v) { return 'R$ ' + P.cent(n(v)).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function qtd(v) { return String(Math.round(n(v) * 100) / 100).replace('.', ','); }
  function juntar(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
  function dia(d) { var p = d.split('-'); return SEMANA[new Date(+p[0], +p[1] - 1, +p[2]).getDay()] + ', ' + p[2] + '/' + p[1]; }
  function leva(itens) { return juntar(itens.map(function (l) { return qtd(l.un) + ' ' + l.nome; })); }
  function oi(p) { return 'Oi, ' + p.cliente_nome + '! '; }
  function copia(p) { return JSON.parse(JSON.stringify(p)); }

  // "Tá caro": mostra o que está incluído e puxa a conversa para quanto a pessoa quer gastar.
  function caro(p) {
    var c = P.conta(p), da = p.itens.some(function (l) { return n(l.un) > 1; });      // um bolo só não diminui: a saída é outra opção
    return oi(p) + 'Entendo. O valor de ' + brl(c.total) + ' é por ' + leva(p.itens) + (c.frete > 0 ? ', já com a entrega' : '') + '.\n' + (da ? 'Dá para ajustar a quantidade e caber' : 'Posso montar outra opção que caiba') + ' no que você quer gastar. Quanto você pensou?';
  }

  // "Só tenho R$ X": quantas unidades cabem, pelo mesmo preço de cada uma. O que é 1 só (um bolo) fica inteiro ou sai.
  function caber(p, valor) {
    var q = copia(p), c = P.conta(p), sobra = P.cent(n(valor) - c.frete), fator = c.bruto > 0 ? c.vendido / c.bruto : 1, um, varios, preso = 0, solto = 0;
    function custa(l, un) { return n(l.preco) * n(l.vendas) * fator * un / n(l.un); }
    if (sobra >= c.vendido - 0.009) return { igual: true, p: q, total: c.total };
    um = q.itens.filter(function (l) { return n(l.un) <= 1; }); varios = q.itens.filter(function (l) { return n(l.un) > 1; });
    um.forEach(function (l) { preso += custa(l, n(l.un)); }); varios.forEach(function (l) { solto += custa(l, n(l.un)); });
    if (preso > sobra + 0.009 || !(solto > 0)) return null;
    var f = (sobra - preso) / solto;
    varios.forEach(function (l) { var un = Math.floor(n(l.un) * f + 1e-6); l.vendas = Math.round(n(l.vendas) * un / n(l.un) * 1e6) / 1e6; l.feito = 0; l.un = un; });
    q.itens = q.itens.filter(function (l) { return l.un > 0; });
    if (!varios.some(function (l) { return l.un > 0; })) return null;
    if (c.desconto > 0) q.desconto = P.cent(P.conta(Object.assign(copia(q), { desconto: 0 })).bruto * (1 - fator));
    return { p: q, total: P.conta(q).total };
  }
  function tenho(p, valor) {
    var r = caber(p, valor);
    if (!r) return oi(p) + 'Com ' + brl(valor) + ' eu não consigo fazer este pedido. Quer que eu monte outra opção dentro desse valor?';
    if (r.igual) return oi(p) + 'Dá certo! O seu orçamento é ' + brl(r.total) + '. Posso confirmar?';
    return oi(p) + 'Com ' + brl(valor) + ' eu faço ' + leva(r.p.itens) + (P.conta(p).frete > 0 ? ', já com a entrega' : '') + '. Fica ' + brl(r.total) + '.\nPosso confirmar?';
  }

  // "Faz desconto?": o que o desconto tira da sobra só aparece para quem vende.
  function comDesconto(p, pct) {
    var q = copia(p), a = P.conta(p), b;
    q.desconto = P.cent(a.desconto + a.vendido * pct); b = P.conta(q);
    return { p: q, tira: P.cent(a.vendido - b.vendido), total: b.total, antes: a, depois: b };
  }
  function desconto(p, pct) {
    return oi(p) + (pct > 0 ? 'Consigo fazer o seu pedido por ' + brl(comDesconto(p, pct).total) + '. Posso confirmar?'
      : 'Neste pedido eu não consigo dar desconto. Se ajudar, ' + (p.itens.some(function (l) { return n(l.un) > 1; }) ? 'ajusto a quantidade para caber' : 'monto outra opção que caiba') + ' no que você quer gastar. Quer que eu veja?');
  }

  // "Sumiu": retoma sem cobrar.
  function sumiu(p, hoje) {
    var q = 'Passando para saber do orçamento de ' + leva(p.itens) + ', ' + brl(P.conta(p).total) + '.';
    return oi(p) + q + '\n' + (p.entrega_dia && p.entrega_dia < hoje ? 'O dia que a gente tinha combinado já passou. Quer marcar outra data?' : 'Posso confirmar para ' + dia(p.entrega_dia) + '?');
  }
  return { caro: caro, caber: caber, tenho: tenho, comDesconto: comDesconto, desconto: desconto, sumiu: sumiu, brl: brl, leva: leva };
})();
if (typeof module !== 'undefined') module.exports = MGResposta;
