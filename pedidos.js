// A conta dos pedidos: preço e custo gravados no dia, margem de cada venda e o que falta produzir.
// Não mexe em tela nem em nuvem. Testes: bun testes/pedidos.js
var MGPedidos = (function () {
  'use strict';
  var M = typeof module !== 'undefined' ? require('./motor.js') : MGMotor;
  function n(x) { var v = Number(x); return isFinite(v) ? v : 0; }
  function cent(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
  function casas(v, c) { var f = Math.pow(10, c); return Math.round(v * f) / f; }
  function porId(lista, id) { return (lista || []).filter(function (x) { return x.id === id; })[0]; }
  function rende(it) { return n(it.rende) > 0 ? n(it.rende) : 1; }
  function porVenda(it) { return n(it.porVenda) > 0 ? n(it.porVenda) : 1; }

  // Minutos de uma receita inteira: o tempo do produto mais o tempo das massas e recheios que entram nele.
  function minutos(seg, it) {
    return n(it.minutos) + (it.ficha || []).reduce(function (s, l) {
      var p = l.preparo && porId(seg.preparos, l.preparo);
      return s + (p ? n(l.qtd) * n(p.minutos) / rende(p) : 0);
    }, 0);
  }

  // Uma linha do pedido, com a conta do dia: se a compra subir amanhã, o pedido não muda.
  function linha(seg, it, canal, vendas) {
    var r = M.preco(seg, it, canal);
    if (!r.viavel || !(r.custoVenda > 0)) return null;
    return { item: it.id || '', nome: it.nome, vendas: vendas, un: casas(vendas * porVenda(it), 4), preco: cent(r.preco), certo: cent(r.preco),
      custo: casas(r.custoVenda, 4), mao: casas(minutos(seg, it) / 60 * M.valorHora(seg) / rende(it) * porVenda(it), 4),
      taxas: casas(r.taxas, 6), meta: casas(r.margem, 6), feito: 0 };
  }

  // Quanto sobra e a que distância da meta. A hora de trabalho não é prejuízo: tem nível próprio.
  function nivel(vendido, sobra, mao, meta) {
    if (sobra >= meta * vendido - 0.005 && sobra >= 0) return 'meta';
    if (sobra >= -0.005) return 'baixo';
    return sobra + mao >= -0.005 ? 'hora' : 'perde';
  }
  function fechar(c) {
    c.sobra = c.vendido - c.taxas - c.custo;
    c.margem = c.vendido > 0 ? c.sobra / c.vendido : null;
    c.meta = c.bruto > 0 ? c.metaR / c.bruto : 0;
    c.nivel = nivel(c.vendido, c.sobra, c.mao, c.meta);
    return c;
  }
  function pago(p) { return cent((p.pagamentos || []).reduce(function (s, x) { return s + n(x.valor); }, 0)); }

  // O frete entra no total que a cliente paga, mas fica fora da margem: ele cobre a entrega.
  function conta(p) {
    var c = { bruto: 0, custo: 0, mao: 0, taxas: 0, metaR: 0 };
    (p.itens || []).forEach(function (l) {
      var v = n(l.preco) * n(l.vendas);
      c.bruto += v; c.custo += n(l.custo) * n(l.vendas); c.mao += n(l.mao) * n(l.vendas); c.taxas += v * n(l.taxas); c.metaR += v * n(l.meta);
    });
    c.desconto = Math.min(n(p.desconto), c.bruto);
    c.vendido = c.bruto - c.desconto;
    var t = c.bruto > 0 ? c.taxas / c.bruto : 0;
    c.taxas = t * c.vendido;                                       // taxa e imposto incidem no preço já com desconto
    fechar(c);
    c.frete = n(p.frete); c.total = cent(c.vendido + c.frete); c.pago = pago(p); c.falta = cent(c.total - c.pago);
    var den = 1 - t - c.meta;
    c.folga = den > 0 ? Math.max(0, Math.floor((c.vendido - c.custo / den) * 100 + 1e-6) / 100) : 0;   // desconto que ainda cabe sem sair da meta
    return c;
  }

  // Vários pedidos juntos.
  function somar(pedidos) {
    var s = { bruto: 0, vendido: 0, custo: 0, mao: 0, taxas: 0, metaR: 0, falta: 0, total: 0, quantos: pedidos.length };
    pedidos.forEach(function (p) {
      var c = conta(p);
      ['bruto', 'vendido', 'custo', 'mao', 'taxas', 'metaR', 'total'].forEach(function (k) { s[k] += c[k]; });
      s.falta += Math.max(0, c.falta);
    });
    return fechar(s);
  }

  // ---------- situação e prazo ----------
  function aberto(p) { return p.situacao === 'confirmado' || p.situacao === 'pronto'; }
  function atrasado(p, hoje) { return aberto(p) && p.entrega_dia < hoje; }
  function ordem(a, b) { var x = a.entrega_dia + (a.entrega_hora || '99') + a.id, y = b.entrega_dia + (b.entrega_hora || '99') + b.id; return x < y ? -1 : (x > y ? 1 : 0); }
  function somaDias(d, q) { var p = d.split('-'), x = new Date(+p[0], +p[1] - 1, +p[2] + q); return dataDe(x); }
  function dataDe(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function semana(pedidos, hoje) {
    return [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = somaDias(hoje, i);
      return { dia: d, pedidos: pedidos.filter(function (p) { return aberto(p) && p.entrega_dia === d; }).sort(ordem) };
    });
  }
  // Quanto do pedido já está feito, de 0 a 1.
  function andamento(p) {
    var l = p.itens || []; if (!l.length) return 0;
    return l.reduce(function (s, x) { return s + Math.min(1, n(x.feito) / (n(x.un) || 1)); }, 0) / l.length;
  }
  function mudar(p, situacao) {
    var q = JSON.parse(JSON.stringify(p)); q.situacao = situacao;
    if (situacao === 'pronto' || situacao === 'entregue') q.itens.forEach(function (l) { l.feito = l.un; });
    if (situacao === 'confirmado' && (p.situacao === 'pronto' || p.situacao === 'entregue')) q.itens.forEach(function (l) { l.feito = 0; });
    return q;
  }

  // ---------- produção ----------
  // O produto do cardápio que está na linha: pelo código e, se ele foi apagado e refeito, pelo nome.
  function produto(seg, l) { return (l.item && porId(seg.itens, l.item)) || (seg.itens || []).filter(function (x) { return x.nome === l.nome; })[0] || null; }
  function chaveDe(seg, l) { var it = produto(seg, l); return it ? (it.id || 'nome:' + it.nome) : 'nome:' + l.nome; }
  // Os pedidos somados por produto. perdeu = o que deixou de sobrar por vender abaixo do preço certo do dia, com o desconto junto.
  function agrupar(seg, pedidos) {
    var m = {}, lista = [];
    pedidos.slice().sort(ordem).forEach(function (p) {
      var c = conta(p), f = c.bruto > 0 ? c.vendido / c.bruto : 0;
      p.itens.forEach(function (l) {
        var k = chaveDe(seg, l), x = m[k], v = n(l.preco) * n(l.vendas);
        if (!x) {
          var it = produto(seg, l);
          x = m[k] = { chave: k, nome: it ? it.nome : l.nome, it: it, un: 0, feito: 0, quem: [], bruto: 0, vendido: 0, custo: 0, mao: 0, taxas: 0, metaR: 0, perdeu: 0 };
          lista.push(x);
        }
        x.un += n(l.un); x.feito += Math.min(n(l.feito), n(l.un)); x.quem.push({ pedido: p, un: n(l.un), feito: n(l.feito) });
        x.bruto += v; x.vendido += v * f; x.custo += n(l.custo) * n(l.vendas); x.mao += n(l.mao) * n(l.vendas); x.taxas += v * f * n(l.taxas); x.metaR += v * n(l.meta);
        x.perdeu += Math.max(0, n(l.certo) * n(l.vendas) - v * f) * (1 - n(l.taxas));
      });
    });
    return lista.map(fechar);
  }
  // Um cartão por produto: quanto foi pedido, quanto está feito, quantas receitas faltam e quanto ele deixa.
  function producao(seg, pedidos) {
    var lista = agrupar(seg, pedidos.filter(aberto));
    lista.forEach(function (x) {
      x.falta = casas(Math.max(0, x.un - x.feito), 4); x.rende = x.it ? rende(x.it) : 1;
      x.receitas = Math.ceil(x.falta / x.rende - 1e-9); x.sobram = casas(x.receitas * x.rende - x.falta, 4);
      x.minutos = x.it ? x.receitas * minutos(seg, x.it) : 0;
    });
    return lista;
  }
  function pronto(lista) {
    var tudo = lista.reduce(function (s, x) { return s + x.un / x.rende; }, 0);
    return tudo > 0 ? lista.reduce(function (s, x) { return s + x.feito / x.rende; }, 0) / tudo : 0;
  }
  // O que vai nas receitas que faltam: massas e recheios (o que se faz) e ingredientes (o que se compra).
  function materiais(seg, lista) {
    var ps = {}, is = {};
    lista.forEach(function (x) {
      if (!x.it || !x.receitas) return;
      (x.it.ficha || []).forEach(function (l) {
        if (l.insumo) { is[l.insumo] = (is[l.insumo] || 0) + n(l.qtd) * x.receitas; return; }
        var p = porId(seg.preparos, l.preparo); if (!p) return;
        var q = n(l.qtd) * x.receitas; ps[p.id] = (ps[p.id] || 0) + q;
        (p.ficha || []).forEach(function (f) { is[f.insumo] = (is[f.insumo] || 0) + n(f.qtd) * q / rende(p); });
      });
    });
    return {
      preparos: (seg.preparos || []).filter(function (p) { return ps[p.id]; }).map(function (p) { return { nome: p.nome, qtd: ps[p.id], medida: p.medida }; }),
      insumos: (seg.insumos || []).filter(function (i) { return is[i.id] && i.medida !== 'uso'; }).map(function (i) {
        return { nome: i.nome, usa: is[i.id], medida: i.medida, compra: i.compra || '', emb: n(i.rende) > 0 ? Math.ceil(is[i.id] / n(i.rende) - 1e-9) : 0 };
      })
    };
  }
  // Fez (ou desfez) unidades de um produto: entra primeiro no pedido que sai antes. Devolve só os pedidos que mudaram.
  function marcar(seg, pedidos, chave, quanto) {
    var falta = Math.abs(quanto), mais = quanto > 0, mudou = [];
    var fila = pedidos.filter(aberto).sort(ordem); if (!mais) fila.reverse();
    fila.forEach(function (p) {
      if (falta <= 1e-9) return;
      var q = null;
      p.itens.forEach(function (l, i) {
        if (falta <= 1e-9 || chaveDe(seg, l) !== chave) return;
        var cabe = Math.min(falta, mais ? Math.max(0, n(l.un) - n(l.feito)) : n(l.feito));
        if (cabe <= 1e-9) return;
        q = q || JSON.parse(JSON.stringify(p));
        q.itens[i].feito = casas(n(l.feito) + (mais ? cabe : -cabe), 4); falta -= cabe;
      });
      if (!q) return;
      var tudo = q.itens.every(function (l) { return n(l.feito) >= n(l.un) - 1e-9; });
      q.situacao = tudo ? 'pronto' : 'confirmado';
      mudou.push(q);
    });
    return mudou;
  }

  // ---------- caixa do mês ----------
  // Venda conta no mês da entrega; recebimento, no dia em que o dinheiro entrou. Orçamento e cancelado não são venda.
  function vale(p) { return aberto(p) || p.situacao === 'entregue'; }
  function mesDe(d) { return String(d || '').slice(0, 7); }
  function somaMeses(m, q) { var p = m.split('-'); return dataDe(new Date(+p[0], +p[1] - 1 + q, 1)).slice(0, 7); }
  function doMes(pedidos, m) { return pedidos.filter(function (p) { return vale(p) && mesDe(p.entrega_dia) === m; }); }
  function meses(pedidos, de, ate) {
    var l = [];
    for (var m = de; m <= ate; m = somaMeses(m, 1)) l.push({ mes: m, conta: somar(doMes(pedidos, m)) });
    return l;
  }
  function caixa(seg, pedidos, m) {
    var l = doMes(pedidos, m), c = somar(l), ent = l.filter(function (p) { return p.situacao === 'entregue'; });
    c.entregues = ent.length;
    c.recebido = cent(pedidos.reduce(function (s, p) { return s + (p.pagamentos || []).reduce(function (t, x) { return t + (mesDe(x.dia) === m ? n(x.valor) : 0); }, 0); }, 0));
    c.faltaAntes = somar(pedidos.filter(function (p) { return vale(p) && mesDe(p.entrega_dia) < m; })).falta;
    // As quatro partes fecham no centavo com o vendido.
    c.partes = { taxas: cent(c.taxas), hora: cent(c.mao), sobra: cent(c.sobra) };
    c.partes.ingredientes = cent(cent(c.vendido) - c.partes.taxas - c.partes.hora - c.partes.sobra);
    c.voce = cent(c.partes.hora + c.partes.sobra);                 // a hora dela também fica com ela
    c.produtos = agrupar(seg, l).sort(function (a, b) { return b.sobra - a.sobra; });
    c.perdeu = cent(c.produtos.reduce(function (s, x) { return s + x.perdeu; }, 0));
    return c;
  }

  return { vale: vale, mesDe: mesDe, somaMeses: somaMeses, meses: meses, caixa: caixa, produto: produto, linha: linha, conta: conta, somar: somar, pago: pago, minutos: minutos, aberto: aberto, atrasado: atrasado, ordem: ordem, somaDias: somaDias, dataDe: dataDe,
           semana: semana, andamento: andamento, mudar: mudar, producao: producao, pronto: pronto, materiais: materiais, marcar: marcar, cent: cent };
})();
if (typeof module !== 'undefined') module.exports = MGPedidos;
