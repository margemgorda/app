// A conta da agenda: expediente, horário livre, encaixe, repetição e cliente sumido. Não mexe em tela nem em nuvem.
// O horário marcado é um pedido (pedidos.js): confirmado = marcado, pronto = a pessoa confirmou, entregue = feito, faltou e cancelado.
// Testes: bun testes/agenda.js
var MGAgenda = (function () {
  'use strict';
  var P = typeof module !== 'undefined' ? require('./pedidos.js') : MGPedidos;
  var HORA = /^([01]\d|2[0-3]):[0-5]\d$/, DIA = /^20\d\d-\d\d-\d\d$/, PASSOS = [15, 20, 30, 60], DURA = 30;
  var SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function n(x) { var v = Number(x); return isFinite(v) ? v : 0; }
  function min(h) { return HORA.test(h || '') ? +h.slice(0, 2) * 60 + +h.slice(3) : null; }
  function hm(m) { m = Math.max(0, Math.min(1439, Math.round(m))); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  function diaDaSemana(d) { var p = d.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getDay(); }
  function entre(a, b) { var x = a.split('-'), y = b.split('-'); return Math.round((Date.UTC(+y[0], +y[1] - 1, +y[2]) - Date.UTC(+x[0], +x[1] - 1, +x[2])) / 86400000); }
  function agora() { var d = new Date(); return { dia: P.dataDe(d), min: d.getHours() * 60 + d.getMinutes() }; }

  // ---------- o horário de atendimento ----------
  function faixa(v) { return Array.isArray(v) && min(v[0]) !== null && min(v[1]) !== null && min(v[1]) > min(v[0]) ? [v[0], v[1]] : null; }
  // Lê config.agenda e devolve sempre algo que funciona, mesmo com o dado faltando ou estragado.
  function horario(cfg) {
    var a = (cfg || {}).agenda, tem = !!a && typeof a === 'object' && !Array.isArray(a), util = ['09:00', '19:00'];
    return {
      feito: tem,
      dias: tem && Array.isArray(a.dias) && a.dias.length === 7 ? a.dias.map(faixa) : [null, util, util, util, util, util, util],
      almoco: tem ? faixa(a.almoco) : ['12:00', '13:00'],
      passo: tem && PASSOS.indexOf(a.passo) >= 0 ? a.passo : 30,
      folgas: (tem && Array.isArray(a.folgas) ? a.folgas : []).filter(function (f) { return f && DIA.test(f.dia || ''); }).slice(0, 100).map(function (f) {
        var x = faixa([f.de, f.ate]);
        return { dia: f.dia, de: x ? x[0] : '', ate: x ? x[1] : '', nome: String(f.nome || '').slice(0, 40) };
      })
    };
  }
  function tirar(lista, ini, fim) {
    var r = [];
    lista.forEach(function (x) {
      if (fim <= x[0] || ini >= x[1]) { r.push(x); return; }
      if (ini > x[0]) r.push([x[0], ini]);
      if (fim < x[1]) r.push([fim, x[1]]);
    });
    return r;
  }
  function pausas(h, dia) {
    var l = h.almoco ? [{ ini: min(h.almoco[0]), fim: min(h.almoco[1]), nome: 'Almoço' }] : [];
    h.folgas.forEach(function (f) { if (f.dia === dia) l.push({ ini: f.de ? min(f.de) : 0, fim: f.ate ? min(f.ate) : 1440, nome: f.nome || (f.de ? 'Fechado' : 'Folga'), folga: true }); });
    return l;
  }
  // As partes do dia em que se atende, em minutos: [[540, 720], [780, 1140]].
  function expediente(h, dia) {
    var f = h.dias[diaDaSemana(dia)];
    return f ? pausas(h, dia).reduce(function (l, p) { return tirar(l, p.ini, p.fim); }, [[min(f[0]), min(f[1])]]) : [];
  }

  // ---------- o horário marcado ----------
  function duracao(p) { var m = (p.itens || []).reduce(function (s, l) { return s + n(l.min) * (n(l.vendas) || 1); }, 0); return m > 0 ? Math.min(1440, Math.round(m)) : DURA; }
  function comeco(p) { return min(p.entrega_hora); }
  function fim(p) { return comeco(p) === null ? null : comeco(p) + duracao(p); }
  function doDia(pedidos, dia) { return pedidos.filter(function (p) { return P.vale(p) && p.entrega_dia === dia; }).sort(P.ordem); }
  // Um serviço da lista de preços virando linha do horário. Vale o preço que a pessoa cobra hoje; sem ele, o certo.
  function linha(seg, it, canal) {
    var l = P.linha(seg, it, canal, 1), m = P.minutos(seg, it) / (n(it.rende) > 0 ? n(it.rende) : 1);
    if (!l) l = { item: it.id || '', nome: it.nome, vendas: 1, un: 1, preco: 0, certo: 0, custo: 0, mao: 0, taxas: 0, meta: 0, feito: 0 };
    if (n(it.precoHoje) > 0) l.preco = P.cent(n(it.precoHoje));
    l.min = m > 0 ? Math.round(m) : DURA;
    return l;
  }

  // ---------- horário livre ----------
  function livres(h, pedidos, dia, ag, menos) {
    if (dia < ag.dia) return [];
    var l = expediente(h, dia);
    if (dia === ag.dia) l = tirar(l, 0, Math.ceil(ag.min / 5) * 5);
    doDia(pedidos, dia).forEach(function (p) { if (p.id !== menos && comeco(p) !== null) l = tirar(l, comeco(p), fim(p)); });
    return l;
  }
  // Os começos que cabem. Cada vão começa de onde ele abre: corte que acaba às 9:40 oferece 9:40, sem buraco na agenda.
  function opcoes(h, pedidos, dia, dura, ag, menos) {
    var r = [];
    livres(h, pedidos, dia, ag, menos).forEach(function (x) { for (var t = x[0]; t + dura <= x[1]; t += h.passo) r.push(hm(t)); });
    return r;
  }
  function proximo(h, pedidos, dia, dura, ag) {
    for (var i = 0; i < 60; i++) { var d = P.somaDias(dia, i), o = opcoes(h, pedidos, d, dura, ag); if (o.length) return { dia: d, hora: o[0] }; }
    return null;
  }
  // O que há de estranho nesse horário. Nada disso impede de marcar: encaixe existe, e quem decide é a pessoa.
  function choque(h, pedidos, dia, hora, dura, menos) {
    var a = min(hora), b = a + dura, r = { com: [], motivo: '' };
    if (a === null) return r;
    r.com = doDia(pedidos, dia).filter(function (p) { return p.id !== menos && comeco(p) !== null && comeco(p) < b && fim(p) > a; });
    if (!expediente(h, dia).some(function (x) { return a >= x[0] && b <= x[1]; })) {
      var f = h.dias[diaDaSemana(dia)], p = pausas(h, dia).filter(function (x) { return x.ini < b && x.fim > a; })[0];
      r.motivo = !f ? 'fechado' : (a < min(f[0]) || b > min(f[1]) ? 'fora' : (p ? (p.folga ? 'folga' : 'almoco') : 'fora'));
      if (p && p.folga) r.motivo = 'folga';
    }
    return r;
  }
  // O dia inteiro em ordem: horários, vãos livres e pausas.
  function linhaDoTempo(h, pedidos, dia, ag) {
    var l = doDia(pedidos, dia).map(function (p) { return { tipo: 'hora', ini: comeco(p) === null ? 1440 : comeco(p), p: p }; }), f = h.dias[diaDaSemana(dia)];
    livres(h, pedidos, dia, ag).forEach(function (x) { if (x[1] - x[0] >= 10) l.push({ tipo: 'livre', ini: x[0], fim: x[1] }); });
    if (f) pausas(h, dia).forEach(function (x) {
      var a = Math.max(x.ini, min(f[0])), b = Math.min(x.fim, min(f[1]));
      if (b > a) l.push({ tipo: 'pausa', ini: a, fim: b, nome: x.nome });
    });
    var peso = { hora: 0, pausa: 1, livre: 2 };
    return l.sort(function (a, b) { return a.ini - b.ini || peso[a.tipo] - peso[b.tipo] || (a.p && b.p ? P.ordem(a.p, b.p) : 0); });
  }
  function resumo(h, pedidos, dia, ag) {
    var l = doDia(pedidos, dia), s = P.somar(l);
    return { quantos: l.length, total: P.cent(s.total), falta: P.cent(s.falta), livre: livres(h, pedidos, dia, ag).reduce(function (t, x) { return t + x[1] - x[0]; }, 0) };
  }
  // Já passou e ninguém disse se foi feito.
  function semBaixa(pedidos, ag) {
    return pedidos.filter(function (p) { return P.aberto(p) && (p.entrega_dia < ag.dia || (p.entrega_dia === ag.dia && fim(p) !== null && fim(p) <= ag.min)); }).sort(P.ordem);
  }
  function repetir(dia, cada, vezes) { var r = []; for (var i = 1; i <= vezes; i++) r.push(P.somaDias(dia, cada * i)); return r; }

  // ---------- clientes ----------
  function cliente(c, pedidos, ag) {
    var meus = pedidos.filter(function (p) { return p.cliente_id === c.id; }).sort(P.ordem), feitos = meus.filter(function (p) { return p.situacao === 'entregue'; });
    var vem = meus.filter(function (p) { return P.aberto(p) && (p.entrega_dia > ag.dia || (p.entrega_dia === ag.dia && (fim(p) === null || fim(p) > ag.min))); });
    var ult = feitos.length ? feitos[feitos.length - 1] : null;
    return { todos: meus.slice().reverse(), visitas: feitos.length, faltas: meus.filter(function (p) { return p.situacao === 'faltou'; }).length, ultima: ult, proximo: vem[0] || null,
      ha: ult ? entre(ult.entrega_dia, ag.dia) : null, s: P.somar(meus.filter(P.vale)) };
  }
  // Já veio, faz tempo que não vem e não tem nada marcado. O mais sumido primeiro.
  function sumidos(clientes, pedidos, ag, dias) {
    return clientes.map(function (c) { return { c: c, r: cliente(c, pedidos, ag) }; }).filter(function (x) { return x.r.ultima && !x.r.proximo && x.r.ha >= dias; }).sort(function (a, b) { return b.r.ha - a.r.ha; });
  }

  // ---------- mensagens do WhatsApp ----------
  function juntar(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
  function servicos(p) { return juntar((p.itens || []).map(function (l) { return (n(l.vendas) > 1 ? n(l.vendas) + ' ' : '') + l.nome; })); }
  function dataFalada(dia, hoje) { var q = entre(hoje, dia); return (q === 0 ? 'hoje, ' : (q === 1 ? 'amanhã, ' : '')) + SEMANA[diaDaSemana(dia)] + ', ' + dia.slice(8) + '/' + dia.slice(5, 7); }
  function texto(tipo, p, loja, hoje) {
    var oi = (loja ? '*' + loja + '*\n' : '') + 'Oi, ' + p.cliente_nome + '! ', q = p.entrega_dia ? dataFalada(p.entrega_dia, hoje) + (p.entrega_hora ? ', às ' + p.entrega_hora : '') : '';
    if (tipo === 'marcou') return oi + 'O seu horário está marcado: ' + q + '.\n' + servicos(p) + '.\nSe precisar mudar, me avise por aqui.';
    if (tipo === 'lembra') return oi + 'Passando para lembrar do seu horário ' + q + ' (' + servicos(p) + '). Posso confirmar?';
    if (tipo === 'cancelou') return oi + 'O seu horário de ' + q + ' foi cancelado. Quer marcar outro dia?';
    return oi + 'Faz um tempo que a gente não se vê. Quer marcar um horário nesta semana?';
  }
  function zap(telefone, frase) { var t = String(telefone || ''); return 'https://wa.me/' + (t.length >= 10 ? (t.length <= 11 ? '55' + t : t) : '') + '?text=' + encodeURIComponent(frase); }

  return { min: min, hm: hm, agora: agora, entre: entre, diaDaSemana: diaDaSemana, PASSOS: PASSOS, SEMANA: SEMANA, horario: horario, expediente: expediente, duracao: duracao, comeco: comeco, fim: fim, doDia: doDia, linha: linha,
           livres: livres, opcoes: opcoes, proximo: proximo, choque: choque, linhaDoTempo: linhaDoTempo, resumo: resumo, semBaixa: semBaixa, repetir: repetir, cliente: cliente, sumidos: sumidos,
           servicos: servicos, dataFalada: dataFalada, texto: texto, zap: zap };
})();
if (typeof module !== 'undefined') module.exports = MGAgenda;
