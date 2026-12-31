// Tela "Contas do mês": o que é fixo, quantas vendas pagam isso, quanto custa um desconto e o MEI. A conta está em contas.js.
var MGTelasContas = function (A, G) {
  'use strict';
  var C = MGContas, M = MGMotor, P = MGPedidos, $ = A.$, esc = A.esc, brl = A.brl;
  var descItem = 0, descPct = 10, todas = false;
  var COMUNS = ['Aluguel', 'Energia', 'Internet e telefone', 'Propaganda', 'O que eu quero tirar'];
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  function hoje() { return P.dataDe(new Date()); }
  function qtd(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 }); }
  function pct(v) { return qtd(v * 100) + '%'; }
  function vendas(q) { return qtd(q) + (q === 1 ? ' venda' : ' vendas'); }
  function fio(v, cls, frase) { return '<div class="fio grosso ' + (cls || '') + '" role="img" aria-label="' + esc(frase) + '"><i style="width:' + Math.max(0, Math.min(100, Math.round(v * 1000) / 10)) + '%"></i></div>'; }
  function canal() { var s = A.seg(); return s.canais[A.canalVisto()]; }
  function onde() { return A.seg().canais.length > 1 ? ' em ' + esc(canal().nome) : ''; }

  function lista(s) {
    var falta = COMUNS.filter(function (c) { return !s.custosFixos.some(function (x) { return A.semAcento(x.nome).indexOf(A.semAcento(c).split(' ')[0]) === 0; }); });
    var custos = s.config.horaModo === 'custos', desg = M.desgaste(s);
    return '<div class="card"><h2 class="sem-topo">O que você paga todo mês</h2><p class="sub">' + (custos ? 'É daqui que sai o valor da sua hora. Mudou aqui, o preço muda.' : (s.config.horaModo === 'manual' ? 'Só o que é fixo, vendendo ou não. A sua hora já está no preço.' : 'Só o que é fixo, vendendo ou não.')) + '</p>' +
      (s.custosFixos.length ? '<table class="mini-tabela">' + s.custosFixos.map(function (c, i) {
        return '<tr><td><input type="text" data-aj="custosFixos.' + i + '.nome" data-tipo="txt" maxlength="60" aria-label="Nome da conta" value="' + esc(c.nome) + '"></td><td class="val"><input type="text" inputmode="decimal" data-aj="custosFixos.' + i + '.valor" data-tipo="num" aria-label="Valor por mês" value="' + (c.valor ? A.dfmt(c.valor) : '') + '" placeholder="0,00"></td><td class="tira"><button class="btn-mini x" data-tirafixo="' + i + '" aria-label="Tirar ' + esc(c.nome) + '">x</button></td></tr>';
      }).join('') + '</table>' : '') +
      '<div class="comuns">' + falta.map(function (c) { return '<button class="btn-mini" data-fixo="' + COMUNS.indexOf(c) + '">+ ' + c + '</button>'; }).join('') + '<button class="btn-mini" id="add-fixo">+ Outra conta</button></div>' +
      (desg > 0 ? '<div class="par"><span>Desgaste dos equipamentos</span><b>' + brl(desg) + '</b></div>' : '') +
      '<div class="par forte"><span>Total por mês</span><b>' + brl(M.totalFixos(s)) + '</b></div></div>';
  }

  function quantas(s) {
    var r = C.pagar(s, canal());
    if (!(r.total > 0)) return '<div class="card comeco"><b>Quantas vendas pagam as contas?</b><p>Anote as contas acima e o app responde.</p></div>';
    if (r.vendas === null) return '<div class="card dica"><b>Nenhuma venda paga as contas</b><p>' + (r.itens.length ? 'Pelo preço de hoje, nenhum produto deixa dinheiro' + onde() + '. Confira os preços.' : 'Cadastre o que você vende em ' + esc(A.termos().itens) + ' para o app responder.') + '</p></div>';
    var html = '<div class="card"><h2 class="sem-topo">Quantas vendas pagam as contas?</h2>' +
      '<div class="com-voce"><span>' + (r.itens.length > 1 ? 'Vendendo de tudo um pouco' : esc(r.itens[0].nome)) + '<small>' + (r.vendas < C.DIAS ? 'menos de 1' : (r.vendas % C.DIAS ? qtd(Math.floor(r.vendas / C.DIAS)) + ' ou ' : '') + qtd(r.porDia)) + ' por dia, em ' + C.DIAS + ' dias</small></span><b>' + vendas(r.vendas) + '</b></div>';
    if (r.itens.length > 1) html += '<p class="rotulo">Vendendo só um deles</p>' + (todas ? r.itens : r.itens.slice(0, 5)).map(function (x) {
      return '<div class="par"><span>' + esc(x.nome) + '<small class="cinza">' + (x.vendas === null ? 'não deixa dinheiro a ' + brl(x.preco) : 'cada venda deixa ' + brl(x.deixa)) + (x.cabem !== null && x.vendas > x.cabem ? '. Na sua agenda cabem ' + qtd(x.cabem) : '') + '</small></span><b' + (x.vendas === null ? ' class="deve"' : '') + '>' + (x.vendas === null ? 'não paga' : vendas(x.vendas)) + '</b></div>';
    }).join('') + (r.itens.length > 5 && !todas ? '<button class="btn-linha" data-vertodas>Ver os ' + r.itens.length + '</button>' : '');
    return html + andamento(r.total) + '<p class="sub leg">Conta feita com o preço de hoje' + onde() + '. Cada venda depois dessas é sobra de verdade.</p></div>';
  }
  // Só com pedidos ou agenda: quanto das contas deste mês já está pago pela sobra.
  function andamento(total) {
    var ag = A.termos().agenda; if (!A.termos().pedidos && !ag) return '';
    var c = P.caixa(A.seg(), G.lista('pedidos', A.segmento()), P.mesDe(hoje())); if (!c.quantos) return '';
    var v = c.partes.sobra / total;
    return '<div class="andou"><p class="rotulo">Os ' + (ag ? 'horários' : 'pedidos') + ' deste mês</p><p class="sub">' + (c.partes.sobra <= 0 ? 'Ainda não deixaram dinheiro para as contas.' : 'Já deixam <b>' + brl(c.partes.sobra) + '</b>, ' + (v >= 1 ? 'e pagam as contas.' : pct(v) + ' das contas.')) + '</p>' + fio(v, v >= 1 ? '' : 'f-olha', pct(Math.max(0, v)) + ' das contas pagas') + '</div>';
  }

  function promocao(s) {
    var itens = s.itens.map(function (it, i) { var v = C.venda(s, it, canal()); return v && v.deixa > 0 && !v.foraDaFaixa ? { i: i, nome: it.nome } : null; }).filter(Boolean);
    if (!itens.length) return '';
    if (!itens.some(function (x) { return x.i === descItem; })) descItem = itens[0].i;
    var it = s.itens[descItem], r = C.desconto(s, it, canal(), descPct / 100), dez = r.extra === null ? 0 : Math.ceil(10 * (1 + r.extra) - 1e-9);
    return '<div class="card" id="promocao"><h2 class="sem-topo">Vai dar desconto?</h2>' +
      (itens.length > 1 ? '<label for="d_item">Em qual ' + esc(A.termos().item) + '</label><select id="d_item">' + itens.map(function (x) { return '<option value="' + x.i + '"' + (x.i === descItem ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('') + '</select>' : '') +
      '<div class="sub-abas">' + [5, 10, 15, 20, 25].map(function (d) { return '<button data-desc="' + d + '" aria-pressed="' + (d === descPct) + '" class="' + (d === descPct ? 'on' : '') + '">' + d + '%</button>'; }).join('') + '</div>' +
      '<div class="par"><span>De ' + brl(r.de) + ' por</span><b>' + brl(r.por) + '</b></div>' +
      '<div class="par"><span>Cada venda deixava</span><b>' + brl(r.antes) + '</b></div>' +
      '<div class="par"><span>Com o desconto, deixa</span><b class="' + (r.depois > 0.005 ? '' : 'deve') + '">' + brl(r.depois) + '</b></div>' +
      '<div class="' + (r.extra === null || r.extra > 0.5 ? 'nota-olha' : 'nota-ok') + '">' + (r.extra === null ? 'Nesse preço, vender mais não resolve: cada venda sai no prejuízo.' : 'Para ficar com o mesmo dinheiro, precisa vender <b>' + pct(r.extra) + ' a mais</b>: ' + dez + ' no lugar de 10.') + '</div></div>';
  }

  function mei(s) {
    var m = s.config.mei || {}, tipo = m.tipo || '', temPed = !!A.termos().pedidos, d = C.das(tipo), html;
    html = '<div class="card" id="mei"><h2 class="sem-topo">MEI em ' + C.MEI.ano + '</h2><label for="m_tipo">O seu tipo</label><select id="m_tipo">' + [['', 'Não sou MEI'], ['com', 'Comércio ou indústria'], ['serv', 'Serviços'], ['dois', 'Comércio e serviços']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === tipo ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
    if (!d) return html + '</div>';
    var ja = s.custosFixos.filter(ehDas)[0], pedidos = temPed ? G.lista('pedidos', A.segmento()).filter(function (p) { return P.vale(p) && p.entrega_dia.slice(0, 4) === String(C.MEI.ano) && p.entrega_dia <= hoje(); }) : [];
    var dosPedidos = P.somar(pedidos).total || 0, h = hoje(), mes = h.slice(0, 4) === String(C.MEI.ano) ? +h.slice(5, 7) : 1, l = C.limite(m.abriu, dosPedidos + (m.fora || 0), mes);
    html += '<div class="par"><span>O seu DAS por mês<small class="cinza">vence no dia 20 do mês seguinte</small></span><b>' + brl(d) + '</b></div>' +
      (ja && Math.abs(ja.valor - d) < 0.005 ? '<p class="sub leg">Já está nas suas contas do mês.</p>' : '<button class="btn-linha" data-das>' + (ja ? 'Atualizar nas contas do mês' : 'Pôr nas contas do mês') + '</button>') +
      '<label for="m_fora">' + (temPed ? 'Vendido em ' + C.MEI.ano + ' fora dos pedidos do app (R$)' : 'Quanto você já vendeu em ' + C.MEI.ano + ' (R$)') + '</label><input type="text" inputmode="decimal" id="m_fora" data-aj="config.mei.fora" data-tipo="num" placeholder="0,00" value="' + (m.fora ? A.dfmt(m.fora) : '') + '">' +
      '<label for="m_abriu">Quando abriu o MEI</label><select id="m_abriu"><option value="0">Antes de ' + C.MEI.ano + '</option>' + MESES.map(function (x, i) { return '<option value="' + (i + 1) + '"' + (m.abriu === i + 1 ? ' selected' : '') + '>' + x + ' de ' + C.MEI.ano + '</option>'; }).join('') + '</select>' +
      '<p class="rotulo">O limite do ano</p>' + (dosPedidos > 0 ? '<div class="par"><span>Pelos pedidos do app, até hoje</span><b>' + brl(dosPedidos) + '</b></div>' : '') +
      fio(l.usado, l.passou ? 'f-ruim' : (l.usado > 0.8 ? 'f-olha' : ''), pct(l.usado) + ' do limite') +
      '<div class="par"><span>' + brl(l.teto - l.falta) + ' de ' + brl(l.teto) + '</span><b>' + pct(l.usado) + '</b></div>' +
      '<div class="' + (l.usado > 0.8 ? 'nota-olha' : 'nota-ok') + '">' + (l.saiu ? 'Passou de ' + brl(l.folga) + '. Fale com o contador agora.' : (l.passou ? 'Passou do limite. Até ' + brl(l.folga) + ', você continua MEI em ' + C.MEI.ano + '. Fale com o contador.' : 'Ainda dá para vender <b>' + brl(l.falta) + '</b> até dezembro, ou ' + brl(l.porMes) + ' por mês.')) + '</div>' +
      '<p class="sub leg">Valores de ' + C.MEI.ano + ', com o salário mínimo de ' + brl(C.MEI.salario) + '. Quem confirma o seu caso é o contador.</p>';
    return html + '</div>';
  }
  function ehDas(c) { return /^das\b/i.test(c.nome); }

  function tela() {
    var s = A.seg(); s.custosFixos = s.custosFixos || [];
    $('#tela').innerHTML = '<h1>Contas do mês</h1>' + lista(s) + quantas(s) + promocao(s) + mei(s);
  }

  document.addEventListener('change', function (e) {
    var el = e.target; if (!el.closest('#tela')) return;
    if (el.id === 'd_item') { descItem = +el.value; A.pintar(); }
    else if (el.id === 'm_tipo' || el.id === 'm_abriu') {
      var s = A.seg(), m = s.config.mei = s.config.mei || {};
      if (el.id === 'm_tipo') m.tipo = el.value; else m.abriu = +el.value;
      A.gravar(); A.pintar();
    }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#tela button'); if (!b) return;
    function at(n) { return b.getAttribute(n); }
    if (at('data-desc')) { descPct = +at('data-desc'); A.pintar(); }
    else if (at('data-vertodas') !== null) { todas = true; A.pintar(); }
    else if (at('data-promocao') !== null) { A.abrir('contas'); $('#promocao').scrollIntoView({ block: 'start' }); }
    else if (at('data-fixo') !== null || at('data-das') !== null) {
      var s = A.seg(), das = at('data-das') !== null, d = das ? C.das(s.config.mei.tipo) : 0, ja = das && s.custosFixos.filter(ehDas)[0];
      if (A.travado()) return A.recado(A.fraseTrava());
      if (!ja && s.custosFixos.length >= 100) return A.recado('Chegou ao limite de 100 nesta lista.');
      if (ja) ja.valor = d; else s.custosFixos.push({ nome: das ? 'DAS do MEI' : COMUNS[+at('data-fixo')], valor: d });
      A.gravar(); A.pintar();
      if (das) A.recado('O DAS está nas contas do mês.'); else { var l = A.$$('#tela .mini-tabela .val input'); l[l.length - 1].focus(); }
    }
  });

  // No Caixa do mês: uma linha que leva para cá.
  function noCaixa() {
    var total = M.totalFixos(A.seg());
    return '<div class="card"><h2 class="sem-topo">As contas do mês</h2>' + (total > 0 ? andamento(total) || '<p class="sub">Total: ' + brl(total) + '</p>' : '<p class="sub">Quantas vendas pagam o aluguel, a luz e o que você quer tirar?</p>') + '<button class="btn-linha" data-aba="contas">Ver as contas do mês</button></div>';
  }
  return { tela: tela, noCaixa: noCaixa };
};
