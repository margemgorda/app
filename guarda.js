// Clientes e pedidos: primeiro neste aparelho, depois na nuvem, uma linha por vez.
// base = versão da nuvem que este aparelho conhece; sujo = mudou aqui e ainda não subiu; apagar = saiu daqui e falta sair de lá.
var MGGuarda = function (o) {
  'use strict';
  var N = MGNuvem;
  var CAMPOS = {
    clientes: ['id', 'segmento', 'nome', 'telefone', 'obs'],
    pedidos: ['id', 'segmento', 'cliente_id', 'cliente_nome', 'situacao', 'entrega_dia', 'entrega_hora', 'modo', 'canal', 'itens', 'pagamentos', 'desconto', 'frete', 'obs']
  };
  var conta = null, g = novo(), relogio = null, enviando = false, deNovo = false, querBaixar = false, espera = 0, envios = 0, parados = {}, conflito = null, rede = true;
  function novo() { return { clientes: {}, pedidos: {}, base: {}, sujo: {}, apagar: {}, enviando: {}, pronto: false }; }
  function chave() { return 'mg_pedidos_v1_' + conta; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function so(t, l) { var r = {}; CAMPOS[t].forEach(function (c) { r[c] = l[c] === undefined ? null : l[c]; }); return r; }
  function guardar() { try { localStorage.setItem(chave(), JSON.stringify(g)); } catch (e) { o.avisar('Este aparelho está sem espaço. Os pedidos sobem para a nuvem quando tiver internet.'); } }
  function lerLocal() { try { return JSON.parse(localStorage.getItem(chave())); } catch (e) { return null; } }
  function agendar(ms) { clearTimeout(relogio); relogio = setTimeout(enviar, ms); o.sinal(); }

  function por(t, linha) { g[t][linha.id] = so(t, clone(linha)); g.sujo[linha.id] = t; delete parados[linha.id]; guardar(); agendar(400); }
  function tirar(t, id) {
    delete g[t][id]; delete parados[id];
    if (g.base[id] || g.enviando[id]) g.apagar[id] = t;
    delete g.sujo[id];
    if (t === 'clientes') Object.keys(g.pedidos).forEach(function (k) { if (g.pedidos[k].cliente_id === id) g.pedidos[k].cliente_id = null; });
    guardar(); agendar(400);
  }

  function enviar() {
    if (!conta || o.travado()) return;
    if (enviando) { deNovo = true; return; }
    var eu = g, fila = [];
    ['clientes', 'pedidos'].forEach(function (t) {                 // cliente primeiro: o pedido aponta para ele
      Object.keys(g.sujo).forEach(function (id) { if (g.sujo[id] === t && !parados[id] && !(conflito && conflito.id === id)) fila.push(function () { return enviarUm(t, id); }); });
    });
    Object.keys(g.apagar).forEach(function (id) { fila.push(function () { return apagarUm(g.apagar[id], id); }); });
    if (!fila.length) { o.sinal(); return; }
    enviando = true; o.sinal();
    fila.reduce(function (p, f) { return p.then(function () { if (g === eu) return f(); }); }, Promise.resolve()).then(function () { espera = 0; rede = true; }, function (e) {
      if (g !== eu || (e && e.caiu)) return;
      rede = false; espera = Math.min(60000, (espera || 5000) * 2); clearTimeout(relogio); relogio = setTimeout(enviar, espera);
    }).then(function () {
      enviando = false; envios++;
      if (g !== eu) return;
      if (deNovo) { deNovo = false; agendar(200); }
      if (querBaixar && rede) { querBaixar = false; baixar().catch(function () {}); }
      o.sinal();
    });
  }
  function subiu(t, id, versao, foto) {
    g.base[id] = versao; delete g.enviando[id];
    if (g[t][id] && JSON.stringify(so(t, g[t][id])) === foto) delete g.sujo[id]; else deNovo = true;
    guardar();
  }
  function enviarUm(t, id) {
    var linha = g[t][id], eu = g;
    if (!linha) { delete g.sujo[id]; return; }
    // O que foi mandado fica anotado: se a resposta se perder, dá para saber que aquela versão na nuvem é nossa.
    var foto = JSON.stringify(so(t, linha)), antes = g.enviando[id]; g.enviando[id] = foto; guardar();
    return N.porLinha(t, JSON.parse(foto), g.base[id]).then(function (r) {
      if (g !== eu) return;
      if (r.ok && r.dados && r.dados.length === 1) return subiu(t, id, r.dados[0].atualizado_em, foto);
      var cod = (r.dados && r.dados.code) || '';
      if (r.status === 429 || r.status >= 500) throw { rede: true };
      if (cod === '23503' && linha.cliente_id) {                   // o cliente foi apagado em outro aparelho: o pedido fica com o nome
        if (g[t][id]) g[t][id].cliente_id = null; delete g.enviando[id]; deNovo = true; guardar(); return;
      }
      if (!r.ok && cod !== '23505' && cod !== '42501') {
        parados[id] = true; delete g.enviando[id]; guardar();
        o.avisar(cod === '54000' ? 'Chegou ao limite de ' + t + ' desta conta. O último não subiu.' : 'Um número não foi aceito em ' + (linha.cliente_nome || linha.nome) + '. Abra, confira e salve de novo.'); return;
      }
      return entender(t, id, antes, foto, eu);
    });
  }
  // Voltou 0 linha ou recusa: ou o acesso acabou, ou outro aparelho gravou antes.
  function entender(t, id, antes, foto, eu) {
    return Promise.all([o.situacao(), ler(t, '&id=eq.' + id)]).then(function (v) {
      if (g !== eu) return;
      if (o.travado()) { o.mudou(); return; }
      var l = v[1][0];
      if (!l) {
        delete g.enviando[id];
        if (g.base[id]) { g.base[id] = null; deNovo = true; } else parados[id] = true;
        guardar(); return;
      }
      if (o.igual(so(t, l), JSON.parse(foto))) return subiu(t, id, l.atualizado_em, foto);
      if (l.atualizado_em === g.base[id] || (antes && o.igual(so(t, l), JSON.parse(antes)))) { g.base[id] = l.atualizado_em; deNovo = true; guardar(); return; }
      conflito = { t: t, id: id, linha: l }; o.conflito();
    });
  }
  function resolver(ficaNuvem) {
    var c = conflito; if (!c) return;
    conflito = null; g.base[c.id] = c.linha.atualizado_em; delete g.enviando[c.id];
    if (ficaNuvem) { g[c.t][c.id] = so(c.t, c.linha); delete g.sujo[c.id]; }
    guardar(); agendar(100);
  }
  function apagarUm(t, id) {
    var eu = g;
    return N.tirarLinha(t, id).then(function (r) {
      if (g !== eu) return;
      if (r.status === 429 || r.status >= 500) throw { rede: true };
      delete g.apagar[id]; delete g.base[id]; delete g.enviando[id]; guardar();
      if (t === 'clientes') querBaixar = true;                     // o banco soltou o cliente dos pedidos: as versões mudaram
    });
  }

  function ler(t, filtro) { return N.lerLinhas(t, 'select=' + CAMPOS[t].join(',') + ',atualizado_em&order=id' + filtro); }
  // Traz os clientes e os pedidos em aberto, com algo a receber ou dos últimos 12 meses. O que mudou aqui e não subiu fica.
  function baixar() {
    if (!conta) return Promise.resolve();
    var eu = g, marca = envios, desde = MGPedidos.somaDias(MGPedidos.dataDe(new Date()), -365);
    return Promise.all([ler('clientes', ''), ler('pedidos', '&or=(situacao.in.(orcamento,confirmado,pronto),falta.gt.0,entrega_dia.gte.' + desde + ')')]).then(function (v) {
      if (g !== eu) return;
      if (enviando || envios !== marca) { querBaixar = true; if (!enviando) agendar(0); return; }
      if (o.mexendo()) return;
      ['clientes', 'pedidos'].forEach(function (t, i) {
        var la = {};
        v[i].forEach(function (l) { la[l.id] = true; if (!g.apagar[l.id] && !g.sujo[l.id]) { g[t][l.id] = so(t, l); g.base[l.id] = l.atualizado_em; } });
        Object.keys(g[t]).forEach(function (id) { if (!la[id] && !g.sujo[id]) { delete g[t][id]; delete g.base[id]; } });
      });
      g.pronto = true; rede = true; guardar(); o.mudou();
      if (temSujo()) agendar(50);
    });
  }
  function temSujo() { return Object.keys(g.sujo).length + Object.keys(g.apagar).length > 0; }

  window.addEventListener('storage', function (e) {
    if (conta && e.key === chave() && e.newValue && !temSujo() && !o.mexendo()) { g = lerLocal() || g; o.mudou(); }
  });

  return {
    abrir: function (id) { conta = id; g = lerLocal() || novo(); parados = {}; conflito = null; espera = 0; rede = true; },
    fechar: function () { clearTimeout(relogio); conta = null; g = novo(); conflito = null; deNovo = querBaixar = false; },
    esquecer: function () { if (conta) localStorage.removeItem(chave()); },
    lista: function (t, segmento) { return Object.keys(g[t]).map(function (k) { return g[t][k]; }).filter(function (l) { return l.segmento === segmento; }); },
    um: function (t, id) { return g[t][id] ? clone(g[t][id]) : null; },
    por: por, tirar: tirar, enviar: function () { espera = 0; agendar(0); }, baixar: baixar, temSujo: temSujo,
    conflito: function () { return conflito; }, resolver: resolver,
    // '' = tudo salvo; 'indo', 'fora' (sem internet) ou 'parado' (algo não foi aceito)
    andamento: function () { return !temSujo() ? '' : (!rede ? 'fora' : (Object.keys(g.sujo).some(function (id) { return parados[id]; }) && !enviando ? 'parado' : 'indo')); },
    novoId: function () {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
      var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    }
  };
};
