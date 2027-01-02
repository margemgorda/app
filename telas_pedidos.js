// Telas de pedidos, clientes e produção. A conta está em pedidos.js; quem guarda e manda para a nuvem é guarda.js.
// Cor sempre com palavra ou sinal junto: verde = certo, laranja = olhar, vermelho = problema.
var MGTelasPedidos = function (A, G) {
  'use strict';
  var P = MGPedidos, M = MGMotor, L = MGLeitura, U = MGUso, Resp = MGResposta, $ = A.$, $$ = A.$$, esc = A.esc, brl = A.brl;
  var vista = 'pedidos', filtro = 'abertos', diaVisto = '', mesVisto = '', prazo = '7', aberto = {};
  var SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var NIVEL = { meta: ['✓', 'Na sua meta'], baixo: ['↓', 'Abaixo da sua meta'], hora: ['!', 'Não paga a sua hora inteira'], perde: ['!', 'Abaixo do custo'] };
  // O caixa é o mesmo para quem entrega pedido e para quem atende com hora marcada: só mudam as palavras.
  var PEDIDO = { um: 'pedido', varios: 'pedidos', anote: 'Anote os pedidos e marque o que recebeu.', gasto: 'Ingredientes, gás e embalagem', taxas: 'Taxas e imposto', feito: 'entregue', feitos: 'entregues', afazer: 'para entregar', nenhum: 'Nenhum pedido para entregar em ', cada: 'produto', un: ' un.', ver: 'data-filtro="receber"', pe: 'A venda conta no mês da entrega. As compras do mercado não entram aqui.' };
  var HORARIO = { um: 'horário', varios: 'horários', anote: 'Marque os horários e o que recebeu.', gasto: 'O que gasta no serviço', taxas: 'Comissão, taxas e imposto', feito: 'feito', feitos: 'feitos', afazer: 'para fazer', nenhum: 'Nenhum horário em ', cada: 'serviço', un: 'x', ver: 'data-devendo', pe: 'O horário conta no mês em que acontece. As compras de material não entram aqui.' };
  function fala() { return A.agenda() ? HORARIO : PEDIDO; }
  var SITU = { orcamento: 'Orçamento', confirmado: 'A fazer', pronto: 'Pronto', entregue: 'Entregue', cancelado: 'Cancelado' };

  // ---------- pequenas peças ----------
  function hoje() { return P.dataDe(new Date()); }
  function pedidos() { return G.lista('pedidos', A.segmento()); }
  function clientes() { return G.lista('clientes', A.segmento()).sort(function (a, b) { return A.semAcento(a.nome) < A.semAcento(b.nome) ? -1 : 1; }); }
  function qtd(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
  function pct(v) { return Math.round((v || 0) * 100) + '%'; }
  // 39,8% com meta de 40% não pode aparecer como "40%" ao lado de "abaixo da meta".
  function pctMargem(c) { return c.nivel !== 'meta' && c.meta != null && pct(c.margem) === pct(c.meta) ? (Math.floor(c.margem * 1000) / 10).toFixed(1).replace('.', ',') + '%' : pct(c.margem); }
  function largura(v) { return Math.max(0, Math.min(100, Math.round(v * 1000) / 10)); }
  function ddmm(d) { return d.slice(8) + '/' + d.slice(5, 7); }
  function semanaDe(d) { var p = d.split('-'); return SEMANA[new Date(+p[0], +p[1] - 1, +p[2]).getDay()]; }
  function nomeDia(d) { var h = hoje(); return d === h ? 'hoje' : (d === P.somaDias(h, 1) ? 'amanhã' : (d === P.somaDias(h, -1) ? 'ontem' : semanaDe(d) + ' ' + ddmm(d))); }
  function quando(p) { return nomeDia(p.entrega_dia) + (p.entrega_hora ? ' às ' + p.entrega_hora : ''); }
  function grande(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function plural(n, um, muitos) { return n + ' ' + (n === 1 ? um : muitos); }
  function itensTexto(p) { return p.itens.map(function (l) { return qtd(l.un) + ' ' + l.nome; }).join(', '); }
  function tempo(min) { var h = Math.floor(min / 60), m = Math.round(min % 60); if (m === 60) { h++; m = 0; } return h ? h + ' h' + (m ? ' ' + m + ' min' : '') : m + ' min'; }
  function medida(q, m) { var v = A.paraMostrar(q, m); return qtd(v[0]) + (v[1] === 'unidade' ? ' un.' : ' ' + v[1]); }
  function selo(cls, txt, ic) { return '<span class="selo ' + cls + '">' + (ic ? '<i>' + ic + '</i>' : '') + esc(txt) + '</span>'; }
  function seloMargem(c) { return selo('n-' + c.nivel, c.margem == null ? 'sem margem' : 'margem ' + pctMargem(c), NIVEL[c.nivel][0]); }
  function fio(v, cls, frase) { return '<div class="fio ' + (cls || '') + '" role="img" aria-label="' + esc(frase || pct(v) + ' feito') + '"><i style="width:' + largura(v) + '%"></i></div>'; }

  // Medidor: a barra é a margem, o risco é a meta dela. A meta fica sempre no mesmo lugar, a 2/3 da barra.
  function medidor(c, titulo, comTotal) {
    var fim = (c.meta || 0.3) * 1.5, m = c.margem == null ? 0 : c.margem;
    return '<div class="medidor n-' + c.nivel + '"><div class="med-topo">' + (comTotal ? '<span>Total<b>' + brl(c.total) + '</b></span>' : '') + '<span>' + esc(titulo || 'Sobra') + '<b>' + brl(c.sobra) + '</b></span>' + selo('n-' + c.nivel, NIVEL[c.nivel][1], NIVEL[c.nivel][0]) + '</div>' +
      '<div class="med-barra" role="img" aria-label="Margem de ' + pctMargem(c) + ', meta de ' + pct(c.meta) + '"><i style="width:' + largura(m / fim) + '%"></i><u></u></div>' +
      '<div class="med-pe"><span>margem ' + pctMargem(c) + '</span><span class="med-meta">meta ' + pct(c.meta) + '</span></div></div>';
  }

  // ---------- pedidos ----------
  function abas2() {
    return '<div class="sub-abas">' + [['pedidos', 'Pedidos'], ['clientes', 'Clientes'], ['caixa', 'Caixa']].map(function (a) { return '<button data-vista="' + a[0] + '" class="' + (a[0] === vista ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>';
  }
  function cartao(p, h) {
    var c = P.conta(p), at = P.atrasado(p, h), an = P.andamento(p), aFazer = p.situacao === 'confirmado';
    return '<button class="card ped s-' + (at ? 'atrasado' : p.situacao) + '" data-ped="' + p.id + '"><span class="ped-1"><span class="ped-q">' + esc(p.entrega_hora || 'sem hora') + '</span><span class="ped-m"><b>' + esc(p.cliente_nome) + '</b><small>' + esc(itensTexto(p)) + '</small></span>' +
      '<span class="ped-d"><b>' + brl(c.total) + '</b><small class="' + (c.falta > 0 ? 'deve' : 'quite') + '">' + (c.falta > 0 ? 'falta ' + brl(c.falta) : 'pago') + '</small></span></span>' +
      '<span class="ped-2">' + (at ? selo('n-perde', 'Atrasado', '!') : '') + selo('s-' + p.situacao, SITU[p.situacao] + (aFazer && an > 0 ? ' ' + pct(an) : ''), p.situacao === 'pronto' || p.situacao === 'entregue' ? '✓' : '') + seloMargem(c) + (p.modo === 'entrega' ? selo('', 'entrega') : '') + '</span>' +
      (aFazer ? fio(an) : '') + '</button>';
  }
  function telaPedidos() {
    if (vista === 'clientes') return telaClientes();
    if (vista === 'caixa') return telaCaixa();
    var h = hoje(), todos = pedidos(), ab = todos.filter(P.aberto), atras = ab.filter(function (p) { return P.atrasado(p, h); }), html = '<h1>Pedidos</h1>' + abas2();
    if (!todos.length) {
      html += '<div class="card comeco"><b>Anote o primeiro pedido</b><p>O preço certo vem do seu cardápio. Você vê na hora quanto sobra, o que falta fazer e o que falta receber.</p></div>';
    } else {
      html += '<div class="semana">' + P.semana(ab, h).map(function (d) {
        var pr = d.pedidos.filter(function (p) { return p.situacao === 'pronto'; }).length, q = d.pedidos.length;
        return '<button data-dia="' + d.dia + '" class="' + (d.dia === diaVisto ? 'on' : '') + (d.dia === h ? ' hj' : '') + (q ? '' : ' livre') + '" aria-label="' + esc(nomeDia(d.dia) + ', ' + plural(q, 'pedido', 'pedidos') + ', ' + plural(pr, 'pronto', 'prontos')) + '"><small>' + (d.dia === h ? 'hoje' : semanaDe(d.dia)) + '</small><b>' + d.dia.slice(8) + '</b><span>' +
          (q > 4 ? '<em>' + q + '</em>' : d.pedidos.map(function (p) { return '<i class="' + p.situacao + '"></i>'; }).join('')) + '</span></button>';
      }).join('') + '</div><p class="legenda"><i class="confirmado"></i>a fazer <i class="pronto"></i>pronto</p>';
      if (atras.length) html += '<button class="alarme" data-dia="atrasados"><b>' + plural(atras.length, 'pedido atrasado', 'pedidos atrasados') + '</b><span>' + esc(atras.sort(P.ordem).slice(0, 3).map(function (p) { return p.cliente_nome; }).join(', ')) + (atras.length > 3 ? ' e mais ' + (atras.length - 3) : '') + '</span></button>';
      var dev = todos.filter(function (p) { return p.situacao !== 'orcamento' && p.situacao !== 'cancelado'; }), s = P.somar(ab), falta = P.somar(dev).falta;
      if (ab.length) html += medidor(s, 'Sobra ' + (ab.length === 1 ? 'do pedido em aberto' : 'dos ' + ab.length + ' em aberto'));
      if (falta > 0) html += '<button class="receber" data-filtro="receber"><span>Falta receber</span><b>' + brl(falta) + '</b></button>';
      html += '<div class="canais-vista">' + [['abertos', 'Em aberto'], ['receber', 'A receber'], ['orcamento', 'Orçamentos'], ['entregue', 'Entregues'], ['cancelado', 'Cancelados']].map(function (f) {
        return '<button data-filtro="' + f[0] + '" class="' + (f[0] === filtro && !diaVisto ? 'on' : '') + '">' + f[1] + '</button>';
      }).join('') + '</div>' + listaPedidos(todos, h);
    }
    $('#tela').innerHTML = html + '<button class="btn-cheio mais" data-novo-ped data-muda>+ Novo pedido</button>';
  }
  function listaPedidos(todos, h) {
    var l = todos.filter(function (p) {
      if (diaVisto === 'atrasados') return P.atrasado(p, h);
      if (diaVisto) return P.aberto(p) && p.entrega_dia === diaVisto;
      if (filtro === 'abertos') return P.aberto(p);
      if (filtro === 'receber') return p.situacao !== 'orcamento' && p.situacao !== 'cancelado' && P.conta(p).falta > 0;
      return p.situacao === filtro;
    }).sort(P.ordem), html = '', antes = '';
    if (!diaVisto && (filtro === 'entregue' || filtro === 'cancelado')) l.reverse();
    if (diaVisto) html += '<p class="sub so-dia">Mostrando só ' + (diaVisto === 'atrasados' ? 'os atrasados' : esc(nomeDia(diaVisto))) + '. <button class="link" data-dia="">Ver todos</button></p>';
    if (!l.length) return html + '<div class="card vazio">Nenhum pedido aqui.</div>';
    l.slice(0, 200).forEach(function (p) {
      var d = P.atrasado(p, h) ? 'Atrasados' : grande(nomeDia(p.entrega_dia)) + (p.entrega_dia === h || p.entrega_dia === P.somaDias(h, 1) ? ', ' + semanaDe(p.entrega_dia) + ' ' + ddmm(p.entrega_dia) : '');
      if (d !== antes) { html += '<h2 class="dia-t' + (d === 'Atrasados' ? ' mal' : '') + '">' + esc(d) + '</h2>'; antes = d; }
      html += cartao(p, h);
    });
    return html + (l.length > 200 ? '<p class="sub centro">Mostrando os 200 primeiros de ' + l.length + '.</p>' : '');
  }

  // ---------- pedido novo ou mudança: uma pergunta por tela ----------
  // d = pedido que já veio montado pelo assistente: abre direto na conferência. salvou é chamado depois de guardar.
  function camadaPedido(p, novo, d, salvou) {
    var s = A.seg(), k = 0, recebido = 0, tel = '', cn, cam = A.camada('', novo ? 'pedido_novo' : 'pedido_editar'), mexeu = false, lido = null, vez = 0;
    cam.classList.add('passos');
    p = p || { id: G.novoId(), segmento: A.segmento(), cliente_id: null, cliente_nome: '', situacao: 'confirmado', entrega_dia: '', entrega_hora: '', modo: 'retirada', canal: s.canais[A.canalVisto()].nome, itens: [], pagamentos: [], desconto: 0, frete: 0, obs: '' };
    cn = Math.max(0, s.canais.map(function (c) { return c.nome; }).indexOf(p.canal));
    if (p.cliente_id && G.um('clientes', p.cliente_id)) tel = G.um('clientes', p.cliente_id).telefone;
    if (novo && p.cliente_nome) k = 1;
    if (d) { for (var c in d.p) p[c] = d.p[c]; tel = d.tel; recebido = d.recebido; lido = { fotos: [], texto: '', soltos: d.soltos, duvidas: d.duvidas, total: d.total, conversa: true }; mexeu = true; k = 3; }
    var PASSOS = [passoQuem, passoOque, passoQuando];

    function linhaDe(it) { return p.itens.filter(function (l) { return P.produto(s, l) === it; })[0]; }
    function desenhar() {
      cam.oninput = cam.onchange = null;
      if (lido && k > 2) return confere();
      if (lido) {                                                    // mudando uma parte do pedido que veio da foto
        $('.folha-in', cam).innerHTML = '<div class="passo-topo"><button class="btn-mini" data-confere>Voltar</button><span></span><button class="btn-mini" data-fechar>Fechar</button></div><div class="passo" data-passo="' + ['quem', 'oque', 'quando'][k] + '"></div><div class="folha-acoes"><button class="btn-cheio" data-segue data-confere>Pronto</button></div>';
        return PASSOS[k]($('.passo', cam));
      }
      $('.folha-in', cam).innerHTML = '<div class="passo-topo">' + (k ? '<button class="btn-mini" data-volta>Voltar</button>' : '<span></span>') + '<div class="trilho" role="img" aria-label="Passo ' + (k + 1) + ' de 3">' + PASSOS.map(function (x, i) { return '<i class="' + (i <= k ? 'on' : '') + '"></i>'; }).join('') +
        '</div><button class="btn-mini" data-fechar>Fechar</button></div><div class="passo" data-passo="' + ['quem', 'oque', 'quando'][k] + '"></div><div class="folha-acoes"><button class="btn-cheio" data-segue' + (k === 2 ? ' data-muda>Salvar pedido' : '>Continuar') + '</button></div>';
      PASSOS[k]($('.passo', cam));
    }
    function olho() { return p.cliente_nome ? '<p class="olho">' + esc(p.cliente_nome) + '</p>' : ''; }

    function passoQuem(c) {
      var foto = novo && !lido && MG_CONFIG.foto;
      c.innerHTML = (foto ? '<div class="foto-op"><b>Já tem o pedido num print ou no papel?</b><div><button data-foto>Foto ou print</button><button data-colar>Colar a conversa</button></div><input type="file" id="p_foto" accept="image/*" multiple hidden><small>Quem lê é uma inteligência artificial. Confira antes de salvar.</small></div>' : '') + '<h2>Para quem é o pedido?</h2><input type="text" data-c="nome" aria-label="Nome do cliente" maxlength="80" autocomplete="off" placeholder="Ex.: Ana" value="' + esc(p.cliente_nome) + '"><div class="lista-escolha"></div>' +
        '<label for="p_tel">WhatsApp com DDD <small>se quiser mandar o pedido por lá</small></label><input type="tel" id="p_tel" data-c="tel" maxlength="20" autocomplete="off" value="' + esc(telefone(tel)) + '">';
      var campo = $('[data-c=nome]', c), segue = $('[data-segue]', cam), digitou = !lido;     // nome que veio da foto não filtra: ela pode querer trocar
      function lista() {
        var b = digitou ? A.semAcento(campo.value) : '', l = clientes().filter(function (x) { return x.id !== p.cliente_id && (!b || A.semAcento(x.nome).indexOf(b) >= 0); }).slice(0, 6);
        $('.lista-escolha', c).innerHTML = l.length ? '<h3>Seus clientes</h3>' + l.map(function (x) { return '<button class="op" data-cli="' + x.id + '"><span>' + esc(x.nome) + (x.telefone ? '<small>' + esc(telefone(x.telefone)) + '</small>' : '') + '</span><i class="seta"></i></button>'; }).join('') : '';
        segue.disabled = !campo.value.trim();
      }
      if (foto) $('#p_foto', c).onchange = function () { if (this.files.length) lerImagem(this.files); };
      cam.oninput = function (e) {
        if (e.target.type === 'file') return;
        mexeu = true;
        if (e.target === campo) { digitou = true; p.cliente_nome = A.maiuscula(campo.value); var ig = clientes().filter(function (x) { return A.semAcento(x.nome) === A.semAcento(campo.value); })[0]; p.cliente_id = ig ? ig.id : null; lista(); }
        else tel = e.target.value.replace(/\D/g, '').slice(0, 15);
      };
      campo.onkeydown = function (e) { if (e.key === 'Enter' && campo.value.trim()) segue.click(); };
      lista(); if (!p.cliente_nome && !foto) campo.focus();
    }

    function passoOque(c) {
      c.innerHTML = olho() + '<h2>O que vai no pedido?</h2>' + (s.canais.length > 1 ? '<div class="canais-vista">' + s.canais.map(function (x, i) { return '<button data-canal="' + i + '" class="' + (i === cn ? 'on' : '') + '" aria-pressed="' + (i === cn) + '">' + esc(x.nome) + '</button>'; }).join('') + '</div>' : '') +
        (s.itens.length > 6 ? '<input type="text" data-c="busca" placeholder="Buscar produto" aria-label="Buscar produto" autocomplete="off">' : '') + '<div class="produtos"></div><div class="placar"></div>';
      cam.oninput = function (e) {
        var el = e.target;
        if (el.getAttribute('data-c') === 'busca') return pintarProdutos();
        var it = s.itens[+el.getAttribute('data-i')], l = it && linhaDe(it); if (!l) return;
        mexeu = true;
        if (el.getAttribute('data-c') === 'vendas') por(it, A.num(el.value), true); else l.preco = P.cent(A.num(el.value));
        contas();
      };
      pintarProdutos(); contas();
    }
    function por(it, v, digitando) {
      var l = linhaDe(it), porV = +it.porVenda > 0 ? +it.porVenda : 1;
      mexeu = true;
      if (!l && v > 0) { l = P.linha(s, it, s.canais[cn], v); if (l) p.itens.push(l); }
      else if (l && (v > 0 || digitando)) { l.vendas = v; l.un = Math.round(v * porV * 10000) / 10000; l.feito = Math.min(l.feito || 0, l.un); }
      else if (l) p.itens.splice(p.itens.indexOf(l), 1);
    }
    function pintarProdutos() {
      var b = A.semAcento(($('[data-c=busca]', cam) || {}).value), dentro = [], fora = [], html = '';
      s.itens.forEach(function (it, i) { (linhaDe(it) ? dentro : fora).push([it, i]); });
      // Produto que saiu do cardápio continua no pedido, só para ver ou tirar.
      p.itens.forEach(function (l, j) { if (!P.produto(s, l)) html += '<div class="prodl on"><span class="prodl-n"><b>' + esc(l.nome) + '</b><small>' + qtd(l.un) + ' un., saiu do cardápio</small></span><button data-tiral="' + j + '">Tirar</button></div>'; });
      dentro.concat(fora.filter(function (x) { return !b || A.semAcento(x[0].nome).indexOf(b) >= 0; })).forEach(function (x) {
        var it = x[0], i = x[1], l = linhaDe(it), r = M.preco(s, it, s.canais[cn]), da = r.viavel && r.custoVenda > 0, porV = +it.porVenda > 1 ? 'por ' + qtd(it.porVenda) + ' unidades' : 'cada';
        html += '<div class="prodl' + (l ? ' on' : '') + '"><span class="prodl-n"><b>' + esc(it.nome) + '</b><small>' + (da ? brl(r.preco) + ' ' + porV : 'Falta montar em Preços') + '</small></span>' +
          (l ? '<span class="qt"><button data-menos="' + i + '" aria-label="Menos">-</button><input type="text" inputmode="decimal" data-c="vendas" data-i="' + i + '" aria-label="Quantidade" value="' + A.nfmt(l.vendas) + '"><button data-mais="' + i + '" aria-label="Mais">+</button></span>' +
            '<span class="prodl-p"><label for="pp' + i + '">Preço combinado (' + porV + ')</label><input type="text" inputmode="decimal" id="pp' + i + '" data-c="preco" data-i="' + i + '" value="' + A.dfmt(l.preco) + '"><small data-aviso="' + i + '"></small></span>'
            : '<button data-mais="' + i + '"' + (da ? '' : ' disabled') + ' aria-label="Pôr ' + esc(it.nome) + '">+</button>') + '</div>';
      });
      $('.produtos', cam).innerHTML = html || '<div class="card vazio">Cadastre o que você vende em Preços.</div>';
    }
    // A conta anda junto com o dedo: total, quanto sobra e se ficou na meta.
    function contas() {
      var c = P.conta(p), pl = $('.placar', cam);
      $$('[data-aviso]', cam).forEach(function (el) {
        var l = linhaDe(s.itens[+el.getAttribute('data-aviso')]), um = l && P.conta({ itens: [l] }); if (!l) return;
        el.innerHTML = (+l.un !== +l.vendas ? qtd(l.un) + ' unidades. ' : '') + (l.preco < l.certo ? 'O certo é ' + brl(l.certo) + '. ' : '') + seloMargem(um);
      });
      if (pl) pl.innerHTML = p.itens.length ? medidor(c, 'Sobra', true) : '';
      if (k === 1) $('[data-segue]', cam).disabled = !p.itens.length;
      var f = $('[data-folga]', cam); if (f) f.textContent = !p.itens.length ? '' : (c.folga > 0 ? 'Ainda cabe ' + brl(c.folga) + ' sem sair da sua meta.' : (c.nivel === 'meta' ? 'Está no limite da sua meta.' : 'Já passou da sua meta.'));
    }

    function passoQuando(c) {
      var h = hoje(), sab = P.somaDias(h, (6 - new Date().getDay() + 7) % 7 || 7), dias = [[h, 'Hoje'], [P.somaDias(h, 1), 'Amanhã']];
      if (sab !== dias[1][0]) dias.push([sab, 'Sábado']);
      c.innerHTML = olho() + '<h2>Para quando?</h2><div class="atalhos tres-c" data-grupo="dia">' + dias.map(function (d) { return '<button data-pdia="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div>' +
        '<div class="grid2"><div><label for="p_dia">Dia</label><input type="date" id="p_dia" value="' + p.entrega_dia + '"></div><div><label for="p_hora">Hora</label><input type="time" id="p_hora" value="' + p.entrega_hora + '"></div></div>' +
        '<label>Como sai?</label><div class="atalhos dois-c" data-grupo="modo"><button data-modo="retirada">Retirada</button><button data-modo="entrega">Entrega</button></div>' +
        '<div class="grid2"><div><label for="p_desc">Desconto (R$)</label><input type="text" inputmode="decimal" id="p_desc" value="' + (p.desconto ? A.dfmt(p.desconto) : '') + '" placeholder="0"></div><div data-frete><label for="p_frete">Entrega (R$)</label><input type="text" inputmode="decimal" id="p_frete" value="' + (p.frete ? A.dfmt(p.frete) : '') + '" placeholder="0"></div></div><p class="folga" data-folga></p>' +
        (novo ? '<label>Já recebeu?</label><div class="atalhos tres-c" data-grupo="sinal"><button data-sinal="0">Nada ainda</button><button data-sinal="0.5">Metade</button><button data-sinal="1">Tudo</button></div><input type="text" inputmode="decimal" id="p_rec" aria-label="Quanto já recebeu" placeholder="Outro valor (R$)" value="' + (recebido ? A.dfmt(recebido) : '') + '">' : '') +
        '<label for="p_obs">Observação <small>se tiver</small></label><input type="text" id="p_obs" maxlength="1000" autocomplete="off" value="' + esc(p.obs) + '">' +
        (novo || p.situacao === 'orcamento' ? '<label class="check"><input type="checkbox" id="p_orc"' + (p.situacao === 'orcamento' ? ' checked' : '') + '>É só orçamento, ainda não confirmou</label>' : '') + '<div class="placar"></div>';
      cam.oninput = cam.onchange = function (e) { mexeu = true; ler(); if (e.target.id === 'p_rec') recebido = P.cent(A.num(e.target.value)); marcar(); contas(); };
      marcar(); contas();
    }
    function ler() {
      if (!$('#p_dia', cam)) return;
      p.entrega_dia = $('#p_dia', cam).value; p.entrega_hora = $('#p_hora', cam).value.slice(0, 5); p.obs = $('#p_obs', cam).value.trim();
      p.desconto = P.cent(A.num($('#p_desc', cam).value)); p.frete = p.modo === 'entrega' ? P.cent(A.num($('#p_frete', cam).value)) : 0;
      if ($('#p_orc', cam)) p.situacao = $('#p_orc', cam).checked ? 'orcamento' : (p.situacao === 'orcamento' ? 'confirmado' : p.situacao);
    }
    function marcar() {
      var t = P.conta(p).total;
      $$('[data-pdia]', cam).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-pdia') === p.entrega_dia); });
      $$('[data-modo]', cam).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-modo') === p.modo); });
      $$('[data-sinal]', cam).forEach(function (b) { b.classList.toggle('on', P.cent(t * +b.getAttribute('data-sinal')) === recebido); });
      $('[data-frete]', cam).style.visibility = p.modo === 'entrega' ? '' : 'hidden';
    }

    // ---------- pedido por foto: a IA preenche, a pessoa confere e salva ----------
    function tela(html, acoes, passo) {
      cam.oninput = cam.onchange = null;
      $('.folha-in', cam).innerHTML = '<div class="passo-topo"><button class="btn-mini" data-amao>Voltar</button><span></span><button class="btn-mini" data-fechar>Fechar</button></div><div class="passo" data-passo="' + passo + '">' + html + '</div><div class="folha-acoes">' + (acoes || '') + '</div>';
    }
    function telaColar(texto) {
      tela('<h2>Cole a conversa</h2><p class="sub">No WhatsApp, segure uma mensagem, marque as outras do pedido e toque em copiar. No iPhone, se não der, mande um print. Cole só a parte do pedido: se o texto for muito comprido, o fim é cortado.</p><textarea data-c="colado" maxlength="' + L.TEXTO + '" rows="9" aria-label="Texto da conversa" placeholder="Ex.: Oi, quero 1 cento de brigadeiro para sábado às 15h">' + esc(texto || '') + '</textarea>', '<button class="btn-cheio" data-lertexto disabled>Ler o pedido</button>', 'colar');
      var t = $('[data-c=colado]', cam), b = $('[data-lertexto]', cam);
      function ve() { b.disabled = t.value.trim().length < 8; }
      cam.oninput = function () { mexeu = true; ve(); }; ve(); t.focus();
    }
    function miniaturas(l) { return l.length ? '<div class="minis">' + l.map(function (x, i) { return '<button data-ver="' + i + '" aria-label="Ver a imagem ' + (i + 1) + '"><img src="' + x + '" alt=""></button>'; }).join('') + '</div>' : ''; }
    function lendo(l) { tela(miniaturas(l) + '<div class="lendo" role="status"><i></i><b>Lendo o pedido...</b><span>Leva alguns segundos.</span></div>', '', 'lendo'); }
    function lerImagem(arquivos) {
      var minha = ++vez, fotos = []; lendo(fotos);
      L.preparar(arquivos).then(function (l) { fotos = l; if (minha === vez) { lendo(l); return pedirLeitura(minha, { imagens: l.map(function (x) { return x.split(',')[1]; }) }, l, ''); } }).catch(function (e) { naoDeu(minha, e, fotos, ''); });
    }
    function lerTexto(t) { var minha = ++vez; lendo([]); pedirLeitura(minha, { texto: t }, [], t).catch(function (e) { naoDeu(minha, e, [], t); }); }
    // Só o nome dos produtos e a data vão junto. Nada dos clientes nem dos outros pedidos sai do app.
    function pedirLeitura(minha, corpo, fotos, texto) {
      U.mais(corpo.imagens ? 'foto:mandou_imagem' : 'foto:mandou_texto');
      var itens = s.itens.slice(0, 200); corpo.hoje = hoje(); corpo.produtos = itens.map(function (x) { return x.nome.slice(0, 120); });
      return MGNuvem.lerPedido(corpo).then(function (r) {
        if (minha !== vez || !cam.isConnected) return;
        var d = L.traduzir(r.leitura, { seg: s, itens: itens, canal: s.canais[cn], clientes: clientes(), hoje: hoje() });
        if (!d.achou) throw { frase: 'Não achei nenhum pedido aí. Mande a parte da conversa ou do papel que diz o que a pessoa quer.' };
        for (var c in d.p) p[c] = d.p[c];
        tel = d.tel; recebido = d.recebido; lido = { fotos: fotos, texto: texto, soltos: d.soltos, duvidas: d.duvidas, total: d.total, restam: r.restam }; mexeu = true; k = 3; desenhar(); U.mais('foto:leu');
      });
    }
    function motivoDe(e) { e = e || {}; return e.rede ? 'sem_internet' : (/^(limite|cheio|acesso|login|ocupado|grande|ruim|falhou)$/.test(e.motivo) ? e.motivo : (e.frase ? 'sem_pedido_ou_imagem' : 'outro')); }
    function naoDeu(minha, e, fotos, texto) {
      if (minha !== vez || !cam.isConnected || (e && e.caiu)) return;
      tela(miniaturas(fotos) + '<h2>Não deu para ler</h2><p class="sub">' + esc((e && e.frase) || (e && e.rede ? 'Sem internet agora. Confira a conexão e tente de novo.' : L.frase(e && e.motivo))) + '</p><input type="file" id="p_foto" accept="image/*" multiple hidden>',
        '<button data-amao>Preencher à mão</button><button class="btn-cheio" ' + (texto ? 'data-colar' : 'data-foto') + '>Tentar de novo</button>', 'nao_leu');
      U.mais('foto:nao_leu.' + motivoDe(e));
      $('#p_foto', cam).onchange = function () { if (this.files.length) lerImagem(this.files); }; lido = null; cam._texto = texto;
    }
    function duvidasDe(campos) { return lido.duvidas.filter(function (d) { return campos.indexOf(d.campo) >= 0; }); }
    function falta() { return !p.cliente_nome ? 'Falta o cliente' : (lido.soltos.length ? 'Falta resolver um produto' : (!p.itens.length ? 'Falta o produto' : (!p.entrega_dia ? 'Falta o dia' : ''))); }
    function confere() {
      var c = P.conta(p), conta = L.dinheiro(p, lido.total, recebido), f = falta(), nova = !p.cliente_id;
      function parte(n, titulo, valor, campos, vazio, mais) {
        var d = duvidasDe(campos).map(function (x) { return x.frase; }).concat(mais || []), olhar = vazio || d.length;
        return '<button class="op conf' + (olhar ? ' olhar' : '') + (vazio ? ' falta' : '') + '" data-parte="' + n + '"><span><small>' + titulo + '</small>' + valor + d.map(function (x) { return '<em>' + esc(x) + '</em>'; }).join('') + '</span><u>Mudar</u></button>';
      }
      var topo = duvidasDe(['outro']);
      $('.folha-in', cam).innerHTML = '<div class="passo-topo"><span></span><span></span><button class="btn-mini" data-fechar>Fechar</button></div><div class="passo" data-passo="confere"><h2>Confira antes de salvar</h2>' + miniaturas(lido.fotos) +
        (topo.length ? '<div class="aviso">' + topo.map(function (d) { return esc(d.frase); }).join('<br>') + '</div>' : '') +
        parte(0, 'Cliente', p.cliente_nome ? '<b>' + esc(p.cliente_nome) + '</b>' + (tel ? '<i>' + esc(telefone(tel)) + '</i>' : '') + '<i>' + (nova ? 'cliente novo' : 'já está nos seus clientes') + '</i>' : '<b>Não achei o nome</b>', ['cliente'], !p.cliente_nome) +
        parte(1, 'Produtos', p.itens.map(function (l) { return '<b>' + qtd(l.un) + ' ' + esc(l.nome) + '</b><i>' + brl(l.preco * l.vendas) + (l.preco !== l.certo ? ', preço combinado' : ', o seu preço') + '</i>'; }).join('') || '<b>Nenhum do seu cardápio</b>', ['produto'], !p.itens.length && !lido.soltos.length) +
        lido.soltos.map(function (x, i) { return '<div class="solto"><b>' + qtd(x.un) + ' ' + esc(x.nome) + '</b><p>Não achei esse no seu cardápio. O que é?</p><div><button data-escolhe="' + i + '">Escolher produto</button><button data-fora="' + i + '">Deixar de fora</button></div></div>'; }).join('') +
        parte(2, 'Entrega', p.entrega_dia ? '<b>' + esc(grande(quando(p))) + '</b><i>' + (/\//.test(nomeDia(p.entrega_dia)) ? '' : semanaDe(p.entrega_dia) + ' ' + ddmm(p.entrega_dia) + ', ') + (p.modo === 'entrega' ? 'entrega' + (p.frete ? ' de ' + brl(p.frete) : '') : 'retirada') + (p.entrega_hora ? '' : ', sem hora') + '</i>' : '<b>Não achei o dia</b>' + (p.entrega_hora ? '<i>às ' + p.entrega_hora + '</i>' : ''), ['quando'], !p.entrega_dia) +
        parte(2, 'Já recebeu', '<b>' + (recebido ? brl(recebido) : 'Nada ainda') + '</b>', ['dinheiro'], false, conta ? [conta] : []) +
        (p.obs ? parte(2, 'Observação', '<i>' + esc(p.obs) + '</i>', [], false) : '') + '<div class="placar">' + (p.itens.length ? medidor(c, 'Sobra', true) : '') + '</div></div>' +
        '<div class="folha-acoes">' + (f ? '<button data-falta>' + f + '</button>' : '<button class="btn-cheio" data-segue data-muda>Está certo, salvar</button>') + '</div>';
    }
    // A pessoa abriu e mudou essa parte: as dúvidas dela já foram vistas.
    function visto(n) { var c = [['cliente'], ['produto', 'dinheiro'], ['quando', 'dinheiro']][n]; lido.duvidas = lido.duvidas.filter(function (d) { return c.indexOf(d.campo) < 0; }); }
    function escolher(i) {
      var x = lido.soltos[i], pode = s.itens.filter(function (it) { return L.linha(s, it, s.canais[cn], x.un); });
      var c2 = A.camada(A.topo(qtd(x.un) + ' ' + x.nome) + '<p class="sub">Qual produto do seu cardápio é esse?</p>' + pode.map(function (it) { return '<button class="op" data-e="' + s.itens.indexOf(it) + '"><span>' + esc(it.nome) + '</span><i class="seta"></i></button>'; }).join(''), 'escolher_produto');
      c2.onclick = function (e) {
        var b = e.target.closest('button'); if (e.target === c2 || (b && b.hasAttribute('data-fechar'))) return A.tirarCamada(c2);
        if (!b || !b.getAttribute('data-e')) return;
        var l = L.linha(s, s.itens[+b.getAttribute('data-e')], s.canais[cn], x.un, x.preco, x.de), ja = p.itens.filter(function (y) { return y.nome === l.nome; })[0];
        if (ja) { ja.vendas += l.vendas; ja.un += l.un; } else p.itens.push(l);
        lido.soltos.splice(i, 1); if (!lido.soltos.length) visto(1); A.tirarCamada(c2); desenhar();
      };
    }

    function salvar() {
      ler();
      var c = P.conta(p);
      if (A.erroEm(cam, !p.entrega_dia ? 'Falta o dia.' : (p.itens.some(function (l) { return !(l.vendas > 0); }) ? 'Tem produto com quantidade zero.' : (p.desconto < 0 || p.frete < 0 || recebido < 0 ? 'Valor não pode ser negativo.' : (p.desconto > c.bruto ? 'O desconto é maior que o pedido.' : (recebido > c.total + 0.009 ? 'O valor recebido é maior que o total.' : '')))))) return;
      // Produto sem código ganha um aqui, para o pedido continuar ligado a ele mesmo que o nome mude.
      var criou = false;
      p.itens.forEach(function (l) { var it = P.produto(s, l); if (it) { if (!it.id) { it.id = A.novoId('t'); criou = true; } l.item = it.id; } });
      if (criou) A.gravar();
      var cl = p.cliente_id && G.um('clientes', p.cliente_id);
      if (!cl) { cl = { id: G.novoId(), segmento: A.segmento(), nome: p.cliente_nome, telefone: tel, obs: '' }; p.cliente_id = cl.id; G.por('clientes', cl); }
      else if (tel !== cl.telefone) { cl.telefone = tel; G.por('clientes', cl); }
      if (novo && recebido > 0) p.pagamentos = [{ valor: recebido, dia: hoje() }];
      if (P.aberto(p)) p.situacao = P.andamento(p) >= 1 - 1e-9 ? 'pronto' : 'confirmado';
      G.por('pedidos', p); U.fez(novo ? 'pedido_novo' : 'pedido_editar', cam); if (lido && !lido.conversa) U.mais('foto:salvou'); A.tirarCamada(cam); if (salvou) salvou(); vista = 'pedidos'; diaVisto = ''; filtro = p.situacao === 'orcamento' ? 'orcamento' : 'abertos'; A.pintar();
      if (novo) camadaVer(p.id); else A.recado('Pedido salvo.');
    }
    function conferirItens() { return A.erroEm(cam, p.itens.some(function (l) { return !(l.vendas > 0); }) ? 'Diga a quantidade ou toque em - para tirar.' : (p.itens.some(function (l) { return !(l.preco >= 0); }) ? 'O preço não pode ser negativo.' : (p.itens.length > 60 ? 'Cabem até 60 produtos por pedido.' : ''))); }
    cam.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      function at(n) { return b.getAttribute(n); }
      if (at('data-fechar') !== null) {
        if (mexeu && !b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Descartar?'; return; }
        return A.tirarCamada(cam);
      }
      if (at('data-foto') !== null) return $('#p_foto', cam).click();
      if (at('data-colar') !== null) return telaColar(cam._texto);
      if (at('data-lertexto') !== null) return lerTexto($('[data-c=colado]', cam).value.trim());
      if (at('data-amao') !== null) { vez++; lido = null; k = 0; return desenhar(); }
      if (at('data-ver') !== null) { var im = $('img', b).src, v2 = A.camada(A.topo('Imagem') + '<img class="inteira" src="' + im + '" alt="Imagem enviada">', 'imagem'); v2.onclick = function (e) { if (e.target === v2 || e.target.closest('[data-fechar]')) A.tirarCamada(v2); }; return; }
      if (at('data-falta') !== null) { var al = $('.solto', cam) || $('.falta', cam); if (al) al.scrollIntoView({ block: 'center' }); return; }
      if (at('data-parte') !== null) { k = +at('data-parte'); if (!lido.conversa) U.mais('foto:mudou_' + ['cliente', 'produto', 'entrega'][k]); return desenhar(); }
      if (at('data-escolhe') !== null) return escolher(+at('data-escolhe'));
      if (at('data-fora') !== null) { lido.soltos.splice(+at('data-fora'), 1); if (!lido.soltos.length) visto(1); return desenhar(); }
      if (at('data-confere') !== null) { ler(); if (k === 1 && conferirItens()) return; visto(k); k = 3; return desenhar(); }
      if (at('data-volta') !== null) { ler(); k--; return desenhar(); }
      if (at('data-cli')) { var x = G.um('clientes', at('data-cli')); p.cliente_id = x.id; p.cliente_nome = x.nome; tel = x.telefone; mexeu = true; if (lido) visto(0); k = lido ? 3 : 1; return desenhar(); }
      if (at('data-canal') !== null) {
        cn = +at('data-canal'); p.canal = s.canais[cn].nome; mexeu = true;
        // Trocou a forma de venda: taxa, custo e preço certo se refazem. Preço combinado à mão fica.
        p.itens = p.itens.map(function (l) { var it = P.produto(s, l), n = it && P.linha(s, it, s.canais[cn], l.vendas); if (!n) return l; n.feito = l.feito; if (l.preco !== l.certo) n.preco = l.preco; return n; });
        var rol = $('.canais-vista', cam).scrollLeft; desenhar(); $('.canais-vista', cam).scrollLeft = rol; return;
      }
      if (at('data-mais') !== null || at('data-menos') !== null) {
        var it = s.itens[+(at('data-mais') !== null ? at('data-mais') : at('data-menos'))], l = linhaDe(it), v = l ? l.vendas : 0;
        por(it, at('data-mais') !== null ? Math.floor(v + 1) : Math.ceil(v - 1)); pintarProdutos(); return contas();
      }
      if (at('data-tiral') !== null) { p.itens.splice(+at('data-tiral'), 1); mexeu = true; pintarProdutos(); return contas(); }
      if (at('data-pdia')) { $('#p_dia', cam).value = at('data-pdia'); mexeu = true; ler(); return marcar(); }
      if (at('data-modo')) { p.modo = at('data-modo'); mexeu = true; ler(); marcar(); return contas(); }
      if (at('data-sinal')) { ler(); recebido = P.cent(P.conta(p).total * +at('data-sinal')); $('#p_rec', cam).value = recebido ? A.dfmt(recebido) : ''; return marcar(); }
      if (at('data-segue') !== null) {
        if (k === 0) { if (!p.cliente_nome) return; k = 1; return desenhar(); }
        if (k === 1) { if (conferirItens()) return; k = 2; return desenhar(); }
        salvar();
      }
    };
    desenhar();
  }

  // ---------- ver o pedido ----------
  function telefone(t) { t = String(t || ''); return t.length === 11 ? '(' + t.slice(0, 2) + ') ' + t.slice(2, 7) + '-' + t.slice(7) : (t.length === 10 ? '(' + t.slice(0, 2) + ') ' + t.slice(2, 6) + '-' + t.slice(6) : t); }
  function mensagem(p) {
    var c = P.conta(p), l = [p.situacao === 'pronto' ? 'Oi, ' + p.cliente_nome + '! O seu pedido está pronto:' : 'Oi, ' + p.cliente_nome + '! O seu ' + ({ orcamento: 'orçamento:', cancelado: 'pedido foi cancelado:' }[p.situacao] || 'pedido:')];
    if (A.loja()) l.unshift('*' + A.loja() + '*');
    p.itens.forEach(function (x) { l.push(qtd(x.un) + ' ' + x.nome + ': ' + brl(x.preco * x.vendas)); });
    if (c.desconto > 0) l.push('Desconto: ' + brl(c.desconto));
    if (c.frete > 0) l.push('Taxa de entrega: ' + brl(c.frete));
    l.push((p.modo === 'entrega' ? 'Entrega: ' : 'Retirada: ') + semanaDe(p.entrega_dia) + ', ' + ddmm(p.entrega_dia) + (p.entrega_hora ? ', às ' + p.entrega_hora : ''));
    l.push('Total: ' + brl(c.total));
    if (c.pago > 0) l.push('Recebido: ' + brl(c.pago));
    if (c.pago > 0 && p.situacao !== 'cancelado') l.push(c.falta > 0 ? 'Falta: ' + brl(c.falta) : 'Está tudo pago.');      // cancelado não cobra
    return l.join('\n');
  }
  function linkZap(p, texto) {
    var cl = p.cliente_id && G.um('clientes', p.cliente_id), t = cl ? cl.telefone : '';
    return 'https://wa.me/' + (t.length >= 10 ? (t.length <= 11 ? '55' + t : t) : '') + '?text=' + encodeURIComponent(texto || mensagem(p));
  }
  // O mesmo pedido em imagem, com o nome da loja. O link do WhatsApp só leva texto: a imagem vai pelo compartilhar do celular.
  var INTEIRO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function recibo(p) {
    var c = P.conta(p), d = p.entrega_dia.split('-'), extras = [];
    if (c.desconto > 0) extras.push(['Desconto', '- ' + brl(c.desconto)]);
    if (c.frete > 0) extras.push(['Taxa de entrega', brl(c.frete)]);
    return {
      cor: A.seg().cor, loja: A.loja(), selo: { orcamento: 'Orçamento', pronto: 'Pedido pronto', entregue: 'Pedido entregue', cancelado: 'Pedido cancelado' }[p.situacao] || 'Pedido', cliente: p.cliente_nome,
      quando: (p.modo === 'entrega' ? 'Entrega: ' : 'Retirada: ') + INTEIRO[new Date(+d[0], +d[1] - 1, +d[2]).getDay()] + ', ' + ddmm(p.entrega_dia) + (p.entrega_hora ? ', às ' + p.entrega_hora : ''),
      itens: p.itens.map(function (x) { return [qtd(x.un) + ' ' + x.nome, brl(x.preco * x.vendas)]; }), extras: extras, total: brl(c.total),
      conta: c.pago > 0 && (c.falta > 0 || p.situacao === 'cancelado') ? [['Recebido', brl(c.pago)]] : [],
      fim: c.pago > 0 && p.situacao !== 'cancelado' ? (c.falta > 0 ? ['Falta ' + brl(c.falta), 'falta'] : ['Está tudo pago', 'ok']) : null
    };
  }
  function camadaImagem(p) {
    var tela = MGRecibo.desenhar(recibo(p)), nome = 'pedido-' + (A.semAcento(p.cliente_nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cliente') + '.png', arq = MGRecibo.arquivo(tela, nome), pode = MGRecibo.podeMandar(arq), foto = tela.toDataURL('image/png');
    var cam = A.camada(A.topo('Imagem do pedido') + (A.loja() ? '' : '<div class="aviso">Falta o nome da loja. Ponha em Ajustes, em "Sua loja", e ele aparece aqui.</div>') +
      (pode ? '<button class="btn zap" data-mandaimg>Mandar imagem</button><p class="sub">Escolha o WhatsApp e depois o contato.</p>'
        : '<a class="btn zap" data-baixaimg href="' + foto + '" download="' + nome + '">Baixar imagem</a><p class="sub">No celular, segure o dedo na imagem para salvar ou mandar.</p>') +
      '<img class="inteira recibo" src="' + foto + '" alt="' + esc('Pedido em imagem: ' + p.cliente_nome + ', ' + brl(P.conta(p).total)) + '">', 'pedido_imagem');
    cam.onclick = function (e) {
      var b = e.target.closest('button');
      if (e.target === cam || (b && b.hasAttribute('data-fechar'))) return A.tirarCamada(cam);
      if (b && b.hasAttribute('data-mandaimg')) navigator.share({ files: [arq] }).catch(function (x) {
        if (x && x.name === 'AbortError') return;      // fechou o compartilhar sem mandar
        A.recado('Não deu para abrir a tela de compartilhar. Segure o dedo na imagem para salvar ou mandar.');
      });
    };
  }
  // "Achou caro?": a resposta pronta para o orçamento, com a conta já feita. A sobra aparece só aqui, nunca na mensagem.
  var CARO = [['caro', 'Achou caro'], ['valor', 'Só tem um valor'], ['desconto', 'Quer desconto'], ['sumiu', 'Sumiu']];
  function camadaResposta(id, mudou) {
    var caso = 'caro', pct = 0.05, tem = 0, cam = A.camada(A.topo('O que responder?') + '<div class="sub-abas casos">' + CARO.map(function (c) { return '<button data-resp="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div><div data-meio></div>' +
      '<label for="r_txt">Mensagem <small>mude o que quiser</small></label><textarea id="r_txt" class="escrito" rows="5" maxlength="1000"></textarea><a class="btn zap manda-r" target="_blank" rel="noopener">Mandar no WhatsApp</a><div data-pe></div>', 'resposta');
    function atual() { return G.um('pedidos', id); }
    function link() { $('.manda-r', cam).href = linkZap(atual(), $('#r_txt', cam).value.trim() || ' '); }
    function texto(s) { $('#r_txt', cam).value = s; link(); }
    function meio() {
      var p = atual(), c = P.conta(p);
      $('[data-meio]', cam).innerHTML = caso === 'valor' ? '<label for="r_tem">Quanto a pessoa quer gastar? (R$)</label><input type="text" inputmode="decimal" id="r_tem" autocomplete="off" placeholder="0,00" value="' + (tem ? A.dfmt(tem) : '') + '"><div data-conta></div>'
        : (caso === 'desconto' ? '<p class="rotulo">Quanto de desconto?</p><div class="sub-abas">' + [0, 0.05, 0.1, 0.15].map(function (d) { return '<button data-pct="' + d + '" aria-pressed="' + (d === pct) + '" class="' + (d === pct ? 'on' : '') + '">' + (d ? d * 100 + '%' : 'Nenhum') + '</button>'; }).join('') + '</div><div data-conta></div>'
          : (caso === 'sumiu' ? '<p class="sub">O orçamento é para ' + esc(quando(p)) + '.</p>' : '<p class="sub">Mostre o que está incluído e descubra quanto a pessoa quer gastar.</p>'));
      $$('[data-resp]', cam).forEach(function (b) { var s = b.getAttribute('data-resp') === caso; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
      conta(c);
    }
    function conta() {
      var p = atual(), c = P.conta(p), onde = $('[data-conta]', cam), pe = $('[data-pe]', cam), r, d; pe.innerHTML = '';
      if (caso === 'caro') return texto(Resp.caro(p));
      if (caso === 'sumiu') return texto(Resp.sumiu(p, hoje()));
      if (caso === 'desconto') {
        d = Resp.comDesconto(p, pct);
        onde.innerHTML = '<p class="so-voce">Só você vê</p>' + medidor(d.depois, 'Sobra' + (pct ? ' com o desconto' : ' hoje')) + (pct ? '<p class="sub">Tira ' + brl(d.tira) + ' da sua sobra, que era ' + brl(d.antes.sobra) + '.</p>' : (c.folga > 0 ? '<p class="sub">Dá para tirar até ' + brl(c.folga) + ' e ficar na sua meta.</p>' : '<p class="sub">Qualquer desconto sai da sua sobra.</p>'));
        if (pct) pe.innerHTML = '<button class="btn-linha" data-aplica data-muda>Pôr o desconto no orçamento</button>';
        return texto(Resp.desconto(p, pct));
      }
      if (!(tem > 0)) { onde.innerHTML = '<p class="sub">Digite o valor e o app diz quanto cabe.</p>'; return texto(Resp.caro(p)); }
      r = Resp.caber(p, tem);
      onde.innerHTML = '<p class="so-voce">Só você vê</p>' + (!r ? '<div class="nota-olha">Não cabe nesse valor: o pedido é ' + brl(c.total) + ' e não dá para fazer menos.</div>' : (r.igual ? '<div class="nota-ok">Cabe o pedido inteiro.</div>'
        : '<div class="card ver-i">' + r.p.itens.map(function (l) { return '<div class="par"><span>' + esc(l.nome) + '</span><b>' + qtd(l.un) + '</b></div>'; }).join('') + '<div class="par forte"><span>Fica</span><b>' + brl(r.total) + '</b></div><div class="par"><span>Sobra para você</span><b>' + brl(P.conta(r.p).sobra) + '</b></div></div><p class="sub">Cada unidade continua no mesmo preço.</p>'));
      if (r && !r.igual) pe.innerHTML = '<button class="btn-linha" data-aplica data-muda>Mudar o orçamento para isso</button>';
      texto(Resp.tenho(p, tem));
    }
    cam.addEventListener('input', function (e) {
      if (e.target.id === 'r_txt') return link();
      if (e.target.id === 'r_tem') { tem = A.num(e.target.value) || 0; conta(); }
    });
    cam.onclick = function (e) {
      var b = e.target.closest('button'), p = atual();
      if (e.target === cam || !p || (b && b.hasAttribute('data-fechar'))) return A.tirarCamada(cam);
      if (!b) return;
      if (b.hasAttribute('data-resp')) { caso = b.getAttribute('data-resp'); meio(); if (caso === 'valor' && !tem) $('#r_tem', cam).focus(); return; }
      if (b.hasAttribute('data-pct')) { pct = +b.getAttribute('data-pct'); return meio(); }
      if (b.hasAttribute('data-aplica')) {
        var q = caso === 'desconto' ? Resp.comDesconto(p, pct).p : Resp.caber(p, tem).p;
        G.por('pedidos', q); A.tirarCamada(cam); mudou(); A.recado('Orçamento mudado: agora é ' + brl(P.conta(q).total) + '.');
      }
    };
    meio();
  }
  function camadaVer(id) {
    var cam = A.camada('', 'pedido');
    function desenhar() {
      var p = G.um('pedidos', id); if (!p) return A.tirarCamada(cam);
      var c = P.conta(p), ab = P.aberto(p) || p.situacao === 'entregue', rol = $('.folha-in', cam).scrollTop;
      $('.folha-in', cam).innerHTML = A.topo(p.cliente_nome) + '<p class="sub ver-q">' + esc(grande(quando(p))) + ', ' + (p.modo === 'entrega' ? 'entrega' : 'retirada') + (p.canal ? '. ' + esc(p.canal) : '') + (P.atrasado(p, hoje()) ? ' ' + selo('n-perde', 'Atrasado', '!') : '') + '</p>' +
        (ab ? '<div class="etapas" role="group" aria-label="Situação do pedido">' + ['confirmado', 'pronto', 'entregue'].map(function (x) { return '<button data-situ="' + x + '" data-muda class="s-' + x + (p.situacao === x ? ' on' : '') + '" aria-pressed="' + (p.situacao === x) + '">' + SITU[x] + '</button>'; }).join('') + '</div>'
          : '<div class="aviso">' + (p.situacao === 'orcamento' ? 'É um orçamento: ainda não entra na produção.' : 'Pedido cancelado.') + '</div><button class="btn-cheio btn-linha" data-situ="confirmado" data-muda>' + (p.situacao === 'orcamento' ? 'Confirmou! Virar pedido' : 'Reabrir o pedido') + '</button>' + (p.situacao === 'orcamento' ? '<button class="btn-linha" data-caro>Achou caro? Veja o que responder</button>' : '')) +
        '<div class="card ver-i">' + p.itens.map(function (l) {
          return '<div class="par"><span>' + qtd(l.un) + ' ' + esc(l.nome) + '<small class="cinza">' + (p.situacao === 'confirmado' ? qtd(l.feito) + ' de ' + qtd(l.un) + ' feitos' : brl(l.preco) + (l.un !== l.vendas ? ' por ' + qtd(l.un / l.vendas) : ' cada')) + '</small></span><b>' + brl(l.preco * l.vendas) + '</b></div>';
        }).join('') + (c.desconto ? '<div class="par"><span>Desconto</span><b>- ' + brl(c.desconto) + '</b></div>' : '') + (c.frete ? '<div class="par"><span>Entrega</span><b>' + brl(c.frete) + '</b></div>' : '') +
        '<div class="par forte"><span>Total</span><b>' + brl(c.total) + '</b></div>' + (p.obs ? '<p class="sub obs">' + esc(p.obs) + '</p>' : '') + '</div>' +
        medidor(c, 'Sobra neste pedido') +
        '<details' + (aberto.conta ? ' open' : '') + ' data-abre="conta"><summary>Ver a conta</summary><div class="par"><span>Produtos' + (c.desconto ? ' já com desconto' : '') + '</span><b>' + brl(c.vendido) + '</b></div><div class="par"><span>Ingredientes, gás e embalagem</span><b>- ' + brl(c.custo - c.mao) + '</b></div><div class="par"><span>A sua hora</span><b>- ' + brl(c.mao) + '</b></div>' +
        (c.taxas ? '<div class="par"><span>Taxas e imposto</span><b>- ' + brl(c.taxas) + '</b></div>' : '') + '<div class="par forte"><span>Sobra</span><b>' + brl(c.sobra) + '</b></div>' + (c.frete ? '<p class="sub">A entrega cobre quem leva: não entra na sobra.</p>' : '') + '</details>' +
        (p.situacao === 'cancelado' ? '' : '<div class="card rec"><div class="par forte"><span>' + (c.falta > 0 ? 'Falta receber' : 'Tudo recebido') + '</span><b class="' + (c.falta > 0 ? 'deve' : 'quite') + '">' + brl(Math.max(0, c.falta)) + '</b></div>' + p.pagamentos.map(function (x, i) {
          return '<div class="par"><span>Recebido em ' + ddmm(x.dia) + '</span><b>' + brl(x.valor) + ' <button class="link" data-despaga="' + i + '" data-muda>tirar</button></b></div>';
        }).join('') + (c.falta > 0 ? '<div class="recebi"><input type="text" inputmode="decimal" data-c="valor" aria-label="Valor recebido" value="' + A.dfmt(c.falta) + '"><button class="btn-cheio" data-recebi data-muda>Recebi</button></div>' : '') + '</div>') +
        '<div class="zaps"><b>Mandar no WhatsApp</b><button class="btn zap" data-imagem>Imagem</button><a class="btn zap" href="' + esc(linkZap(p)) + '" target="_blank" rel="noopener">Texto</a></div>' +
        '<div class="folha-acoes tres-b"><button class="btn-perigo" data-exclui data-muda>Excluir</button>' + (p.situacao === 'cancelado' ? '' : '<button data-situ="cancelado" data-muda>Cancelar pedido</button>') + '<button class="btn-cheio" data-edita data-muda>Editar</button></div>';
      $('.folha-in', cam).scrollTop = rol;
    }
    function salva(q) { G.por('pedidos', q); desenhar(); A.pintar(); }
    cam.addEventListener('toggle', function (e) { if (e.target.getAttribute('data-abre')) aberto[e.target.getAttribute('data-abre')] = e.target.open; }, true);
    cam.onclick = function (e) {
      if (e.target === cam) return A.tirarCamada(cam);
      var b = e.target.closest('button'), p = G.um('pedidos', id); if (!b || !p) return;
      var st = b.getAttribute('data-situ');
      if (b.hasAttribute('data-fechar')) return A.tirarCamada(cam);
      if (st === 'cancelado' && !b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Cancelar mesmo?'; return; }
      if (st && st !== p.situacao) {
        salva(P.mudar(p, st)); var f = P.conta(p).falta;
        A.recado(st === 'entregue' ? 'Entregue!' + (f > 0 ? ' Ainda falta receber ' + brl(f) + '.' : '') : (st === 'pronto' ? 'Pronto! Que tal avisar no WhatsApp?' : (st === 'cancelado' ? 'Pedido cancelado.' : 'Pedido a fazer.'))); return;
      }
      if (b.hasAttribute('data-recebi')) {
        var v = P.cent(A.num($('[data-c=valor]', cam).value)), falta = P.conta(p).falta;
        if (!(v > 0) || v > falta + 0.009) { A.recado(v > 0 ? 'É mais do que falta receber.' : 'Digite o valor recebido.'); return; }
        if (p.pagamentos.length >= 60) { A.recado('Cabem até 60 recebimentos por pedido.'); return; }
        p.pagamentos.push({ valor: v, dia: hoje() }); return salva(p);
      }
      if (b.hasAttribute('data-despaga')) { p.pagamentos.splice(+b.getAttribute('data-despaga'), 1); return salva(p); }
      if (b.hasAttribute('data-imagem')) return camadaImagem(p);
      if (b.hasAttribute('data-caro')) return camadaResposta(id, function () { desenhar(); A.pintar(); });
      if (b.hasAttribute('data-edita')) { A.tirarCamada(cam); return camadaPedido(p, false); }
      if (b.hasAttribute('data-exclui')) {
        if (!b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Toque de novo'; return; }
        G.tirar('pedidos', id); A.tirarCamada(cam); A.pintar(); A.recado('Pedido excluído.');
      }
    };
    desenhar();
  }

  // ---------- clientes ----------
  function resumoDe(c) {
    var l = pedidos().filter(function (p) { return p.cliente_id === c.id; }), v = l.filter(function (p) { return p.situacao !== 'orcamento' && p.situacao !== 'cancelado'; });
    return { todos: l.sort(P.ordem).reverse(), n: v.length, s: P.somar(v) };
  }
  function telaClientes() {
    var l = clientes();
    $('#tela').innerHTML = '<h1>Clientes</h1>' + abas2() + (l.length > 6 ? '<input type="text" id="cl-busca" placeholder="Buscar" aria-label="Buscar cliente" autocomplete="off">' : '') + '<div id="cl-lista"></div><button class="btn-cheio mais" data-novo-cli data-muda>+ Novo cliente</button>';
    var campo = $('#cl-busca');
    function pintar() {
      var b = A.semAcento(campo && campo.value);
      $('#cl-lista').innerHTML = l.filter(function (c) { return !b || A.semAcento(c.nome).indexOf(b) >= 0 || (b.replace(/\D/g, '') && c.telefone.indexOf(b.replace(/\D/g, '')) >= 0); }).map(function (c) {
        var r = resumoDe(c);
        return '<button class="card ped cli" data-vercli="' + c.id + '"><span class="ped-1"><span class="ped-m"><b>' + esc(c.nome) + '</b><small>' + (r.n ? plural(r.n, 'pedido', 'pedidos') + ', ' + brl(r.s.total) : 'nenhum pedido ainda') + '</small></span><span class="ped-d">' +
          (r.n ? '<b>sobra ' + brl(r.s.sobra) + '</b>' : '') + (r.s.falta > 0 ? '<small class="deve">falta ' + brl(r.s.falta) + '</small>' : '') + '</span></span></button>';
      }).join('') || '<div class="card vazio">' + (b ? 'Ninguém com esse nome.' : 'Os clientes entram sozinhos quando você anota um pedido.') + '</div>';
    }
    if (campo) campo.oninput = pintar;
    pintar();
  }
  function camadaCliente(id) {
    var c = id ? G.um('clientes', id) : { id: G.novoId(), segmento: A.segmento(), nome: '', telefone: '', obs: '' }, r = id ? resumoDe(c) : null, h = hoje(), cam;
    cam = A.camada(A.topo(id ? c.nome : 'Novo cliente') + '<label for="cl_nome">Nome</label><input type="text" id="cl_nome" maxlength="80" autocomplete="off" value="' + esc(c.nome) + '"><label for="cl_tel">WhatsApp com DDD</label><input type="tel" id="cl_tel" maxlength="20" autocomplete="off" value="' + esc(telefone(c.telefone)) + '">' +
      '<label for="cl_obs">Observação <small>do que gosta, alergia, endereço</small></label><input type="text" id="cl_obs" maxlength="500" autocomplete="off" value="' + esc(c.obs) + '">' +
      (r && r.n ? medidor(r.s, 'Sobra com ' + c.nome + ' em 12 meses') : '') + (r && r.todos.length ? '<h2>Pedidos</h2>' + r.todos.slice(0, 30).map(function (p) { return '<p class="cli-d">' + esc(grande(nomeDia(p.entrega_dia))) + '</p>' + cartao(p, h); }).join('') : '') +
      (id ? '<button class="btn-linha" data-pede data-muda>Novo pedido para ' + esc(c.nome) + '</button>' : '') +
      '<div class="folha-acoes">' + (id ? '<button class="btn-perigo" data-exclui data-muda>Excluir</button>' : '') + '<button class="btn-cheio" data-salvacli data-muda>Salvar</button></div>', id ? 'cliente' : 'cliente_novo');
    cam.onclick = function (e) {
      if (e.target === cam) return A.tirarCamada(cam);
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-fechar')) return A.tirarCamada(cam);
      if (b.getAttribute('data-ped')) { A.tirarCamada(cam); return camadaVer(b.getAttribute('data-ped')); }
      if (b.hasAttribute('data-pede')) { A.tirarCamada(cam); return camadaPedido(novoPara(c), true); }
      if (b.hasAttribute('data-exclui')) {
        if (!b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Os pedidos ficam. Toque de novo'; return; }
        G.tirar('clientes', id); A.tirarCamada(cam); A.pintar(); A.recado('Cliente excluído. Os pedidos ficam só com o nome.'); return;
      }
      if (b.hasAttribute('data-salvacli')) {
        var nome = A.maiuscula($('#cl_nome', cam).value), t = $('#cl_tel', cam).value.replace(/\D/g, '');
        if (A.erroEm(cam, !nome ? 'Falta o nome.' : (t && (t.length < 10 || t.length > 15) ? 'Confira o WhatsApp: DDD e número.' : (clientes().some(function (x) { return x.id !== c.id && A.semAcento(x.nome) === A.semAcento(nome); }) ? 'Já existe um cliente com esse nome.' : '')))) return;
        var mudouNome = id && nome !== c.nome; c.nome = nome; c.telefone = t; c.obs = $('#cl_obs', cam).value.trim(); G.por('clientes', c);
        if (mudouNome) resumoDe(c).todos.forEach(function (p) { p = G.um('pedidos', p.id); p.cliente_nome = nome; G.por('pedidos', p); });
        U.fez(id ? 'cliente' : 'cliente_novo', cam); A.tirarCamada(cam); A.pintar(); A.recado(nome + ' está salvo.');
      }
    };
  }
  function novoPara(c) {
    var s = A.seg();
    return { id: G.novoId(), segmento: A.segmento(), cliente_id: c.id, cliente_nome: c.nome, situacao: 'confirmado', entrega_dia: '', entrega_hora: '', modo: 'retirada', canal: s.canais[A.canalVisto()].nome, itens: [], pagamentos: [], desconto: 0, frete: 0, obs: '' };
  }

  // ---------- produção ----------
  var PRAZOS = [['0', 'Hoje'], ['1', 'Até amanhã'], ['7', '7 dias'], ['tudo', 'Tudo']];
  function noPrazo() { var h = hoje(); return pedidos().filter(function (p) { return P.aberto(p) && (prazo === 'tudo' || p.entrega_dia <= P.somaDias(h, +prazo)); }); }
  function telaProducao() {
    var s = A.seg(), h = hoje(), l = P.producao(s, noPrazo()), feito = P.pronto(l), rec = l.reduce(function (t, x) { return t + x.receitas; }, 0), min = l.reduce(function (t, x) { return t + x.minutos; }, 0), mat = P.materiais(s, l);
    var html = '<h1>Produção</h1><div class="canais-vista">' + PRAZOS.map(function (f) { return '<button data-prazo="' + f[0] + '" class="' + (f[0] === prazo ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div>';
    if (!l.length) { $('#tela').innerHTML = html + '<div class="card comeco"><b>Nada para produzir' + (prazo === 'tudo' ? '' : ' nesse prazo') + '</b><p>Os pedidos confirmados aparecem aqui somados por produto, com as receitas que faltam.</p></div>'; return; }
    html += '<div class="card rosca-c"><div class="rosca" role="img" aria-label="' + pct(feito) + ' pronto" style="--v:' + largura(feito) + '%"><b>' + pct(feito) + '</b><small>pronto</small></div><div>' +
      (rec ? '<b class="falta-n">' + plural(rec, 'receita', 'receitas') + '</b><span>por fazer' + (min ? ', ' + tempo(min) + ' de trabalho' : '') + '</span>' : '<b class="falta-n quite">Tudo feito</b><span>Agora é entregar.</span>') + '</div></div>';
    l.slice().sort(function (a, b) { return (a.receitas ? 0 : 1) - (b.receitas ? 0 : 1); }).forEach(function (x) {
      var pr = x.quem.filter(function (q) { return q.feito < q.un; })[0] || x.quem[0], at = x.receitas && P.atrasado(pr.pedido, h), k = esc(x.chave);
      html += '<div class="card prod' + (at ? ' s-atrasado' : (x.receitas ? ' s-confirmado' : ' s-pronto')) + '"><div class="linha-preco"><div><b>' + esc(x.nome) + '</b><span>' + (x.receitas ? 'primeiro para ' + esc(pr.pedido.cliente_nome) + ', ' + esc(quando(pr.pedido)) : 'para ' + plural(x.quem.length, 'pedido', 'pedidos')) + '</span></div>' +
        '<div class="preco">' + (x.receitas ? x.receitas + '<small class="cinza">' + (x.receitas === 1 ? 'receita' : 'receitas') + '</small>' : selo('n-meta', 'Feito', '✓')) + '</div></div>' + (at ? '<p class="ped-2">' + selo('n-perde', 'Atrasado', '!') + '</p>' : '') + fio(x.un ? x.feito / x.un : 0, 'grosso') +
        '<div class="tres-n"><span><b>' + qtd(x.un) + '</b>pedidas</span><span><b>' + qtd(x.feito) + '</b>feitas</span><span class="' + (x.falta ? 'deve' : 'quite') + '"><b>' + qtd(x.falta) + '</b>faltam</span></div>' +
        (x.sobram ? '<p class="sub sobram">Cada receita rende ' + qtd(x.rende) + ': vão sobrar ' + qtd(x.sobram) + '.</p>' : '') +
        '<div class="fazer"><button data-fez="' + k + '" data-q="-' + x.rende + '" data-muda' + (x.feito ? '' : ' disabled') + ' aria-label="Desfazer 1 receita">-</button><button class="btn-cheio" data-fez="' + k + '" data-q="' + x.rende + '" data-muda' + (x.receitas ? '' : ' disabled') + '>+ 1 receita feita</button><button data-fez="' + k + '" data-q="' + x.un + '" data-muda' + (x.receitas ? '' : ' disabled') + '>Tudo feito</button></div>' +
        '<details data-abre="q' + k + '"' + (aberto['q' + x.chave] ? ' open' : '') + '><summary>Para quem</summary>' + x.quem.map(function (q) { return '<div class="par"><span>' + esc(q.pedido.cliente_nome) + '<small class="cinza">' + esc(quando(q.pedido)) + '</small></span><b>' + qtd(q.feito) + ' de ' + qtd(q.un) + '</b></div>'; }).join('') + '</details></div>';
    });
    function bloco(id, titulo, corpo) { return '<details class="card bloco" data-abre="' + id + '"' + (aberto[id] === false ? '' : ' open') + '><summary>' + titulo + '</summary>' + corpo + '</details>'; }
    if (mat.preparos.length) html += bloco('massas', 'Massas e recheios para fazer', mat.preparos.map(function (x) { return '<div class="par"><span>' + esc(x.nome) + '</span><b>' + (x.medida === 'receita' ? qtd(x.qtd) + (x.qtd > 1 ? ' receitas' : ' receita') : medida(x.qtd, x.medida)) + '</b></div>'; }).join(''));
    if (mat.insumos.length) html += bloco('ingred', 'Ingredientes para o que falta', mat.insumos.map(function (x) {
      return '<div class="par"><span>' + esc(x.nome) + '</span><b>' + medida(x.usa, x.medida) + (x.emb && x.compra ? '<small class="cinza">' + x.emb + ' ' + (x.emb > 1 ? 'x ' : '') + esc(x.compra) + '</small>' : '') + '</b></div>';
    }).join(''));
    html += bloco('rank', 'Quanto cada produto deixa', ranking(l));
    $('#tela').innerHTML = html;
  }

  // Do que mais deixa para o que menos deixa.
  function ranking(l) {
    var rank = l.slice().sort(function (a, b) { return b.sobra - a.sobra; }), maior = Math.max(rank[0].sobra, 0.01);
    return rank.map(function (x) {
      return '<div class="rank"><span><b>' + esc(x.nome) + '</b><b>' + brl(x.sobra) + '</b></span><div class="fio rk"><i style="width:' + largura(x.sobra / maior) + '%"></i></div><small>' + qtd(x.un) + fala().un + ', vendeu ' + brl(x.vendido) + ' ' + seloMargem(x) + '</small></div>';
    }).join('');
  }

  // ---------- caixa do mês ----------
  function nomeMes(m) { return MESES[+m.slice(5) - 1] + (m.slice(0, 4) === hoje().slice(0, 4) ? '' : ' de ' + m.slice(0, 4)); }
  function curto(v) { return Math.abs(v) >= 9999.5 ? qtd(Math.round(v / 100) / 10) + ' mil' : Math.round(v).toLocaleString('pt-BR'); }
  function telaCaixa(abas) {
    var w = fala(), s = A.seg(), todos = pedidos(), agora = P.mesDe(hoje()), m = mesVisto || agora, html = '<h1>Caixa do mês</h1>' + (abas || abas2());
    if (!todos.some(P.vale)) { $('#tela').innerHTML = html + '<div class="card comeco"><b>O caixa se monta sozinho</b><p>' + w.anote + ' Aqui você vê o que vendeu, o que entrou e quanto ficou com você.</p></div>'; return; }
    var ms = P.meses(todos, P.somaMeses(agora, -4), P.somaMeses(agora, 1)), topo = Math.max.apply(null, ms.map(function (x) { return x.conta.sobra; }).concat(0.01)), c = P.caixa(s, todos, m), t = c.partes, nome = nomeMes(m);
    html += '<div class="card"><p class="sub meses-t">Sobra de cada mês, em R$. Toque para ver.</p><div class="meses">' + ms.map(function (x) {
      var v = x.conta;
      return '<button data-mes="' + x.mes + '" class="' + (x.mes === m ? 'on' : '') + (v.sobra < -0.005 ? ' mal' : '') + '" aria-pressed="' + (x.mes === m) + '" aria-label="' + esc(nomeMes(x.mes) + ': ' + (v.quantos ? 'sobra ' + brl(v.sobra) + ' em ' + plural(v.quantos, w.um, w.varios) : 'sem ' + w.varios)) + '"><b>' + (v.quantos ? curto(v.sobra) : '') + '</b><span><i style="height:' + (v.quantos ? Math.max(4, largura(v.sobra / topo)) : 0) + '%"></i></span><small>' + (x.mes === agora ? 'agora' : MESES[+x.mes.slice(5) - 1].slice(0, 3)) + '</small></button>';
    }).join('') + '</div></div>';
    if (c.quantos) {
      html += medidor(c, 'Sobra de ' + nome);
      var partes = [['ingr', w.gasto, t.ingredientes], ['taxa', w.taxas, t.taxas], ['hora', 'A sua hora', t.hora], ['sobra', 'Sobra', t.sobra]], cheio = partes.reduce(function (x, p) { return x + Math.max(0, p[2]); }, 0) || 1;
      html += '<div class="card"><h2 class="sem-topo">Para onde foi o dinheiro</h2><p class="sub">' + plural(c.quantos, w.um, w.varios) + ', ' + (c.entregues === c.quantos ? (c.quantos === 1 ? w.feito : 'todos ' + w.feitos) : (c.entregues ? c.entregues + ' já ' + (c.entregues === 1 ? w.feito : w.feitos) : w.afazer)) + '. Vendido: <b>' + brl(c.vendido) + '</b></p>' +
        '<div class="partes" aria-hidden="true">' + partes.map(function (p) { return p[2] > 0.005 ? '<i class="p-' + p[0] + '" style="flex-grow:' + Math.round(p[2] / cheio * 10000) + '"></i>' : ''; }).join('') + '</div>' +
        partes.filter(function (p) { return p[0] !== 'taxa' || p[2] > 0.005; }).map(function (p) {
          return '<div class="par"><span class="cor"><i class="p-' + p[0] + '"></i>' + p[1] + '</span><b>' + brl(p[2]) + '<small class="cinza">' + (c.vendido > 0 ? pct(p[2] / c.vendido) : '') + '</small></b></div>';
        }).join('') + '<div class="com-voce"><span>Fica com você<small>a sua hora e a sobra' + (c.falta > 0 ? ', quando receber tudo' : '') + '</small></span><b>' + brl(c.voce) + '</b></div></div>';
      if (c.perdeu > 0.99) html += '<div class="card dica"><b>' + brl(c.perdeu) + ' a menos na sua sobra</b><p>É o que os descontos e os preços abaixo do certo tiraram em ' + esc(nome) + '. ' + esc(c.produtos.slice().sort(function (a, b) { return b.perdeu - a.perdeu; })[0].nome) + ' foi o que mais pesou.</p></div>';
    } else html += '<div class="card vazio">' + w.nenhum + esc(nome) + '.</div>';
    html += '<div class="card"><h2 class="sem-topo">O dinheiro que entrou</h2><div class="par"><span>Recebido em ' + esc(nome) + '</span><b class="quite">' + brl(c.recebido) + '</b></div>' +
      '<div class="par"><span>Falta receber dos ' + w.varios + ' do mês</span><b class="' + (c.falta > 0 ? 'deve' : 'quite') + '">' + brl(c.falta) + '</b></div>' +
      (c.faltaAntes > 0 ? '<div class="par"><span>Falta receber de meses anteriores</span><b class="deve">' + brl(c.faltaAntes) + '</b></div>' : '') +
      (c.falta + c.faltaAntes > 0 ? '<button class="btn-linha" ' + w.ver + '>Ver quem falta pagar</button>' : '') + '</div>';
    if (c.produtos.length) html += '<div class="card"><h2 class="sem-topo">Quanto cada ' + w.cada + ' deixou</h2>' + ranking(c.produtos) + '</div>';
    if (m === agora) html += A.noCaixa();
    $('#tela').innerHTML = html + '<p class="sub centro">' + w.pe + '</p>';
  }

  // ---------- toques nas telas ----------
  document.addEventListener('toggle', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-abre'); if (k && e.target.closest('#tela')) aberto[k] = e.target.open; }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('#tela button'); if (!b) return;
    function at(n) { return b.getAttribute(n); }
    if (at('data-vista')) { vista = at('data-vista'); A.pintar(); window.scrollTo(0, 0); }
    else if (at('data-dia') !== null) { diaVisto = at('data-dia') === diaVisto ? '' : at('data-dia'); if (diaVisto) filtro = 'abertos'; A.pintar(); }
    else if (at('data-filtro')) { var c = $('.canais-vista'), r = c ? c.scrollLeft : 0; vista = 'pedidos'; filtro = at('data-filtro'); diaVisto = ''; A.pintar(); $('.canais-vista').scrollLeft = r; }
    else if (at('data-novo-ped') !== null) camadaPedido(null, true);
    else if (at('data-ped')) camadaVer(at('data-ped'));
    else if (at('data-novo-cli') !== null) camadaCliente(null);
    else if (at('data-vercli')) camadaCliente(at('data-vercli'));
    else if (at('data-mes')) { mesVisto = at('data-mes'); A.pintar(); }
    else if (at('data-prazo')) { prazo = at('data-prazo'); A.pintar(); }
    else if (at('data-fez')) {
      var m = P.marcar(A.seg(), noPrazo(), at('data-fez'), +at('data-q')), antes = {};
      m.forEach(function (p) { antes[p.id] = G.um('pedidos', p.id).situacao; G.por('pedidos', p); });
      A.pintar();
      var pr = m.filter(function (p) { return p.situacao === 'pronto' && antes[p.id] !== 'pronto'; }).map(function (p) { return p.cliente_nome; });
      if (pr.length) A.recado((pr.length === 1 ? 'Pedido pronto: ' : 'Pedidos prontos: ') + pr.join(', ') + '.');
    }
  });

  function conflito() {
    var c = G.conflito(); if (!c) return;
    var nome = c.linha.cliente_nome || c.linha.nome, cam = A.camada('<h2>Qual versão fica?</h2><p class="sub">' + (c.t === 'pedidos' ? 'O pedido de ' : 'O cadastro de ') + esc(nome) + ' foi mudado em outro aparelho, e este também mudou. A versão que não ficar será apagada.</p>' +
      '<button class="btn-cheio btn-linha" data-fica="nuvem">Ficar com a do outro aparelho</button><button class="btn-linha" data-fica="aqui" style="margin-top:8px">Ficar com a deste aparelho</button>', 'conflito');
    cam.onclick = function (e) { var b = e.target.closest('[data-fica]'); if (!b) return; G.resolver(b.getAttribute('data-fica') === 'nuvem'); A.tirarCamada(cam); A.pintar(); };
  }
  return { pedidos: telaPedidos, producao: telaProducao, caixa: telaCaixa, pecas: { medidor: medidor, telefone: telefone, tempo: tempo, plural: plural, nomeDia: nomeDia, quando: quando, ddmm: ddmm, semanaDe: semanaDe, grande: grande }, conflito: conflito, vista: function () { return vista; }, quando: function (p) { return grande(quando(p)); }, rascunho: function (d, salvou) { camadaPedido(null, true, d, salvou); } };
};
