// Motor de preço da Margem Gorda: a mesma conta das planilhas 2027, para qualquer segmento.
// preço = custo da venda / (1 - comissão - pagamento - imposto - comissão do profissional - margem), arredondado para ,90.
var MGMotor = (function () {
  function n(x) { var v = Number(x); return isFinite(v) ? v : 0; }

  // Compras anotadas de um insumo: { dia, preco (de cada), rende (quanto vem em cada), n (quantos) }, da mais antiga para a mais nova.
  // O preço e o "quanto vem" do cadastro são sempre os da última. O médio pesa pela quantidade: 10 latas a R$ 6 contam mais que 1 a R$ 8.
  var COMPRAS = 10;
  function compras(x) { return Array.isArray(x.compras) ? x.compras : []; }
  function ultimo(x) { var r = n(x.rende); return r > 0 ? n(x.preco) / r : 0; }
  function medio(x) {
    var pago = 0, veio = 0;
    compras(x).forEach(function (c) { var q = n(c.n) > 0 ? n(c.n) : 1; pago += q * n(c.preco); veio += q * n(c.rende); });
    return veio > 0 ? pago / veio : ultimo(x);
  }
  // Comprou de novo. semAntes = o preço que estava lá era só o exemplo do app. Se era um preço da pessoa, de antes de o app
  // guardar as compras, ele entra como a primeira, sem dia, para o médio não esquecer dele.
  function comprou(x, c, semAntes) {
    var l = compras(x);
    if (!l.length && !semAntes && n(x.preco) > 0) l = [{ dia: '', preco: n(x.preco), rende: n(x.rende), n: 1 }];
    x.compras = l.concat([c]).sort(function (a, b) { return a.dia < b.dia ? -1 : (a.dia > b.dia ? 1 : 0); }).slice(-COMPRAS);
    return acerta(x);
  }
  function acerta(x) { var l = compras(x), u = l[l.length - 1]; if (u) { x.preco = u.preco; x.rende = u.rende; } return x; }
  // Preço novo sem dizer que comprou: no mesmo dia é correção da compra de hoje; em outro dia é compra nova.
  function mudouPreco(x, preco, rende, hoje, semAntes) {
    var l = compras(x), u = l[l.length - 1];
    if (!u || u.dia !== hoje) return comprou(x, { dia: hoje, preco: preco, rende: rende, n: 1 }, semAntes);
    u.preco = preco; u.rende = rende; return acerta(x);
  }

  // O médio antes e depois de mexer na compra, no tamanho da embalagem de agora. Ele pode andar para o lado contrário do último preço:
  // pagou 12, depois 7,50 e agora 8,10, e a média cai. "puxa" = a compra antiga que explica isso.
  function mediaAndou(a, b) {
    var r = n(b.rende) > 0 ? n(b.rende) : 1, de = medio(a), para = medio(b), u = ultimo(b), sobe = u - ultimo(a), contra = sobe * (para - de) < 0 && Math.abs(para - de) * r >= 0.005, puxa = null;
    if (contra && (de - u) * sobe > 0) puxa = compras(b).slice(0, -1).reduce(function (m, c) { return !m || (ultimo(c) - ultimo(m)) * sobe > 0 ? c : m; }, null);
    return { de: de * r, para: para * r, sobe: sobe > 0, contra: contra, puxa: puxa ? { dia: puxa.dia, preco: ultimo(puxa) * r } : null };
  }

  // Custo de cada uso do insumo: preço pago / quanto rende, pelo último preço ou pelo médio, como a pessoa escolheu.
  function custoUso(insumo, seg) { return seg && (seg.config || {}).custoInsumo === 'medio' ? medio(insumo) : ultimo(insumo); }

  // Desgaste mensal dos equipamentos: valor pago / vida útil em meses.
  function desgaste(seg) {
    return (seg.equipamentos || []).reduce(function (s, e) {
      return s + (n(e.meses) > 0 ? n(e.valor) / n(e.meses) : 0);
    }, 0);
  }

  function totalFixos(seg) {
    return (seg.custosFixos || []).reduce(function (s, c) { return s + n(c.valor); }, 0) + desgaste(seg);
  }

  // Horas que dá para vender no mês: horas por semana x semanas x profissionais x ocupação.
  function horasVendaveis(cfg) {
    return n(cfg.horasSemana) * n(cfg.semanas || 4.33) * n(cfg.profissionais || 1) * n(cfg.ocupacao);
  }

  // Valor da hora: digitado (confeitaria) ou tirado dos custos do mês (barbearia, beleza).
  function valorHora(seg) {
    var cfg = seg.config || {};
    if (cfg.horaModo === 'manual') return n(cfg.valorHora);
    if (cfg.horaModo === 'custos') {
      var h = horasVendaveis(cfg);
      return h > 0 ? totalFixos(seg) / h : 0;
    }
    return 0;
  }

  function achar(lista, id) { return (lista || []).filter(function (x) { return x.id === id; })[0]; }

  // Preparo (massa, recheio, molho): o que leva + o tempo dele, dividido pelo que rende. Preparo só leva insumo.
  function custoPreparo(seg, p) {
    var total = (p.ficha || []).reduce(function (s, l) {
      var ins = achar(seg.insumos, l.insumo);
      return s + (ins ? n(l.qtd) * custoUso(ins, seg) : 0);
    }, 0) + n(p.minutos) / 60 * valorHora(seg);
    return total / (n(p.rende) > 0 ? n(p.rende) : 1);
  }

  // Custo de 1 unidade do que está na linha da ficha: um preparo ou um insumo.
  function custoLinha(seg, l) {
    if (l.preparo) { var p = achar(seg.preparos, l.preparo); return p ? custoPreparo(seg, p) : 0; }
    var ins = achar(seg.insumos, l.insumo);
    return ins ? custoUso(ins, seg) : 0;
  }

  function custoFicha(seg, item) {
    return (item.ficha || []).reduce(function (s, l) { return s + n(l.qtd) * custoLinha(seg, l); }, 0);
  }

  // Regra do ,90 das planilhas: parte decimal acima de 0,90 sobe para o próximo ,90.
  function noventa(p) {
    var f = Math.floor(p + 1e-9);
    return (p - f > 0.9 + 1e-9) ? f + 1.9 : f + 0.9;
  }

  function custos(seg, item) {
    var ficha = custoFicha(seg, item);
    var mao = n(item.minutos) / 60 * valorHora(seg);
    var rende = n(item.rende) > 0 ? n(item.rende) : 1;
    var porVenda = n(item.porVenda) > 0 ? n(item.porVenda) : 1;
    var unidade = (ficha + n(item.custoDireto) + mao) / rende;
    return { ficha: ficha, maoDeObra: mao, unidade: unidade, base: unidade * porVenda };
  }

  // Preço de um item num canal.
  function preco(seg, item, canal) {
    var c = custos(seg, item);
    var emb = canal.entrega ? n(item.embEntrega) : n(item.emb);
    var custoVenda = c.base + emb + n(item.outros) + n(canal.taxaFixa);
    var margem = (item.margem === null || item.margem === undefined || item.margem === '') ? n(canal.margem) : n(item.margem);
    var taxas = n(canal.comissao) + n(canal.pagamento) + n((seg.config || {}).imposto) + n(item.comissaoProf);
    var den = 1 - taxas - margem;
    var r = { custoVenda: custoVenda, margem: margem, taxas: taxas, viavel: den > 0,
              partes: { ficha: c.ficha, custoDireto: n(item.custoDireto), maoDeObra: c.maoDeObra, base: c.base,
                        emb: emb, outros: n(item.outros), taxaFixa: n(canal.taxaFixa) } };
    if (!r.viavel) return r;
    r.bruto = custoVenda / den;
    r.preco = noventa(r.bruto);
    r.minimo = (1 - taxas) > 0 ? custoVenda / (1 - taxas) : null;   // sem lucro nenhum
    r.lucro = r.preco - r.preco * taxas - custoVenda;
    // Serviço por atendimento (tempo de 1 unidade vendida): quanto cada hora de agenda rende.
    if (n(item.minutos) > 0 && (n(item.rende) || 1) === 1 && (n(item.porVenda) || 1) === 1) {
      var h = n(item.minutos) / 60;
      r.precoHora = r.preco / h;
      r.sobraHora = r.lucro / h;
    }
    r.foraDaFaixa = (canal.faixaMin != null && r.preco < canal.faixaMin) || (canal.faixaMax != null && r.preco > canal.faixaMax);
    if (item.precoHoje != null && item.precoHoje !== '') {
      r.sobraHoje = n(item.precoHoje) - n(item.precoHoje) * taxas - custoVenda;
      r.alertaHoje = (r.minimo != null && n(item.precoHoje) < r.minimo) ? 'abaixo do custo'
        : (n(item.precoHoje) < r.preco ? 'abaixo do sugerido' : 'ok');
    }
    return r;
  }

  return { compras: compras, ultimo: ultimo, medio: medio, comprou: comprou, mudouPreco: mudouPreco, mediaAndou: mediaAndou, acerta: acerta, COMPRAS: COMPRAS, custoUso: custoUso, desgaste: desgaste, totalFixos: totalFixos, horasVendaveis: horasVendaveis,
           valorHora: valorHora, custoFicha: custoFicha, custoPreparo: custoPreparo, custoLinha: custoLinha, custos: custos, preco: preco, noventa: noventa };
})();
if (typeof module !== 'undefined') module.exports = MGMotor;
