// Assistente: a pessoa escreve o que mudou e a IA só aponta o que mudar, pelo número da lista. Aqui o app confere cada
// ponto, aplica numa CÓPIA e compara as duas versões: o que aparece na tela é o que mudou de verdade, não o que a IA disse.
// Nada é salvo aqui. Quem salva é a tela, depois do toque da pessoa. O preço quem calcula é o motor.js, nunca a IA.
var MGConversa = (function () {
  'use strict';
  var NODE = typeof module !== 'undefined';
  var M = typeof MGMotor !== 'undefined' ? MGMotor : (NODE ? require('./motor.js') : null);
  var P = typeof MGPedidos !== 'undefined' ? MGPedidos : (NODE ? require('./pedidos.js') : null);
  var V = typeof MGValida !== 'undefined' ? MGValida : (NODE ? require('./validar.js') : null);
  var TEXTO = 1000, FALAS = 8, MUDANCAS = 20;
  // Como a IA chama cada campo, onde ele mora nos dados e o nome que a pessoa lê.
  var CAMPOS = {
    rende: ['rende', 'Rende'], vende_de: ['porVenda', 'Vende de quantos em quantos'], tempo: ['minutos', 'Tempo para fazer'], embalagem: ['emb', 'Embalagem de cada venda'],
    paga_nele: ['custoDireto', 'Você paga nele'], cobra_hoje: ['precoHoje', 'Você cobra hoje']
  };
  var DINHEIRO = { emb: 1, custoDireto: 1, precoHoje: 1 };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function n(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function cent(v) { return Math.round((v + 1e-9) * 100) / 100; }
  function fino(v) { return Math.round(v * 10000) / 10000; }
  function reais(v) { return 'R$ ' + cent(n(v)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(v) { return n(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
  function txt(s, max) { return typeof s === 'string' ? s.replace(/\s+/g, ' ').replace(/\s*[\u2013\u2014]\s*/g, ', ').trim().slice(0, max) : ''; }

  // ---------- medidas: o app guarda em g, ml e unidade ----------
  var NOME = { g: ['g', 'g'], kg: ['kg', 'kg'], ml: ['ml', 'ml'], litro: ['litro', 'litros'], unidade: ['unidade', 'unidades'], 'porção': ['porção', 'porções'], receita: ['receita', 'receitas'] };
  function medidaDe(x) { return x.medida || 'uso'; }
  function chama(m, q, o) {
    var varios = Math.abs(q) > 1 || q === 0, u = o && o.uso || 'usos';
    return m === 'uso' ? (varios ? u : u.replace(/ções$/, 'ção').replace(/s$/, '')) : NOME[m][varios ? 1 : 0];
  }
  function base(q, m) { return m === 'kg' ? [fino(q * 1000), 'g'] : (m === 'litro' ? [fino(q * 1000), 'ml'] : [fino(q), m]); }
  function quanto(q, m, o) {
    if ((m === 'g' || m === 'ml') && q >= 1000) { q = q / 1000; m = m === 'g' ? 'kg' : 'litro'; }
    return num(q) + ' ' + chama(m, q, o);
  }

  // ---------- o que vai para a IA: só nomes, quantidades e custos. Nada de cliente nem de pedido salvo ----------
  function lista(o) {
    var s = o.seg, pre = s.preparos || [];
    function pos(l, id) { for (var i = 0; i < l.length; i++) if (l[i].id === id) return i + 1; return 0; }
    function vai(d) {
      return (d.ficha || []).map(function (l) {
        var r = !!l.preparo, i = r ? pos(pre, l.preparo) : pos(s.insumos, l.insumo), x = (r ? pre : s.insumos)[i - 1];
        return x ? (r ? 'receita ' : 'compra ') + i + ' = ' + quanto(l.qtd, medidaDe(x), o) : '';
      }).filter(Boolean);
    }
    function linha(nome, partes) { return (txt(nome, 120) + ': ' + partes.filter(Boolean).join('; ')).slice(0, 2000); }
    function tem(c) { return o.campos.indexOf(c) >= 0; }
    return {
      compras: s.insumos.map(function (x) { return linha(x.nome, ['custa ' + reais(x.preco), 'vem ' + quanto(x.rende, medidaDe(x), o), txt(x.compra, 40)]); }),
      receitas: pre.map(function (p) { return linha(p.nome, vai(p).concat(p.medida === 'receita' ? [] : ['dá ' + quanto(p.rende, p.medida, o)], +p.minutos ? ['leva ' + num(p.minutos) + ' minutos'] : [])); }),
      produtos: s.itens.map(function (it) {
        return linha(it.nome, vai(it).concat([tem('rende') ? 'rende ' + num(it.rende || 0) : '', tem('porVenda') ? 'vende de ' + num(it.porVenda || 1) + ' em ' + num(it.porVenda || 1) : '', tem('minutos') ? 'leva ' + num(it.minutos || 0) + ' minutos' : '',
          tem('emb') && +it.emb ? 'embalagem ' + reais(it.emb) : '', tem('custoDireto') ? 'paga nele ' + reais(it.custoDireto) : '', it.precoHoje ? 'cobra hoje ' + reais(it.precoHoje) : '']));
      })
    };
  }

  // ---------- aplica uma mudança na cópia. Devolve null se deu certo ou a pergunta a fazer ----------
  function pergunta(frase, opcoes) { return { frase: frase, opcoes: opcoes || [] }; }
  function conta(atual, x) { var v = n(x.valor); return x.conta === 'soma' ? n(atual) + v : (x.conta === 'porcento' ? n(atual) * (1 + v / 100) : v); }
  function naLista(s, em, i) { var l = em === 'compra' ? s.insumos : (em === 'receita' ? s.preparos || [] : (em === 'produto' ? s.itens : [])); return l[Math.round(n(i)) - 1] || null; }
  function linhaDe(d, campo, id) { return (d.ficha || []).filter(function (l) { return l[campo] === id; })[0]; }
  function entraEm(s, p) { return s.itens.filter(function (it) { return linhaDe(it, 'preparo', p.id); }); }

  function compra(s, x, o) {
    var c = naLista(s, 'compra', x.numero), v, b;
    if (x.em !== 'compra' || !c) return pergunta('Não achei essa compra na sua lista. Qual é o nome dela?');
    if (n(x.vem) > 0) {
      b = base(n(x.vem), NOME[x.vem_medida] ? x.vem_medida : medidaDe(c));
      if (b[1] !== medidaDe(c)) return pergunta(c.nome + ' está em ' + chama(medidaDe(c), 2, o) + ' na sua lista. Quanto vem, em ' + chama(medidaDe(c), 2, o) + '?');
    }
    if (!n(x.valor) && !b) return pergunta('Quanto você paga agora em ' + c.nome + '?');
    v = n(x.valor) ? cent(conta(c.preco, x)) : c.preco;
    if (n(x.valor) && !(v > 0)) return pergunta('Quanto você paga agora em ' + c.nome + '?');
    if (b && b[0] !== c.rende && b[1] !== 'uso') c.compra = quanto(b[0], b[1], o);
    b = b ? b[0] : c.rende;
    if (v !== c.preco || b !== c.rende) M.mudouPreco(c, v, b, o.hoje || P.dataDe(new Date()), !!(o.exemplo && o.exemplo(c)));
    return null;
  }

  function ficha(s, x, o) {
    var d = naLista(s, x.em, x.numero), r = x.vai === 'receita', q = naLista(s, r ? 'receita' : 'compra', x.vai_numero), campo = r ? 'preparo' : 'insumo', l, dentro, v, b;
    if (x.em === 'compra' || !d) return pergunta('Em qual produto ou receita é essa mudança?');
    if (!q || (r && x.em === 'receita')) return pergunta('O que muda em ' + d.nome + '? Escreva o nome do ingrediente ou do material.');
    l = linhaDe(d, campo, q.id);
    // "No brigadeiro vão 2 latas": a lata costuma estar dentro da massa que o brigadeiro usa.
    if (!l && x.em === 'produto' && !r) {
      dentro = (s.preparos || []).filter(function (p) { return linhaDe(d, 'preparo', p.id) && linhaDe(p, 'insumo', q.id); });
      if (dentro.length > 1) return pergunta(q.nome + ' está em mais de uma receita de ' + d.nome + '. Em qual delas muda?', dentro.map(function (p) { return p.nome; }));
      if (dentro.length) { d = dentro[0]; l = linhaDe(d, campo, q.id); }
    }
    if (x.muda === 'tirar') {
      if (!l) return pergunta(q.nome + ' não está em ' + d.nome + '. De onde é para tirar?');
      if (d.ficha.length === 1) return pergunta('Sem ' + q.nome + ', ' + d.nome + ' fica sem nada dentro. O que entra no lugar?');
      d.ficha.splice(d.ficha.indexOf(l), 1); return null;
    }
    if (x.conta === 'porcento') { if (!l || !n(x.valor)) return pergunta('Quanto vai de ' + q.nome + ' em ' + d.nome + '?'); v = conta(l.qtd, x); }
    else {
      b = base(n(x.valor), NOME[x.medida] ? x.medida : medidaDe(q));
      if (b[1] !== medidaDe(q)) return pergunta(q.nome + ' está em ' + chama(medidaDe(q), 2, o) + ' na sua lista. Quanto vai em ' + d.nome + ', em ' + chama(medidaDe(q), 2, o) + '?');
      v = x.conta === 'soma' ? (l ? l.qtd : 0) + b[0] : b[0];
    }
    v = fino(v);
    if (!(v > 0)) return pergunta('Quanto vai de ' + q.nome + ' em ' + d.nome + '?');
    if (l) l.qtd = v; else { l = { qtd: v }; l[campo] = q.id; d.ficha = (d.ficha || []).concat([l]); }
    return null;
  }

  function campo(s, x, o) {
    var d = naLista(s, x.em, x.numero), c = CAMPOS[x.muda][0], usam, v, b;
    if (x.em === 'compra' || !d) return pergunta('De qual produto você está falando?');
    // "A massa rende 35": a massa é usada inteira, então quem rende é o produto que ela faz.
    if (x.em === 'receita' && (c !== 'minutos' && (c !== 'rende' || d.medida === 'receita'))) {
      usam = entraEm(s, d);
      if (usam.length !== 1) return pergunta(usam.length ? d.nome + ' entra em mais de um produto. De qual você está falando?' : 'De qual produto você está falando?', usam.slice(0, 4).map(function (it) { return it.nome; }));
      d = usam[0];
    } else if (x.em === 'receita' && c === 'rende') {
      b = base(n(x.valor), NOME[x.medida] ? x.medida : d.medida);
      if (b[1] !== d.medida) return pergunta('Quanto ' + d.nome + ' dá no total, em ' + chama(d.medida, 2, o) + '?');
      x = { conta: x.conta, valor: b[0] };
    }
    if (d.porVenda !== undefined && o.campos.indexOf(c) < 0) return pergunta('');
    v = conta(d[c], x); v = DINHEIRO[c] ? cent(v) : fino(v);
    if (v < 0 || (!v && c !== 'minutos' && c !== 'emb')) return pergunta('Qual é o número certo de ' + d.nome + '? ' + CAMPOS[x.muda || 'rende'][1] + '.');
    if (c === 'precoHoje' && d.precoHoje == null) d.canalHoje = o.canal || 0;
    d[c] = v; return null;
  }

  // ---------- compara a cópia com o que está salvo ----------
  function comparar(a, b, o) {
    var l = [];
    function longe(x, y) { return x > 0 && y > 0 && (y / x > 4 || x / y > 4); }
    function diz(onde, oque, x, y, mostra) { if (x === y || (x == null && y == null)) return; l.push({ onde: onde, oque: oque, de: x == null ? '' : mostra(x), para: y == null ? '' : mostra(y), longe: longe(n(x), n(y)) }); }
    function receita(antes, depois) {
      var ks = [], nomes = {};
      function junta(f) { (f || []).forEach(function (x) { var k = x.preparo ? 'p' + x.preparo : 'i' + x.insumo; if (ks.indexOf(k) < 0) ks.push(k); }); }
      function qtd(f, k) { var x = (f || []).filter(function (y) { return (y.preparo ? 'p' + y.preparo : 'i' + y.insumo) === k; })[0]; return x ? x.qtd : null; }
      junta(antes.ficha); junta(depois.ficha);
      b.insumos.forEach(function (x) { nomes['i' + x.id] = x; }); (b.preparos || []).forEach(function (x) { nomes['p' + x.id] = x; });
      ks.forEach(function (k) { var x = nomes[k]; if (x) diz(depois.nome, x.nome, qtd(antes.ficha, k), qtd(depois.ficha, k), function (q) { return quanto(q, medidaDe(x), o); }); });
    }
    b.insumos.forEach(function (x, i) {
      diz(x.nome, 'Você paga', a.insumos[i].preco, x.preco, reais);
      diz(x.nome, 'Vem', a.insumos[i].rende, x.rende, function (q) { return quanto(q, medidaDe(x), o); });
      if ((a.config || {}).custoInsumo !== 'medio' || M.compras(x).length < 2 || JSON.stringify(a.insumos[i]) === JSON.stringify(x)) return;
      if (b.config.custoInsumo !== 'medio') {      // trocou para o último preço: o que entrava na conta era a média
        l.push({ onde: x.nome, oque: 'Entra na conta', nota: 'antes era a média', de: reais(cent(M.medio(a.insumos[i]) * x.rende)), para: reais(cent(x.preco)) }); return;
      }
      var m = M.mediaAndou(a.insumos[i], x), k = l.length; diz(x.nome, 'Preço médio', cent(m.de), cent(m.para), reais); if (l.length > k) l[k].media = m;
    });
    if ((a.config || {}).custoInsumo !== (b.config || {}).custoInsumo) l.push({ onde: 'Todas as compras', oque: 'O app usa', de: 'preço médio', para: 'último preço' });
    (b.preparos || []).forEach(function (p, i) {
      var q = a.preparos[i]; receita(q, p);
      diz(p.nome, 'Dá no total', q.rende, p.rende, function (v) { return quanto(v, p.medida, o); }); diz(p.nome, 'Tempo para fazer', n(q.minutos), n(p.minutos), minutos);
    });
    b.itens.forEach(function (it, i) {
      var q = a.itens[i]; receita(q, it);
      Object.keys(CAMPOS).forEach(function (k) {
        var c = CAMPOS[k][0]; if (o.campos.indexOf(c) < 0) return;
        diz(it.nome, CAMPOS[k][1], q[c] == null && c !== 'precoHoje' ? 0 : q[c], it[c] == null && c !== 'precoHoje' ? 0 : it[c], DINHEIRO[c] ? reais : (c === 'minutos' ? minutos : num));
      });
    });
    return l;
  }
  function minutos(v) { return num(v) + (v === 1 ? ' minuto' : ' minutos'); }

  // Quando o preço não vale, a frase que entra no lugar dele. Os mesmos três casos da tela Preços.
  function semPreco(s, it, cn) {
    var r = M.preco(s, it, cn);
    if (!M.custos(s, it).base && !+it.emb && !+it.embEntrega && !+it.outros) return { vazio: true, frase: 'Falta dizer o que vai em ' + it.nome + '. Complete na tela Preços.' };
    if (!r.viavel) return { naoFecha: true, frase: 'As taxas e a margem deste canal passam de 100%.' };
    return r.foraDaFaixa ? { frase: 'Este canal não serve para o preço deste produto. Escolha outro na tela Preços.' } : null;
  }

  // Os produtos em que o custo, o preço ou o que a pessoa cobra mudou, no canal que ela está vendo.
  function precos(a, b, o) {
    var cn = a.canais[o.canal || 0], l = [];
    b.itens.forEach(function (it, i) {
      var q = a.itens[i], x = M.preco(a, q, cn), y = M.preco(b, it, cn);
      if (Math.abs(x.custoVenda - y.custoVenda) < 0.005 && Math.abs(n(x.preco) - n(y.preco)) < 0.005 && q.precoHoje === it.precoHoje) return;
      l.push({ i: i, nome: it.nome, vendas: it.porVenda || 1, custoDe: x.custoVenda, custoPara: y.custoVenda, de: semPreco(a, q, cn) ? null : x.preco, para: semPreco(b, it, cn) ? null : y.preco, trava: semPreco(b, it, cn) });
    });
    return l;
  }

  function errado(a, b) {
    var f = '';
    function ve(lista, antes, regra) { (lista || []).forEach(function (x, i) { if (!f && JSON.stringify(x) !== JSON.stringify(antes[i])) f = regra(x); }); }
    ve(b.insumos, a.insumos, V.insumo); ve(b.preparos, a.preparos, V.preparo); ve(b.itens, a.itens, V.item);
    return f;
  }

  // mudancas = a lista da IA. o = { seg, campos (os do ramo), canal (o que está na tela), uso (como o ramo chama a porção) }.
  // Uma mudança que não dá para entender vira pergunta; as outras seguem. o.usaUltimo = a pessoa preferiu o último preço ao médio, neste cartão.
  function propor(mudancas, o) {
    var novo = clone(o.seg), perguntas = [], fora = false;
    (Array.isArray(mudancas) ? mudancas : []).slice(0, MUDANCAS).forEach(function (x) {
      var antes = clone(novo), p, f; x = x || {};
      p = x.muda === 'preco_de_compra' ? compra(novo, x, o) : (x.muda === 'quantidade' || x.muda === 'tirar' ? ficha(novo, x, o) : (Object.prototype.hasOwnProperty.call(CAMPOS, x.muda) ? campo(novo, x, o) : pergunta('')));
      if (!p && (f = errado(antes, novo))) p = pergunta(f);
      if (!p) return;
      novo = antes; if (!p.frase) fora = true; else if (!perguntas.some(function (y) { return y.frase === p.frase; })) perguntas.push(p);
    });
    if (o.usaUltimo && (novo.config || {}).custoInsumo === 'medio') novo.config.custoInsumo = 'ultimo';
    return { novo: novo, linhas: comparar(o.seg, novo, o), produtos: precos(o.seg, novo, o), perguntas: perguntas, fora: fora };
  }

  // A resposta inteira da IA, já limpa. Texto dela só aparece em pergunta e em nome do que falta.
  function entender(r, o) {
    r = r && typeof r === 'object' ? r : {};
    var tem = Array.isArray(r.mudancas) && r.mudancas.length > 0, p = propor(r.mudancas, o), f = txt(r.pergunta, 240), vistos = {};
    if (f) p.perguntas.push(pergunta(f, (Array.isArray(r.opcoes) ? r.opcoes : []).map(function (x) { return txt(x, 60); }).filter(Boolean).slice(0, 4)));
    p.mudancas = tem ? r.mudancas : [];
    p.jaEra = tem && !p.linhas.length && !p.perguntas.length && !p.fora;
    p.faltam = (Array.isArray(r.faltam) ? r.faltam : []).map(function (x) { x = txt(x, 60); return x.charAt(0).toUpperCase() + x.slice(1); }).filter(function (x) { if (!x || vistos[x]) return false; vistos[x] = 1; return true; }).slice(0, 5);
    p.ver = (Array.isArray(r.ver) ? r.ver : []).map(function (i) { return Math.round(n(i)) - 1; }).filter(function (i, k, l) { return o.seg.itens[i] && l.indexOf(i) === k; }).slice(0, 5);
    p.pedido = r.pedido && typeof r.pedido === 'object' && r.pedido.eh_pedido === true ? r.pedido : null;
    return p;
  }

  // Para a IA saber, na mensagem seguinte, o que o app mostrou ("não, é 7,49").
  function resumo(p) {
    return p.linhas.map(function (l) { return l.onde + ', ' + l.oque + ': ' + (l.de ? 'de ' + l.de + ' ' : '') + (l.para ? 'para ' + l.para : 'tirar'); }).concat(p.perguntas.map(function (q) { return q.frase; })).join('. ').slice(0, TEXTO);
  }

  // Exemplos com os nomes da própria pessoa: tocou, o texto vai para a caixa e ela troca o número.
  function exemplos(o) {
    var s = o.seg, l = [], it = s.itens[0], c, d, x;
    if (s.insumos.length) { c = s.insumos[0]; l.push(c.nome + ' agora custa ' + reais(cent(Math.ceil(c.preco * 10.8) / 10))); }
    if (it && s.insumos.length) {
      d = (it.ficha || []).filter(function (y) { return y.insumo; })[0]; x = (it.ficha || []).filter(function (y) { return y.preparo; })[0];
      if (x) { x = (s.preparos || []).filter(function (p) { return p.id === x.preparo; })[0]; d = x && x.ficha[0] || d; }
      c = d && s.insumos.filter(function (y) { return y.id === d.insumo; })[0];
      if (c) l.push(medidaDe(c) === 'uso' && o.campos.indexOf('minutos') >= 0 ? it.nome + ' agora leva ' + num(n(it.minutos) + 10) + ' minutos' : it.nome + ' agora leva ' + quanto(d.qtd * 2, medidaDe(c), o) + ' de ' + c.nome);
    } else if (it) l.push('Agora eu pago ' + reais(cent(n(it.custoDireto) * 1.1) || 10) + ' em ' + it.nome);
    if (it && o.pedidos) l.push('Pedido para Ana, sábado às 15h: ' + num(it.porVenda || 1) + ' ' + it.nome);
    else if (it) l.push('Quanto eu devo cobrar em ' + it.nome + '?');
    return l;
  }

  function frase(motivo) {
    return { limite: 'Você já usou as mensagens de hoje. Amanhã tem mais. Dá para mudar tudo pelas telas.', cheio: 'Hoje muita gente já usou o assistente. Amanhã ele volta. Dá para mudar tudo pelas telas.', acesso: 'O seu acesso terminou.',
      ocupado: 'O assistente está ocupado agora. Espere um minuto e tente de novo.', grande: 'A sua lista ficou grande demais para o assistente. Mude pelas telas.' }[motivo] || 'Não deu para ler agora. Tente de novo ou mude pelas telas.';
  }
  return { lista: lista, propor: propor, entender: entender, resumo: resumo, exemplos: exemplos, frase: frase, semPreco: semPreco, reais: reais, num: num, TEXTO: TEXTO, FALAS: FALAS };
})();
if (typeof module !== 'undefined') module.exports = MGConversa;
