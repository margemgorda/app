// Árvore das receitas de exemplo: separa a ficha da planilha em preparos (massa, recheio), sem mudar nenhuma quantidade.
// Por isso o preço continua o mesmo do Excel (conferido em testes/arvore.js).
var MG_PREPAROS = {
  confeitaria: [
    { id: 'p1', nome: 'Massa de brigadeiro', item: 'Brigadeiro tradicional', leva: ['i1', 'i3', 'i5', 'i16'] },
    { id: 'p2', nome: 'Massa de bolo de chocolate', item: 'Bolo de pote chocolate', leva: ['i6', 'i7', 'i8', 'i9', 'i3', 'i16'] },
    { id: 'p3', nome: 'Recheio cremoso', item: 'Bolo de pote chocolate', leva: ['i1', 'i2', 'i5'] },
    { id: 'p4', nome: 'Massa de bolo 2 kg', item: 'Bolo recheado 2 kg', leva: ['i6', 'i7', 'i8', 'i9', 'i5', 'i16'] },
    { id: 'p5', nome: 'Recheio de chocolate nobre', item: 'Bolo recheado 2 kg', leva: ['i4', 'i1', 'i2'] }
  ]
};
// Também serve para os dados de quem já usava o app: só junta em preparo o que ainda está na ficha, com a mesma quantidade.
// Medida do dia a dia: "200 g de farinha" no lugar de "1 porção de 200 g". [nome na planilha, rendia, nome novo, vem, medida]
var MG_MEDIDAS = {
  confeitaria: {
    i1: ['Leite condensado 395 g', 1, 'Leite condensado 395 g', 1, 'unidade'],
    i2: ['Creme de leite 200 g', 1, 'Creme de leite 200 g', 1, 'unidade'],
    i3: ['Chocolate em pó 50% (porção 50 g)', 4, 'Chocolate em pó 50%', 200, 'g'],
    i4: ['Chocolate nobre (porção 100 g)', 10, 'Chocolate nobre', 1000, 'g'],
    i5: ['Manteiga (porção 20 g)', 25, 'Manteiga', 500, 'g'],
    i6: ['Farinha de trigo (porção 200 g)', 5, 'Farinha de trigo', 1000, 'g'],
    i7: ['Açúcar (porção 200 g)', 5, 'Açúcar', 1000, 'g'],
    i8: ['Ovo', 12, 'Ovo', 12, 'unidade'],
    i9: ['Leite integral (porção 250 ml)', 4, 'Leite integral', 1000, 'ml'],
    i10: ['Leite Ninho (porção ~55 g)', 7, 'Leite Ninho', 380, 'g'],
    i11: ['Granulado/confeito (porção 25 g)', 20, 'Granulado ou confeito', 500, 'g'],
    i12: ['Forminha nº 4', 100, 'Forminha nº 4', 100, 'unidade'],
    i13: ['Pote bolo de pote 250 ml + tampa', 10, 'Pote de 250 ml com tampa', 10, 'unidade'],
    i14: ['Caixa de bolo + tábua', 1, 'Caixa de bolo com tábua', 1, 'unidade'],
    i15: ['Caixa para cento de doces', 1, 'Caixa para cento de doces', 1, 'unidade'],
    i16: ['Gás/energia (rateio por receita)', 65, 'Gás e energia (por receita)', 65, 'uso']
  }
};
function MGComMedida(s) {
  var tab = MG_MEDIDAS[s.id] || {}, fator = {};
  (s.insumos || []).forEach(function (x) {
    var m = tab[x.id];
    if (!m || x.medida || x.nome !== m[0] || x.rende !== m[1]) return;   // mexeu no nome ou no rendimento: fica como a pessoa deixou
    fator[x.id] = m[3] / m[1]; x.nome = m[2]; x.rende = m[3]; x.medida = m[4];
  });
  (s.itens || []).concat(s.preparos || []).forEach(function (d) {
    (d.ficha || []).forEach(function (l) { if (fator[l.insumo]) l.qtd = l.qtd * fator[l.insumo]; });
  });
  return s;
}
// No app não tem aba: o que a planilha chama de EQUILIBRIO mora em Contas do mês. Quem já tinha o texto salvo vê o novo ao abrir o canal.
function MGSemAba(texto) { return String(texto || '').replace(/\b(vai )?na (aba )?EQUILIBRIO/g, function (x, v) { return (v || '') + 'em Contas do mês'; }); }
function MGComArvore(seg) {
  var s = MGComMedida(JSON.parse(JSON.stringify(seg)));
  (s.custosFixos || []).forEach(function (c) { c.nome = c.nome.replace(' (vem da aba MEI 2027)', ''); });
  (s.canais || []).forEach(function (c) { if (c.obs) c.obs = MGSemAba(c.obs); });
  if (!MG_PREPAROS[s.id]) return s;
  s.preparos = s.preparos || [];
  MG_PREPAROS[s.id].forEach(function (m) {
    var it = (s.itens || []).filter(function (x) { return x.nome === m.item; })[0];
    function eh(l) { return l.insumo && m.leva.indexOf(l.insumo) >= 0; }
    if (!it || !it.ficha || it.ficha.filter(eh).length !== m.leva.length) return;
    s.preparos.push({ id: m.id, nome: m.nome, rende: 1, medida: 'receita', minutos: 0, ficha: it.ficha.filter(eh) });
    var fora = it.ficha.filter(function (l) { return !eh(l); }), n = fora.filter(function (l) { return l.preparo; }).length;
    fora.splice(n, 0, { preparo: m.id, qtd: 1 });
    it.ficha = fora;
  });
  return s;
}
if (typeof module !== 'undefined') module.exports = MGComArvore;
