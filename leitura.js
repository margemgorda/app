// Pedido por foto: prepara a imagem para enviar e transforma a leitura em pedido. Quem lê é o servidor (supabase/functions/ler-pedido).
// A leitura é só rascunho: aqui tudo é conferido de novo, e o que não fecha vira dúvida para a pessoa olhar. Testes: bun testes/leitura.js
var MGLeitura = (function () {
  'use strict';
  var P = typeof module !== 'undefined' ? require('./pedidos.js') : MGPedidos;
  var LADO = 1800, MAXIMO = 4, TEXTO = 6000;

  // ---------- a imagem ----------
  function abrir(arquivo) {
    return new Promise(function (ok, erro) {
      function ruim() { erro({ frase: 'Não deu para abrir essa imagem. Tire um print ou uma foto e tente de novo.' }); }
      if (!/^image\//.test(arquivo.type || 'image/') || arquivo.size > 40e6) return ruim();
      var r = new FileReader();
      r.onerror = ruim;
      r.onload = function () { var i = new Image(); i.onerror = ruim; i.onload = function () { ok(i); }; i.src = r.result; };
      r.readAsDataURL(arquivo);
    });
  }
  // Print muito comprido vira pedaços, com uma sobra entre eles: encolhido inteiro, a letra some.
  function cortes(l, a) {
    var t = l * 2.3, n, i, c = [];
    if (a <= t * 1.1) return [[0, a]];
    n = Math.ceil((a - l * 0.15) / (t - l * 0.15));
    for (i = 0; i < n; i++) c.push([Math.round(i * (a - t) / (n - 1)), Math.round(t)]);
    return c;
  }
  // Diminui no aparelho: vai rápido no 4G e a letra continua legível. Devolve JPEG em base64.
  function preparar(arquivos) {
    return Promise.all([].slice.call(arquivos, 0, MAXIMO + 1).map(abrir)).then(function (l) {
      var p = [];
      l.forEach(function (i) {
        cortes(i.naturalWidth, i.naturalHeight).forEach(function (c) {
          var f = Math.min(1, LADO / Math.max(i.naturalWidth, c[1])), t = document.createElement('canvas'), x;
          t.width = Math.max(1, Math.round(i.naturalWidth * f)); t.height = Math.max(1, Math.round(c[1] * f));
          x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height);
          x.drawImage(i, 0, c[0], i.naturalWidth, c[1], 0, 0, t.width, t.height);
          p.push(t.toDataURL('image/jpeg', 0.85));
        });
      });
      if (p.length > MAXIMO) throw { frase: 'É muita imagem de uma vez. Mande só a parte da conversa que tem o pedido.' };
      return p;
    });
  }

  // ---------- da leitura para o pedido ----------
  function n(v) { v = Number(v); return isFinite(v) && v > 0 && v <= 1000000 ? v : 0; }
  function txt(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function reais(v) { return 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function dataBoa(d) { var p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); return !!p && P.dataDe(new Date(+p[1], +p[2] - 1, +p[3])) === d; }

  // Um produto do cardápio com a quantidade em unidades. O preço escrito vale; sem ele, entra o preço certo.
  function linha(seg, it, canal, un, preco, de) {
    var porV = n(it.porVenda) || 1, v = Math.round(un / porV * 10000) / 10000, l = v > 0 && P.linha(seg, it, canal, v);
    if (!l) return null;
    if (preco && de) l.preco = P.cent(de === 'cada' ? preco * porV : (de === 'cento' ? preco / 100 * porV : preco / v));
    return l;
  }

  // r = a resposta da IA; itens = os produtos na mesma ordem em que foram enviados.
  function traduzir(r, o) {
    var p = { cliente_nome: '', cliente_id: null, itens: [], entrega_dia: '', entrega_hora: '', modo: 'retirada', frete: 0, obs: '' };
    var s = { p: p, tel: '', recebido: 0, soltos: [], duvidas: [], achou: false };
    function duvida(campo, frase) { if (s.duvidas.length < 12 && !s.duvidas.some(function (d) { return d.frase === frase; })) s.duvidas.push({ campo: campo, frase: frase }); }
    if (!r || typeof r !== 'object' || r.eh_pedido !== true) return s;
    (Array.isArray(r.duvidas) ? r.duvidas : []).slice(0, 8).forEach(function (d) {
      var f = txt(d && d.frase, 200); if (f) duvida(['cliente', 'produto', 'quando', 'dinheiro'].indexOf(d.campo) >= 0 ? d.campo : 'outro', f);
    });
    if (r.mais_de_um === true) duvida('outro', 'Tem mais de um pedido aí. Preenchi só o primeiro.');

    // quem: cliente que já existe, pelo telefone ou pelo nome igual
    p.cliente_nome = txt(r.cliente, 80); p.cliente_nome = p.cliente_nome.charAt(0).toUpperCase() + p.cliente_nome.slice(1);
    s.tel = String(r.telefone || '').replace(/\D/g, ''); if (s.tel.length > 11 && s.tel.slice(0, 2) === '55') s.tel = s.tel.slice(2);
    if (s.tel.length < 10 || s.tel.length > 11) s.tel = '';
    var cl = (o.clientes || []).filter(function (c) { return s.tel && c.telefone === s.tel; })[0] || (o.clientes || []).filter(function (c) { return p.cliente_nome && semAcento(c.nome) === semAcento(p.cliente_nome); })[0];
    if (cl) {
      if (p.cliente_nome && semAcento(cl.nome) !== semAcento(p.cliente_nome)) duvida('cliente', 'Esse telefone é de ' + cl.nome + ', mas aí está escrito ' + p.cliente_nome + '.');
      p.cliente_id = cl.id; p.cliente_nome = cl.nome; s.tel = s.tel || cl.telefone;
    }

    // o quê: produto fora do cardápio fica solto, esperando a pessoa decidir. Nada some calado.
    (Array.isArray(r.itens) ? r.itens : []).slice(0, 60).forEach(function (x) {
      x = x || {};
      var it = o.itens[Math.round(Number(x.produto)) - 1], nome = txt(x.escrito, 80), un = n(x.quantidade), preco = n(x.preco), de = ['cada', 'cento', 'tudo'].indexOf(x.preco_de) >= 0 ? x.preco_de : '';
      if (!un) { un = 1; duvida('produto', 'Não achei a quantidade de ' + (it ? it.nome : nome) + '. Pus 1.'); }
      if (preco && !de) duvida('dinheiro', 'Vi o valor ' + reais(preco) + ' perto de ' + (nome || 'um produto') + ', mas não sei do que é.');
      var l = it && linha(o.seg, it, o.canal, un, preco, de), ja = l && p.itens.filter(function (y) { return y.nome === l.nome; })[0];
      if (!l) { if (nome || it) s.soltos.push({ nome: nome || it.nome, un: un, preco: preco, de: de }); return; }
      if (ja) { ja.vendas = Math.round((ja.vendas + l.vendas) * 10000) / 10000; ja.un = Math.round((ja.un + l.un) * 10000) / 10000; duvida('produto', l.nome + ' aparece mais de uma vez. Somei.'); } else p.itens.push(l);
    });

    // O produto fora do cardápio já aparece com os botões para resolver: a frase da IA sobre ele seria a mesma coisa duas vezes.
    s.duvidas = s.duvidas.filter(function (d) { return d.campo !== 'produto' || !s.soltos.some(function (x) { return /card[aá]pio/i.test(d.frase) || semAcento(d.frase).indexOf(semAcento(x.nome)) >= 0; }); });

    // quando
    if (dataBoa(r.dia)) { if (r.dia >= o.hoje && r.dia <= P.somaDias(o.hoje, 400)) p.entrega_dia = r.dia; else duvida('quando', 'O dia que eu li já passou ou está longe demais.'); }
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(r.hora)) p.entrega_hora = r.hora;
    p.frete = P.cent(n(r.frete)); p.modo = r.modo === 'entrega' || p.frete ? 'entrega' : 'retirada';
    if (!r.modo && !p.frete) duvida('quando', 'Não diz se é retirada ou entrega. Deixei retirada.');
    p.obs = txt(r.obs, 1000);

    // dinheiro: um produto só e um total escrito, sem preço, é o preço combinado
    var total = P.cent(n(r.total)), so = p.itens.length === 1 && !s.soltos.length && p.itens[0];
    if (so && total > p.frete && so.preco === so.certo) so.preco = P.cent((total - p.frete) / so.vendas);
    p.itens.forEach(function (l) { if (l.preco < l.certo * 0.4 || l.preco > l.certo * 3) duvida('dinheiro', 'O preço de ' + l.nome + ' ficou muito longe do seu: ' + reais(l.preco) + '. O certo é ' + reais(l.certo) + '.'); });
    s.recebido = P.cent(n(r.recebido)); s.total = total; s.achou = !!(p.itens.length || s.soltos.length);
    return s;
  }
  // Conta de novo a cada mudança: o total escrito tem que bater com o do app.
  function dinheiro(p, total, recebido) {
    var c = P.conta(p).total;
    if (total && p.itens.length && Math.abs(total - c) > 0.009) return 'Aí está escrito total de ' + reais(total) + '. Aqui deu ' + reais(c) + '.';
    return recebido > c + 0.009 ? 'O que foi pago (' + reais(recebido) + ') é mais que o total.' : '';
  }

  // O que o servidor respondeu quando não deu, em palavras da pessoa.
  function frase(motivo) {
    return { limite: 'Você já usou as leituras de hoje. Amanhã tem mais. Dá para preencher à mão.', cheio: 'Hoje muita gente já usou a leitura. Amanhã ela volta. Dá para preencher à mão.', acesso: 'O seu acesso terminou.',
      ocupado: 'A leitura está ocupada agora. Espere um minuto e tente de novo.', grande: 'A imagem ficou grande demais. Mande só a parte que tem o pedido.' }[motivo] || 'Não deu para ler agora. Tente de novo ou preencha à mão.';
  }
  return { preparar: preparar, cortes: cortes, linha: linha, traduzir: traduzir, dinheiro: dinheiro, frase: frase, TEXTO: TEXTO, MAXIMO: MAXIMO };
})();
if (typeof module !== 'undefined') module.exports = MGLeitura;
