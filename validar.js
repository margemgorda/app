// As mesmas regras de número do banco (public.mg_dados_validos), com a mensagem que a pessoa entende.
// Cada função devolve '' quando está tudo certo, ou a frase que aparece na tela.
var MGValida = (function () {
  var MIL = 10000000;
  function vazio(v) { return v === null || v === undefined || v === ''; }
  function ok(v, min, max, exclusivo) {
    if (vazio(v)) return true;
    return typeof v === 'number' && isFinite(v) && (exclusivo ? v > min : v >= min) && v <= max;
  }
  function positivo(v, nome) { return ok(v, 0, MIL, true) ? '' : nome + ' precisa ser maior que zero.'; }
  function valor(v, nome, max) { return ok(v, 0, max || MIL) ? '' : nome + ' não pode ser negativo nem passar do limite.'; }
  function pct(v, nome) { return ok(v, 0, 0.99) ? '' : nome + ' vai de 0 a 99%.'; }
  function primeira(lista) { for (var i = 0; i < lista.length; i++) if (lista[i]) return lista[i]; return ''; }

  function insumo(x) { return primeira([valor(x.preco, 'O preço pago'), positivo(x.rende, 'A quantidade que vem')]) || compras(x.compras); }
  function compras(l) {
    var e = '';
    if (l === null || l === undefined) return '';
    if (!Array.isArray(l) || l.length > 10) return 'Cabem até 10 compras em cada insumo.';
    l.forEach(function (c) {
      c = c || {};
      e = e || (vazio(c.preco) ? 'Falta quanto você pagou.' : '') || valor(c.preco, 'O preço pago') || (vazio(c.rende) ? 'Falta quanto vem.' : '') || positivo(c.rende, 'A quantidade que vem') ||
        (vazio(c.n) ? 'Falta quantos você comprou.' : '') || positivo(c.n, 'Quantos você comprou') || (typeof c.dia === 'string' && /^(\d{4}-\d\d-\d\d)?$/.test(c.dia) ? '' : 'Confira o dia da compra.');
    });
    return e;
  }
  function item(it) {
    var e = primeira([
      positivo(it.rende, 'O rendimento'), positivo(it.porVenda, 'As unidades por venda'),
      valor(it.minutos, 'O tempo de trabalho', 100000), valor(it.emb, 'A embalagem'), valor(it.embEntrega, 'A embalagem de entrega'),
      valor(it.custoDireto, 'O custo do produto'), valor(it.outros, 'O campo de outros custos'),
      pct(it.comissaoProf, 'A comissão do profissional'), pct(it.margem, 'A margem'), valor(it.precoHoje, 'O preço que você cobra hoje')
    ]);
    return e || ficha(it.ficha || []);
  }
  function ficha(f) {
    if (f.length > 60) return 'Cabem até 60 linhas aqui.';
    for (var i = 0; i < f.length; i++) if (vazio(f[i].qtd) || !ok(f[i].qtd, 0, MIL, true)) return 'A quantidade precisa ser maior que zero. Para tirar da lista, toque em tirar.';
    return '';
  }
  function preparo(p) {
    return primeira([positivo(p.rende, 'O total da receita'), valor(p.minutos, 'O tempo de trabalho', 100000)]) || ficha(p.ficha || []);
  }
  function canal(c) {
    var e = primeira([pct(c.comissao, 'A comissão'), pct(c.pagamento, 'A taxa de pagamento'), pct(c.margem, 'A margem'), valor(c.taxaFixa, 'A taxa fixa', 100000)]);
    if (e) return e;
    return !vazio(c.fonte) && !/^https?:\/\//i.test(c.fonte) ? 'A página da taxa precisa começar com https://' : '';
  }
  function ajustes(s) {
    var c = s.config || {};
    var e = primeira([
      pct(c.imposto, 'O imposto'), valor(c.valorHora, 'O valor da hora', 100000),
      ok(c.horasSemana, 0, 168) ? '' : 'As horas por semana vão de 0 a 168.',
      ok(c.semanas, 0, 10, true) ? '' : 'As semanas do mês precisam ser maiores que zero.',
      ok(c.profissionais, 0, 1000, true) ? '' : 'O número de profissionais precisa ser maior que zero.',
      ok(c.ocupacao, 0, 1, true) ? '' : 'A ocupação vai de 1 a 100%.',
      vazio(c.custoInsumo) || c.custoInsumo === 'ultimo' || c.custoInsumo === 'medio' ? '' : 'Escolha o último preço ou o preço médio.',
      s.loja === null || s.loja === undefined || (typeof s.loja === 'string' && s.loja.length <= 60) ? '' : 'O nome da loja pode ter até 60 letras.',
      mei(c.mei)
    ]);
    if (e) return e;
    (s.custosFixos || []).forEach(function (x) { e = e || valor(x.valor, 'O custo do mês'); });
    (s.equipamentos || []).forEach(function (x) {
      e = e || valor(x.valor, 'O valor do equipamento') || (ok(x.meses, 0, 1200, true) ? '' : 'A vida útil precisa ser maior que zero.');
    });
    return e;
  }
  function mei(m) {
    if (m === null || m === undefined) return '';
    if (typeof m !== 'object' || Array.isArray(m) || !(vazio(m.tipo) || m.tipo === 'com' || m.tipo === 'serv' || m.tipo === 'dois')) return 'Escolha o tipo do seu MEI.';
    return valor(m.fora, 'O que você vendeu') || (ok(m.abriu, 0, 12) ? '' : 'Escolha o mês em que abriu o MEI.');
  }
  function limites(s) {
    var m = { insumos: 500, preparos: 200, itens: 500, canais: 30, custosFixos: 100, equipamentos: 100 };
    for (var k in m) if ((s[k] || []).length > m[k]) return 'Chegou ao limite de ' + m[k] + ' nesta lista.';
    return JSON.stringify(s).length > 280000 ? 'Os dados passaram do tamanho que o app guarda.' : '';
  }
  function tudo(s) {
    var e = limites(s) || ajustes(s);
    (s.insumos || []).forEach(function (x) { e = e || insumo(x); });
    (s.preparos || []).forEach(function (x) { e = e || preparo(x); });
    (s.itens || []).forEach(function (x) { e = e || item(x); });
    (s.canais || []).forEach(function (x) { e = e || canal(x); });
    return e;
  }
  return { insumo: insumo, preparo: preparo, item: item, canal: canal, ajustes: ajustes, limites: limites, tudo: tudo };
})();
if (typeof module !== 'undefined') module.exports = MGValida;
