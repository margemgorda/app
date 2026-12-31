// Agenda e clientes de quem trabalha com hora marcada (barbearia e beleza). A conta está em agenda.js; as peças vêm de telas_pedidos.js.
// O horário marcado é guardado como pedido: assim o caixa, as contas do mês e a nuvem são os mesmos.
var MGTelasAgenda = function (A, G, T) {
  'use strict';
  var P = MGPedidos, H = MGAgenda, U = MGUso, X = T.pecas, $ = A.$, $$ = A.$$, esc = A.esc, brl = A.brl;
  var vista = 'agenda', diaVisto = '', volta = 0, lista = 'todos', ausente = 30, abertoLembrar = false;
  var SITU = { confirmado: 'Marcado', pronto: 'Confirmou', entregue: 'Feito', faltou: 'Faltou', cancelado: 'Cancelado' };
  var NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], ORDEM = [1, 2, 3, 4, 5, 6, 0];
  var MOTIVO = { fechado: 'Você não atende nesse dia.', fora: 'Fica fora do seu horário de atendimento.', almoco: 'Pega o seu almoço.', folga: 'Você bloqueou esse horário.' };

  function hoje() { return P.dataDe(new Date()); }
  function marcados() { return G.lista('pedidos', A.segmento()); }
  function clientes() { return G.lista('clientes', A.segmento()).sort(function (a, b) { return A.semAcento(a.nome) < A.semAcento(b.nome) ? -1 : 1; }); }
  function horario() { return H.horario(A.seg().config); }
  function guardar(h) { var ha30 = P.somaDias(hoje(), -30); A.seg().config.agenda = { dias: h.dias, almoco: h.almoco, passo: h.passo, folgas: h.folgas.filter(function (f) { return f.dia >= ha30; }) }; A.gravar(); }
  function fone(p) { var c = p.cliente_id && G.um('clientes', p.cliente_id); return c ? c.telefone : ''; }
  function zap(tipo, p, rot, extra) { return '<a class="btn zap" ' + (extra || '') + ' href="' + esc(H.zap(fone(p), H.texto(tipo, p, A.loja(), hoje()))) + '" target="_blank" rel="noopener">' + rot + '</a>'; }
  function ate(p) { return H.fim(p) === null ? '' : H.hm(H.fim(p)); }
  function depois(q) { return q === 0 ? 'hoje' : (q === 1 ? 'ontem' : 'há ' + q + ' dias'); }

  // ---------- a agenda do dia ----------
  function abas2() { return '<div class="sub-abas">' + [['agenda', 'Agenda'], ['caixa', 'Caixa']].map(function (a) { return '<button data-agv="' + a[0] + '" class="' + (a[0] === vista ? 'on' : '') + '">' + a[1] + '</button>'; }).join('') + '</div>'; }
  function cartao(p) {
    var c = P.conta(p), fora = p.situacao === 'faltou' || p.situacao === 'cancelado';
    return '<button class="card ped s-' + p.situacao + '" data-hor="' + p.id + '"><span class="ped-1"><span class="ped-q">' + esc(p.entrega_hora || 'sem hora') + (ate(p) ? '<small>' + ate(p) + '</small>' : '') + '</span><span class="ped-m"><b>' + esc(p.cliente_nome) + '</b><small>' + esc(H.servicos(p)) + '</small></span>' +
      '<span class="ped-d"><b>' + brl(c.total) + '</b><small class="' + (fora ? '' : (c.falta > 0 ? (p.situacao === 'entregue' ? 'deve' : '') : 'quite')) + '">' + (fora ? SITU[p.situacao] : (c.falta > 0 ? (p.situacao === 'entregue' ? 'falta ' + brl(c.falta) : SITU[p.situacao]) : (p.situacao === 'entregue' ? 'feito e pago' : 'pago'))) + '</small></span></span></button>';
  }
  function telaAgenda() {
    if (vista === 'caixa') return T.caixa(abas2());
    var ag = H.agora(), h = horario(), todos = marcados(), dia = diaVisto || ag.dia, base = P.somaDias(ag.dia, volta * 7), html = '<h1>Agenda</h1>' + abas2();
    if (!h.feito) html += '<div class="card comeco"><b>Quando você atende?</b><p>Por enquanto, de segunda a sábado, das 9h às 19h, com almoço das 12h às 13h. É assim que o app sabe o que está livre.</p><div class="dupla"><button data-expediente data-muda>Mudar</button><button class="btn-cheio" data-certo data-muda>Está certo</button></div></div>';
    html += '<div class="vira"><button class="btn-mini" data-vira="-1" aria-label="Semana anterior">&lsaquo;</button><b>' + (volta === 0 ? 'Próximos 7 dias' : X.ddmm(base) + ' a ' + X.ddmm(P.somaDias(base, 6))) + '</b><button class="btn-mini" data-vira="1" aria-label="Próxima semana">&rsaquo;</button></div><div class="semana">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) {
      var d = P.somaDias(base, i), q = H.doDia(todos, d).length, abre = H.expediente(h, d).length > 0;
      return '<button data-agdia="' + d + '" class="' + (d === dia ? 'on' : '') + (d === ag.dia ? ' hj' : '') + (q ? '' : ' livre') + '" aria-pressed="' + (d === dia) + '" aria-label="' + esc(X.nomeDia(d) + ', ' + (q ? X.plural(q, 'horário', 'horários') : (abre ? 'nada marcado' : 'fechado'))) + '"><small>' + (d === ag.dia ? 'hoje' : X.semanaDe(d)) + '</small><b>' + d.slice(8) + '</b><span>' + (q ? '<em>' + q + '</em>' : (abre ? '' : '<small>folga</small>')) + '</span></button>';
    }).join('') + '</div>';
    var pend = H.semBaixa(todos, ag);
    if (pend.length && dia === ag.dia) html += '<div class="card baixa"><h2 class="sem-topo">' + (pend.length === 1 ? 'Este horário já passou. Como foi?' : pend.length + ' horários já passaram. Como foi?') + '</h2>' + pend.slice(0, 5).map(function (p) {
      return '<div class="baixa-l"><button class="link" data-hor="' + p.id + '"><b>' + esc(p.cliente_nome) + '</b><small>' + esc(X.quando(p)) + ', ' + brl(P.conta(p).total) + '</small></button><button data-faltou="' + p.id + '" data-muda>Faltou</button><button class="btn-cheio" data-pagou="' + p.id + '" data-muda>Feito e pago</button></div>';
    }).join('') + (pend.length > 5 ? '<p class="sub">E mais ' + (pend.length - 5) + ', depois destes.</p>' : '') + '</div>';
    var aman = P.somaDias(ag.dia, 1), lembrar = todos.filter(function (p) { return P.aberto(p) && p.entrega_dia === aman; }).sort(P.ordem);
    if (lembrar.length && dia === ag.dia) {
      var faltam = lembrar.filter(function (p) { return !p.itens[0].lembrou; }).length;
      html += '<details class="card bloco lembrar" data-lembrar' + (abertoLembrar ? ' open' : '') + '><summary>' + (faltam ? 'Lembrar ' + (faltam === 1 ? '1 cliente' : faltam + ' clientes') + ' de amanhã' : 'Clientes de amanhã: todos lembrados') + '</summary>' + lembrar.map(function (p) {
        var ja = p.itens[0].lembrou;
        return '<div class="baixa-l"><button class="link" data-hor="' + p.id + '"><b>' + esc(p.cliente_nome) + '</b><small>' + esc(p.entrega_hora || 'sem hora') + (ja ? ', lembrado' : '') + '</small></button>' + zap('lembra', p, ja ? 'De novo' : 'Lembrar', 'data-lembra="' + p.id + '" data-muda') + '</div>';
      }).join('') + '</details>';
    }
    var r = H.resumo(h, todos, dia, ag), l = H.linhaDoTempo(h, todos, dia, ag), nome = X.grande(X.nomeDia(dia)), curto = dia === ag.dia || dia === aman || dia === P.somaDias(ag.dia, -1);
    html += '<h2 class="dia-t">' + esc(nome + (curto ? ', ' + X.semanaDe(dia) + ' ' + X.ddmm(dia) : '')) + '</h2><p class="sub">' + (r.quantos ? X.plural(r.quantos, 'horário', 'horários') + ', ' + brl(r.total) + '. ' : 'Nada marcado. ') + (r.livre >= 10 ? 'Livre: ' + X.tempo(r.livre) + '.' : '') + '</p>';
    if (!H.expediente(h, dia).length && !l.length) html += '<div class="card vazio">Você não atende neste dia. Dá para marcar mesmo assim.</div>';
    l.forEach(function (x) {
      if (x.tipo === 'hora') html += cartao(x.p);
      else if (x.tipo === 'livre') html += '<button class="vao" data-livre="' + H.hm(x.ini) + '" data-muda><span>' + H.hm(x.ini) + '</span><span>Livre até ' + (x.fim >= 1440 ? 'o fim do dia' : H.hm(x.fim)) + '</span><b>Marcar</b></button>';
      else html += '<div class="pausa"><span>' + H.hm(x.ini) + '</span>' + esc(x.nome) + ', até ' + H.hm(x.fim) + '</div>';
    });
    var fora = todos.filter(function (p) { return p.entrega_dia === dia && (p.situacao === 'faltou' || p.situacao === 'cancelado'); }).sort(P.ordem);
    if (fora.length) html += '<h2>Faltou ou cancelou</h2>' + fora.map(cartao).join('');
    $('#tela').innerHTML = html + '<div class="dupla pe-ag"><button data-folga data-muda>Bloquear horário</button><button data-expediente data-muda>Horário de atendimento</button></div><button class="btn-cheio mais" data-marcar data-muda>+ Marcar horário</button>';
  }

  // ---------- marcar: uma pergunta por tela ----------
  function novo(c, itens, dia, hora) {
    return { id: G.novoId(), segmento: A.segmento(), cliente_id: c ? c.id : null, cliente_nome: c ? c.nome : '', situacao: 'confirmado', entrega_dia: dia || '', entrega_hora: hora || '', modo: 'retirada', canal: A.seg().canais[A.canalVisto()].nome, itens: itens || [], pagamentos: [], desconto: 0, frete: 0, obs: '' };
  }
  function camadaMarcar(p, eNovo, k) {
    var s = A.seg(), canal = s.canais.filter(function (c) { return c.nome === p.canal; })[0] || s.canais[A.canalVisto()], tel = fone(p), mexeu = false, sinal = 0, cada = 0, vezes = 4, cam = A.camada('', eNovo ? 'horario_novo' : 'horario_editar');
    cam.classList.add('passos'); k = k || 0;
    var NOME = ['quem', 'oque', 'quando'], PASSOS = [passoQuem, passoOque, passoQuando];

    function linhaDe(it) { return p.itens.filter(function (l) { return P.produto(s, l) === it; })[0]; }
    function desenhar() {
      cam.oninput = cam.onchange = null;
      $('.folha-in', cam).innerHTML = '<div class="passo-topo">' + (k ? '<button class="btn-mini" data-volta>Voltar</button>' : '<span></span>') + '<div class="trilho" role="img" aria-label="Passo ' + (k + 1) + ' de 3">' + PASSOS.map(function (x, i) { return '<i class="' + (i <= k ? 'on' : '') + '"></i>'; }).join('') +
        '</div><button class="btn-mini" data-fechar>Fechar</button></div><div class="passo" data-passo="' + NOME[k] + '"></div><div class="folha-acoes"><button class="btn-cheio" data-segue' + (k === 2 ? ' data-muda>' + (eNovo ? 'Marcar' : 'Salvar') : '>Continuar') + '</button></div>';
      PASSOS[k]($('.passo', cam));
    }
    function segue(pode) { $('[data-segue]', cam).disabled = !pode; }

    function passoQuem(c) {
      c.innerHTML = '<h2>Quem vem?</h2><input type="text" data-c="nome" aria-label="Nome do cliente" maxlength="80" autocomplete="off" placeholder="Nome" value="' + esc(p.cliente_nome) + '"><div class="lista-escolha"></div><label for="h_tel">WhatsApp com DDD <small>para confirmar e lembrar</small></label><input type="tel" id="h_tel" maxlength="20" autocomplete="off" value="' + esc(X.telefone(tel)) + '">';
      var campo = $('[data-c=nome]', c), digitou = false;
      function pintar() {
        var b = digitou ? A.semAcento(campo.value) : '', n = b.replace(/\D/g, ''), l = clientes().filter(function (x) { return x.id !== p.cliente_id && (!b || A.semAcento(x.nome).indexOf(b) >= 0 || (n.length > 3 && x.telefone.indexOf(n) >= 0)); }).slice(0, 6);
        $('.lista-escolha', c).innerHTML = l.length ? '<h3>Seus clientes</h3>' + l.map(function (x) { return '<button class="op" data-cli="' + x.id + '"><span>' + esc(x.nome) + (x.telefone ? '<small>' + esc(X.telefone(x.telefone)) + '</small>' : '') + '</span><i class="seta"></i></button>'; }).join('') : '';
        segue(campo.value.trim());
      }
      cam.oninput = function (e) {
        mexeu = true;
        if (e.target !== campo) { tel = e.target.value.replace(/\D/g, '').slice(0, 15); return; }
        digitou = true; p.cliente_nome = A.maiuscula(campo.value).trim();
        var ig = clientes().filter(function (x) { return A.semAcento(x.nome) === A.semAcento(p.cliente_nome); })[0], era = p.cliente_id; p.cliente_id = ig ? ig.id : null;
        if (ig && !tel) { tel = ig.telefone; $('#h_tel', c).value = X.telefone(tel); } else if (!ig && era) { tel = ''; $('#h_tel', c).value = ''; }
        pintar();
      };
      campo.onkeydown = function (e) { if (e.key === 'Enter' && campo.value.trim()) $('[data-segue]', cam).click(); };
      pintar(); if (!p.cliente_nome) campo.focus();
    }

    function passoOque(c) {
      c.innerHTML = '<p class="olho">' + esc(p.cliente_nome) + '</p><h2>O que vai fazer?</h2>' + (s.itens.length > 8 ? '<input type="text" data-c="busca" placeholder="Buscar serviço" aria-label="Buscar serviço" autocomplete="off">' : '') + '<div class="produtos"></div><div class="placar"></div>';
      cam.oninput = function (e) {
        var el = e.target, q = el.getAttribute('data-c'), l = p.itens[+el.getAttribute('data-j')];
        if (q === 'busca') return pintarServicos();
        if (!l) return;
        mexeu = true;
        if (q === 'min') l.min = Math.round(A.num(el.value)); else l.preco = P.cent(A.num(el.value));
        placar();
      };
      pintarServicos(); placar();
    }
    function pintarServicos() {
      var b = A.semAcento(($('[data-c=busca]', cam) || {}).value), dentro = [], fora = [], html = '';
      s.itens.forEach(function (it, i) { (linhaDe(it) ? dentro : fora).push([it, i]); });
      p.itens.forEach(function (l, j) { if (!P.produto(s, l)) html += '<div class="prodl on"><span class="prodl-n"><b>' + esc(l.nome) + '</b><small>saiu da sua lista</small></span><button data-tiral="' + j + '">Tirar</button></div>'; });
      dentro.concat(fora.filter(function (x) { return !b || A.semAcento(x[0].nome).indexOf(b) >= 0; })).forEach(function (x) {
        var it = x[0], i = x[1], l = linhaDe(it), m = l || H.linha(s, it, canal), j = p.itens.indexOf(l);
        html += '<div class="prodl' + (l ? ' on' : '') + '"><span class="prodl-n"><b>' + esc(it.nome) + '</b><small>' + X.tempo(m.min) + ', ' + (m.preco > 0 ? brl(m.preco) : 'sem preço ainda') + '</small></span><button data-serv="' + i + '" aria-pressed="' + !!l + '" aria-label="' + (l ? 'Tirar ' : 'Pôr ') + esc(it.nome) + '">' + (l ? '✓' : '+') + '</button>' +
          (l ? '<span class="serv-p"><label>Preço (R$)<input type="text" inputmode="decimal" data-c="preco" data-j="' + j + '" value="' + A.dfmt(l.preco) + '"></label><label>Minutos<input type="text" inputmode="numeric" data-c="min" data-j="' + j + '" value="' + l.min + '"></label></span>' : '') + '</div>';
      });
      $('.produtos', cam).innerHTML = html || '<div class="card vazio">Cadastre o que você faz em Preços.</div>';
    }
    function placar() {
      var pl = $('.placar', cam), c = P.conta(p); segue(p.itens.length);
      pl.innerHTML = p.itens.length ? '<p class="tempo-t">' + X.tempo(H.duracao(p)) + ' de atendimento</p>' + X.medidor(c, 'Sobra', true) : '';
    }

    function passoQuando(c) {
      var h = horario(), ag = H.agora(), dura = H.duracao(p), l = marcados(), ini = diaVisto > ag.dia ? diaVisto : ag.dia;
      if (!p.entrega_dia) { var prox = H.proximo(h, l, ini, dura, ag); p.entrega_dia = prox ? prox.dia : ini; }
      c.innerHTML = '<p class="olho">' + esc(p.cliente_nome) + ', ' + esc(H.servicos(p)) + '</p><h2>Quando?</h2><div class="canais-vista dias"></div><div class="horas"></div><div class="grid2"><div><label for="h_dia">Outro dia</label><input type="date" id="h_dia" value="' + p.entrega_dia + '"></div><div><label for="h_hora">Outra hora</label><input type="time" id="h_hora" value="' + p.entrega_hora + '"></div></div><div class="bate" role="status"></div>' +
        (eNovo ? '<label>Repetir?</label><div class="atalhos dois-c rep">' + [[0, 'Só desta vez'], [7, 'Toda semana'], [14, 'A cada 15 dias'], [28, 'A cada 4 semanas']].map(function (r) { return '<button data-cada="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div><div class="reps"></div>' : '') +
        '<details' + (p.obs ? ' open' : '') + '><summary>' + (eNovo ? 'Sinal e observação' : 'Observação') + '</summary>' + (eNovo ? '<label for="h_sinal">Já recebeu um sinal? (R$)</label><input type="text" inputmode="decimal" id="h_sinal" placeholder="0" value="' + (sinal ? A.dfmt(sinal) : '') + '">' : '') + '<label for="h_obs">Observação</label><input type="text" id="h_obs" maxlength="1000" autocomplete="off" value="' + esc(p.obs) + '"></details>';
      function dias() {
        var r = [], d = ag.dia, i;
        for (i = 0; i < 60 && r.length < 12; i++, d = P.somaDias(d, 1)) if (H.expediente(h, d).length) r.push([d, H.opcoes(h, l, d, dura, ag, p.id).length]);
        $('.dias', c).innerHTML = r.map(function (x) { return '<button data-hdia="' + x[0] + '" class="' + (x[0] === p.entrega_dia ? 'on' : '') + '">' + esc(X.nomeDia(x[0])) + (x[1] ? '' : ', cheio') + '</button>'; }).join('');
      }
      function horas() {
        var o = p.entrega_dia ? H.opcoes(h, l, p.entrega_dia, dura, ag, p.id) : [], prox;
        if (o.length) { $('.horas', c).innerHTML = '<p class="rotulo">Cabem ' + X.tempo(dura) + ' às</p><div class="atalhos">' + o.map(function (x) { return '<button data-hhora="' + x + '" class="' + (x === p.entrega_hora ? 'on' : '') + '">' + x + '</button>'; }).join('') + '</div>'; return; }
        prox = H.proximo(h, l, p.entrega_dia > ag.dia ? p.entrega_dia : ag.dia, dura, ag);
        $('.horas', c).innerHTML = '<div class="card dica"><b>' + (p.entrega_dia < ag.dia ? 'Esse dia já passou' : 'Nesse dia não cabem ' + X.tempo(dura)) + '</b>' + (prox ? '<p>O próximo horário livre é ' + esc(X.nomeDia(prox.dia)) + ' às ' + prox.hora + '.</p><button class="btn-linha" data-prox="' + prox.dia + ' ' + prox.hora + '">Usar esse</button>' : '') + '</div>';
      }
      function aviso() {
        var q = p.entrega_dia && p.entrega_hora ? H.choque(h, l, p.entrega_dia, p.entrega_hora, dura, p.id) : { com: [], motivo: '' }, f = [];
        if (q.com.length) f.push('Bate com ' + q.com.map(function (x) { return x.cliente_nome + ' (' + x.entrega_hora + ' às ' + ate(x) + ')'; }).join(', ') + '.');
        if (q.motivo) f.push(MOTIVO[q.motivo]);
        $('.bate', c).innerHTML = f.length ? '<div class="nota-olha">' + esc(f.join(' ')) + ' Dá para marcar mesmo assim.</div>' : (p.entrega_hora ? '<div class="nota-ok">' + esc(X.grande(X.nomeDia(p.entrega_dia))) + ', das ' + p.entrega_hora + ' às ' + H.hm(H.min(p.entrega_hora) + dura) + '</div>' : '');
        if (eNovo) {
          $$('[data-cada]', c).forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-cada') === cada); });
          var r = repetidos();
          $('.reps', c).innerHTML = cada ? '<p class="rotulo">Quantas vezes, contando com esta?</p><div class="atalhos tres-c">' + [4, 8, 12].map(function (v) { return '<button data-vezes="' + v + '" class="' + (v === vezes ? 'on' : '') + '">' + v + '</button>'; }).join('') + '</div>' + (r.sim.length + r.nao.length ? '<p class="sub">' + (r.sim.length ? 'Marca também: ' + r.sim.map(X.ddmm).join(', ') + '.' : '') + (r.nao.length ? ' Fica de fora, porque não está livre: ' + r.nao.map(X.ddmm).join(', ') + '.' : '') + '</p>' : '') : '';
        }
        segue(p.entrega_dia && p.entrega_hora);
      }
      function tudo() { $('#h_dia', c).value = p.entrega_dia; $('#h_hora', c).value = p.entrega_hora; var r = $('.dias', c).scrollLeft; dias(); $('.dias', c).scrollLeft = r; horas(); aviso(); }
      cam._tudo = tudo;
      cam.oninput = cam.onchange = function (e) {
        var id = e.target.id; mexeu = true;
        if (id === 'h_dia') { p.entrega_dia = e.target.value; dias(); horas(); aviso(); }
        else if (id === 'h_hora') { p.entrega_hora = e.target.value.slice(0, 5); horas(); aviso(); }
        else ler();
      };
      tudo(); var on = $('.dias .on', c); if (on) $('.dias', c).scrollLeft = on.offsetLeft - 60;
    }
    function repetidos() {
      var r = { sim: [], nao: [] }, h = horario(), l = marcados(), dura = H.duracao(p); if (!cada || !p.entrega_dia || !p.entrega_hora) return r;
      H.repetir(p.entrega_dia, cada, vezes - 1).forEach(function (d) { var q = H.choque(h, l, d, p.entrega_hora, dura); (q.com.length || q.motivo ? r.nao : r.sim).push(d); });
      return r;
    }
    function ler() { if (!$('#h_obs', cam)) return; p.obs = $('#h_obs', cam).value.trim(); if ($('#h_sinal', cam)) sinal = P.cent(A.num($('#h_sinal', cam).value)); }

    function errado() {
      if (k === 0) return !p.cliente_nome ? 'Falta o nome.' : (tel && (tel.length < 10 || tel.length > 15) ? 'Confira o WhatsApp: DDD e número.' : '');
      if (k === 1) return p.itens.some(function (l) { return !(l.min > 0); }) ? 'Os minutos precisam ser maiores que zero.' : (p.itens.some(function (l) { return !(l.preco >= 0); }) ? 'O preço não pode ser negativo.' : (H.duracao(p) > 720 ? 'O atendimento vai de 1 minuto a 12 horas.' : (p.itens.length > 60 ? 'Cabem até 60 serviços por horário.' : '')));
      return !p.entrega_dia ? 'Falta o dia.' : (!p.entrega_hora ? 'Falta a hora.' : (sinal < 0 ? 'Valor não pode ser negativo.' : (sinal > P.conta(p).total + 0.009 ? 'O valor recebido é maior que o total.' : '')));
    }
    function salvar() {
      var criou = false, r = eNovo ? repetidos() : { sim: [] };
      p.itens.forEach(function (l) { var it = P.produto(s, l); if (it) { if (!it.id) { it.id = A.novoId('t'); criou = true; } l.item = it.id; } });
      if (criou) A.gravar();
      var cl = p.cliente_id && G.um('clientes', p.cliente_id);
      if (!cl) { cl = { id: G.novoId(), segmento: A.segmento(), nome: p.cliente_nome, telefone: tel, obs: '' }; p.cliente_id = cl.id; G.por('clientes', cl); }
      else if (tel !== cl.telefone) { cl.telefone = tel; G.por('clientes', cl); }
      if (sinal > 0) p.pagamentos = [{ valor: sinal, dia: hoje() }];
      G.por('pedidos', p);
      r.sim.forEach(function (d) { var q = JSON.parse(JSON.stringify(p)); q.id = G.novoId(); q.entrega_dia = d; q.pagamentos = []; q.situacao = 'confirmado'; q.itens.forEach(function (l) { delete l.lembrou; }); G.por('pedidos', q); });
      U.fez(eNovo ? 'horario_novo' : 'horario_editar', cam); A.tirarCamada(cam); mostrar(p.entrega_dia); vista = 'agenda'; A.abrir('agenda');
      if (eNovo) camadaVer(p.id, true);
      A.recado(eNovo ? (r.sim.length ? 'Marcado. Mais ' + X.plural(r.sim.length, 'horário', 'horários') + ' para a frente.' : 'Marcado.') : 'Horário salvo.');
    }
    cam.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      function at(n) { return b.getAttribute(n); }
      if (at('data-fechar') !== null) { if (mexeu && !b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Descartar?'; return; } return A.tirarCamada(cam); }
      if (at('data-volta') !== null) { ler(); k--; return desenhar(); }
      if (at('data-cli')) { var x = G.um('clientes', at('data-cli')); p.cliente_id = x.id; p.cliente_nome = x.nome; tel = x.telefone; mexeu = true; k = p.itens.length ? 2 : 1; return desenhar(); }
      if (at('data-serv') !== null) {
        var it = s.itens[+at('data-serv')], l = linhaDe(it); mexeu = true;
        if (l) p.itens.splice(p.itens.indexOf(l), 1); else p.itens.push(H.linha(s, it, canal));
        pintarServicos(); return placar();
      }
      if (at('data-tiral') !== null) { p.itens.splice(+at('data-tiral'), 1); mexeu = true; pintarServicos(); return placar(); }
      if (at('data-hdia')) { p.entrega_dia = at('data-hdia'); mexeu = true; return cam._tudo(); }
      if (at('data-hhora')) { p.entrega_hora = at('data-hhora'); mexeu = true; return cam._tudo(); }
      if (at('data-prox')) { p.entrega_dia = at('data-prox').slice(0, 10); p.entrega_hora = at('data-prox').slice(11); mexeu = true; return cam._tudo(); }
      if (at('data-cada') !== null) { cada = +at('data-cada'); mexeu = true; return cam._tudo(); }
      if (at('data-vezes')) { vezes = +at('data-vezes'); return cam._tudo(); }
      if (at('data-segue') !== null) { ler(); if (A.erroEm(cam, errado())) return; if (k < 2) { k++; return desenhar(); } salvar(); }
    };
    desenhar();
  }
  // A agenda fica no dia pedido, com a semana certa na faixa.
  function mostrar(d) { var q = H.entre(hoje(), d); diaVisto = q === 0 ? '' : d; volta = Math.floor(q / 7); }

  // ---------- ver o horário ----------
  function pagarTudo(p) {
    var q = P.mudar(p, 'entregue'), f = P.cent(P.conta(q).falta), h = hoje();
    if (f > 0) q.pagamentos = q.pagamentos.concat({ valor: f, dia: q.entrega_dia < h ? q.entrega_dia : h });
    return q;
  }
  function camadaVer(id, agora) {
    var cam = A.camada('', 'horario'), conta = false;
    function desenhar() {
      var p = G.um('pedidos', id); if (!p) return A.tirarCamada(cam);
      var c = P.conta(p), ab = P.aberto(p), h = hoje(), fora = p.situacao === 'faltou' || p.situacao === 'cancelado', podeFazer = ab && p.entrega_dia <= h, rol = $('.folha-in', cam).scrollTop, itens = p.itens.length > 1;
      $('.folha-in', cam).innerHTML = A.topo(p.cliente_nome) + '<p class="sub ver-q">' + esc(X.quando(p).charAt(0).toUpperCase() + X.quando(p).slice(1)) + (ate(p) ? ', até ' + ate(p) : '') + '</p>' +
        (podeFazer && !agora ? '<button class="btn-cheio btn-linha grandao" data-pagou data-muda>' + (c.falta > 0 ? 'Feito e recebi ' + brl(c.falta) : 'Feito') + '</button>' : '') +
        (fora ? '<div class="aviso">' + (p.situacao === 'faltou' ? 'Não veio. O horário ficou livre e não conta no caixa.' : 'Cancelado. O horário ficou livre.') + '</div><button class="btn-linha" data-situ="confirmado" data-muda>Voltar para marcado</button>'
          : '<div class="etapas" role="group" aria-label="Situação do horário">' + ['confirmado', 'pronto', 'entregue'].map(function (x) { return '<button data-situ="' + x + '" data-muda class="s-' + x + (p.situacao === x ? ' on' : '') + '" aria-pressed="' + (p.situacao === x) + '">' + SITU[x] + '</button>'; }).join('') + '</div>') +
        (ab ? '<div class="zaps"><b>' + (agora ? 'Avisar no WhatsApp?' : 'Mandar no WhatsApp') + '</b>' + zap('marcou', p, 'Horário marcado', 'data-avisa') + zap('lembra', p, 'Lembrete', 'data-lembra') + '</div>' : (p.situacao === 'cancelado' ? '<div class="zaps"><b>Avisar no WhatsApp</b>' + zap('cancelou', p, 'Cancelou') + '</div>' : '')) +
        (p.situacao === 'entregue' ? '<div class="card"><h2 class="sem-topo">Já marcar a próxima?</h2><div class="atalhos">' + [7, 15, 21, 30].map(function (d) { return '<button data-volta-em="' + d + '" data-muda>' + d + ' dias</button>'; }).join('') + '</div></div>' : '') +
        '<div class="card ver-i">' + p.itens.map(function (l) { return '<div class="par"><span>' + esc(l.nome) + '<small class="cinza">' + X.tempo(l.min > 0 ? l.min : 30) + '</small></span><b>' + brl(l.preco * l.vendas) + '</b></div>'; }).join('') + (c.desconto ? '<div class="par"><span>Desconto</span><b>- ' + brl(c.desconto) + '</b></div>' : '') +
        (itens || c.desconto ? '<div class="par forte"><span>Total</span><b>' + brl(c.total) + '</b></div>' : '') + (p.obs ? '<p class="sub obs">' + esc(p.obs) + '</p>' : '') + '</div>' +
        (fora && !p.pagamentos.length ? '' : '<div class="card rec"><div class="par forte"><span>' + (fora ? 'Sinal recebido' : (c.falta > 0 ? 'Falta receber' : 'Tudo recebido')) + '</span><b class="' + (!fora && c.falta > 0 ? 'deve' : 'quite') + '">' + brl(fora || !(c.falta > 0) ? c.pago : c.falta) + '</b></div>' + p.pagamentos.map(function (x, i) {
          return '<div class="par"><span>Recebido em ' + X.ddmm(x.dia) + '</span><b>' + brl(x.valor) + ' <button class="link" data-despaga="' + i + '" data-muda>tirar</button></b></div>';
        }).join('') + (c.falta > 0 && !fora ? '<div class="recebi"><input type="text" inputmode="decimal" data-c="valor" aria-label="Valor recebido" value="' + A.dfmt(c.falta) + '"><button class="btn-cheio" data-recebi data-muda>Recebi</button></div>' : '') + '</div>') +
        (fora ? '' : X.medidor(c, 'Sobra neste horário') + '<details' + (conta ? ' open' : '') + ' data-abre="conta"><summary>Ver a conta</summary><div class="par"><span>Serviços' + (c.desconto ? ' já com desconto' : '') + '</span><b>' + brl(c.vendido) + '</b></div><div class="par"><span>O que gasta no serviço</span><b>- ' + brl(c.custo - c.mao) + '</b></div><div class="par"><span>A sua hora</span><b>- ' + brl(c.mao) + '</b></div>' +
          (c.taxas ? '<div class="par"><span>Comissão, taxas e imposto</span><b>- ' + brl(c.taxas) + '</b></div>' : '') + '<div class="par forte"><span>Sobra</span><b>' + brl(c.sobra) + '</b></div></details>') +
        (ab ? '<div class="dupla"><button data-situ="faltou" data-muda' + (p.entrega_dia > h ? ' disabled' : '') + '>Faltou</button><button data-situ="cancelado" data-muda>Cancelou</button></div>' : '') +
        '<div class="folha-acoes"><button class="btn-perigo" data-exclui data-muda>Excluir</button>' + (fora ? '' : '<button class="btn-cheio" data-edita data-muda>Mudar horário</button>') + '</div>';
      $('.folha-in', cam).scrollTop = rol;
    }
    function salva(q) { G.por('pedidos', q); desenhar(); A.pintar(); }
    cam.addEventListener('toggle', function (e) { if (e.target.getAttribute('data-abre')) conta = e.target.open; }, true);
    cam.onclick = function (e) {
      if (e.target === cam) return A.tirarCamada(cam);
      var p = G.um('pedidos', id), z = e.target.closest('[data-lembra]'); if (z) { if (!p || A.travado()) return; p.itens[0].lembrou = hoje(); G.por('pedidos', p); setTimeout(A.pintar, 0); return; }
      var b = e.target.closest('button'); if (!b || !p) return;
      var st = b.getAttribute('data-situ'), v, falta;
      if (b.hasAttribute('data-fechar')) return A.tirarCamada(cam);
      if (b.hasAttribute('data-pagou')) { salva(pagarTudo(p)); return A.recado('Feito e pago.'); }
      if ((st === 'cancelado' || st === 'faltou') && !b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = st === 'faltou' ? 'Faltou mesmo?' : 'Cancelar mesmo?'; return; }
      if (st && st !== p.situacao) {
        agora = false; salva(P.mudar(p, st)); falta = P.conta(p).falta;
        return A.recado({ entregue: 'Feito!' + (falta > 0 ? ' Ainda falta receber ' + brl(falta) + '.' : ''), pronto: 'Presença confirmada.', faltou: 'Anotado: não veio.', cancelado: 'Horário cancelado.', confirmado: 'Horário marcado.' }[st]);
      }
      if (b.hasAttribute('data-recebi')) {
        v = P.cent(A.num($('[data-c=valor]', cam).value)); falta = P.conta(p).falta;
        if (!(v > 0) || v > falta + 0.009) return A.recado(v > 0 ? 'É mais do que falta receber.' : 'Digite o valor recebido.');
        if (p.pagamentos.length >= 60) return A.recado('Cabem até 60 recebimentos por horário.');
        p.pagamentos.push({ valor: v, dia: hoje() }); return salva(p);
      }
      if (b.hasAttribute('data-despaga')) { p.pagamentos.splice(+b.getAttribute('data-despaga'), 1); return salva(p); }
      if (b.hasAttribute('data-volta-em')) { A.tirarCamada(cam); return camadaMarcar(deNovo(p, P.somaDias(p.entrega_dia, +b.getAttribute('data-volta-em'))), true, 2); }
      if (b.hasAttribute('data-edita')) { A.tirarCamada(cam); return camadaMarcar(p, false, 2); }
      if (b.hasAttribute('data-exclui')) {
        if (!b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Toque de novo'; return; }
        G.tirar('pedidos', id); A.tirarCamada(cam); A.pintar(); A.recado('Horário excluído.');
      }
    };
    desenhar();
  }
  // Mesmo cliente e mesmos serviços, com o preço de hoje. O que foi combinado à mão da outra vez não se repete sozinho.
  function deNovo(p, dia) {
    var s = A.seg(), c = p.cliente_id && G.um('clientes', p.cliente_id), itens = p.itens.map(function (l) { var it = P.produto(s, l), n = it && H.linha(s, it, s.canais[A.canalVisto()]); if (n && l.min > 0) n.min = l.min; return n; }).filter(Boolean);
    var q = novo(c, itens, dia < hoje() ? hoje() : dia); if (!c) q.cliente_nome = p.cliente_nome; return q;
  }

  // ---------- quem falta pagar ----------
  function camadaDevendo() {
    var todos = marcados(), passou = H.semBaixa(todos, H.agora()), dia = '';   // só quem já veio: o horário que ainda vai chegar não é dívida
    var l = todos.filter(function (p) { return P.vale(p) && P.conta(p).falta > 0 && (p.situacao === 'entregue' || passou.indexOf(p) >= 0); }).sort(P.ordem).reverse(), cam = A.camada(A.topo('Falta receber') + (l.length ? l.slice(0, 200).map(function (p) { var d = p.entrega_dia === dia ? '' : '<p class="cli-d">' + esc(X.grande(X.nomeDia(p.entrega_dia))) + '</p>'; dia = p.entrega_dia; return d + cartao(p); }).join('') : '<div class="card vazio">De quem já veio, está tudo recebido.</div>'), 'devendo');
    cam.onclick = function (e) { var b = e.target.closest('button'); if (e.target === cam || (b && b.hasAttribute('data-fechar'))) return A.tirarCamada(cam); if (b && b.getAttribute('data-hor')) { A.tirarCamada(cam); camadaVer(b.getAttribute('data-hor')); } };
  }

  // ---------- clientes ----------
  function telaClientes() {
    var ag = H.agora(), todos = marcados(), l = clientes(), sum = H.sumidos(l, todos, ag, ausente), html = '<h1>Clientes</h1>';
    if (!l.length) html += '<div class="card comeco"><b>Cadastre quem você atende</b><p>Nome, WhatsApp e o que a pessoa gosta. Quem você marca na agenda também entra aqui sozinho.</p></div>';
    else html += '<div class="sub-abas"><button data-clv="todos" class="' + (lista === 'todos' ? 'on' : '') + '">Todos (' + l.length + ')</button><button data-clv="sumidos" class="' + (lista === 'sumidos' ? 'on' : '') + '">Sumidos (' + sum.length + ')</button></div>';
    if (l.length && lista === 'sumidos') {
      html += '<p class="sub">Já vieram, não têm nada marcado e não aparecem há mais de:</p><div class="canais-vista">' + [30, 45, 60, 90].map(function (d) { return '<button data-sumido="' + d + '" class="' + (d === ausente ? 'on' : '') + '">' + d + ' dias</button>'; }).join('') + '</div>' +
        (sum.length ? sum.slice(0, 100).map(function (x) {
          return '<div class="card"><div class="baixa-l"><button class="link" data-ficha="' + x.c.id + '"><b>' + esc(x.c.nome) + '</b><small>veio ' + depois(x.r.ha) + ', ' + esc(H.servicos(x.r.ultima)) + '</small></button>' + zap('volta', { cliente_id: x.c.id, cliente_nome: x.c.nome }, 'Chamar', 'data-chama') + '</div></div>';
        }).join('') : '<div class="card vazio">Ninguém sumido.</div>');
    } else if (l.length) html += (l.length > 6 ? '<input type="text" id="cl-busca" placeholder="Buscar nome ou telefone" aria-label="Buscar cliente" autocomplete="off">' : '') + '<div id="cl-lista"></div>';
    $('#tela').innerHTML = html + '<button class="btn-cheio mais" data-fichanova data-muda>+ Novo cliente</button>';
    var campo = $('#cl-busca'), onde = $('#cl-lista'); if (!onde) return;
    function pintar() {
      var b = A.semAcento(campo && campo.value), n = b.replace(/\D/g, '');
      onde.innerHTML = l.filter(function (c) { return !b || A.semAcento(c.nome).indexOf(b) >= 0 || (n && c.telefone.indexOf(n) >= 0); }).slice(0, 200).map(function (c) {
        var r = H.cliente(c, todos, ag);
        return '<button class="card ped cli" data-ficha="' + c.id + '"><span class="ped-1"><span class="ped-m"><b>' + esc(c.nome) + '</b><small>' + (r.proximo ? 'vem ' + esc(X.quando(r.proximo)) : (r.ultima ? 'veio ' + depois(r.ha) : 'nada marcado')) + '</small></span><span class="ped-d">' + (r.visitas ? '<b>' + X.plural(r.visitas, 'visita', 'visitas') + '</b>' : '') + (r.faltas ? '<small class="deve">faltou ' + r.faltas + (r.faltas === 1 ? ' vez' : ' vezes') + '</small>' : '') + '</span></span></button>';
      }).join('') || '<div class="card vazio">Ninguém com esse nome.</div>';
    }
    if (campo) campo.oninput = pintar;
    pintar();
  }
  function camadaCliente(id) {
    var c = id ? G.um('clientes', id) : { id: G.novoId(), segmento: A.segmento(), nome: '', telefone: '', obs: '' }, r = id ? H.cliente(c, marcados(), H.agora()) : null, cam;
    cam = A.camada(A.topo(id ? c.nome : 'Novo cliente') +
      (r && r.todos.length ? '<div class="card"><div class="tres-n"><span><b>' + r.visitas + '</b>' + (r.visitas === 1 ? 'visita' : 'visitas') + '</span><span><b>' + (r.ultima ? depois(r.ha) : '-') + '</b>última vez</span><span class="' + (r.faltas ? 'deve' : '') + '"><b>' + r.faltas + '</b>' + (r.faltas === 1 ? 'falta' : 'faltas') + '</span></div>' + (r.proximo ? '<p class="sub centro">Vem ' + esc(X.quando(r.proximo)) + '.</p>' : '') + '</div>' : '') +
      (id ? '<button class="btn-cheio btn-linha" data-marcapara data-muda>Marcar horário</button>' : '') +
      '<label for="cl_nome">Nome</label><input type="text" id="cl_nome" maxlength="80" autocomplete="off" value="' + esc(c.nome) + '"><label for="cl_tel">WhatsApp com DDD</label><input type="tel" id="cl_tel" maxlength="20" autocomplete="off" value="' + esc(X.telefone(c.telefone)) + '">' +
      '<label for="cl_obs">Observação <small>do que gosta, alergia, a máquina do corte</small></label><input type="text" id="cl_obs" maxlength="500" autocomplete="off" value="' + esc(c.obs) + '">' +
      (r && r.s.quantos ? X.medidor(r.s, 'Sobra com ' + c.nome + ' em 12 meses') : '') + (r && r.todos.length ? '<h2>Horários</h2>' + r.todos.slice(0, 30).map(function (p) { return '<p class="cli-d">' + esc(X.grande(X.nomeDia(p.entrega_dia))) + '</p>' + cartao(p); }).join('') : '') +
      '<div class="folha-acoes">' + (id ? '<button class="btn-perigo" data-exclui data-muda>Excluir</button>' : '') + '<button class="btn-cheio" data-salvacli data-muda>Salvar</button></div>', id ? 'cliente' : 'cliente_novo');
    if (!id) $('#cl_nome', cam).focus();
    function salva() {
      var nome = A.maiuscula($('#cl_nome', cam).value).trim(), t = $('#cl_tel', cam).value.replace(/\D/g, '');
      if (A.erroEm(cam, !nome ? 'Falta o nome.' : (t && (t.length < 10 || t.length > 15) ? 'Confira o WhatsApp: DDD e número.' : (clientes().some(function (x) { return x.id !== c.id && A.semAcento(x.nome) === A.semAcento(nome); }) ? 'Já existe um cliente com esse nome.' : '')))) return false;
      var mudouNome = id && nome !== c.nome, obs = $('#cl_obs', cam).value.trim();
      if (id && !mudouNome && t === c.telefone && obs === c.obs) return true;
      c.nome = nome; c.telefone = t; c.obs = obs; G.por('clientes', c);
      if (mudouNome) r.todos.forEach(function (p) { p = G.um('pedidos', p.id); p.cliente_nome = nome; G.por('pedidos', p); });
      U.fez(id ? 'cliente' : 'cliente_novo', cam); return true;
    }
    cam.onclick = function (e) {
      if (e.target === cam) return A.tirarCamada(cam);
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-fechar')) return A.tirarCamada(cam);
      if (b.getAttribute('data-hor')) { A.tirarCamada(cam); return camadaVer(b.getAttribute('data-hor')); }
      if (b.hasAttribute('data-marcapara')) { if (!salva()) return; A.tirarCamada(cam); return camadaMarcar(novo(c), true, 1); }
      if (b.hasAttribute('data-exclui')) {
        if (!b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Os horários ficam. Toque de novo'; return; }
        G.tirar('clientes', id); A.tirarCamada(cam); A.pintar(); return A.recado('Cliente excluído. Os horários ficam só com o nome.');
      }
      if (b.hasAttribute('data-salvacli') && salva()) { A.tirarCamada(cam); A.pintar(); A.recado(c.nome + ' está na sua lista.'); }
    };
  }

  // ---------- horário de atendimento e bloqueios ----------
  function camadaExpediente() {
    var h = horario(), cam = A.camada(A.topo('Horário de atendimento') + '<p class="sub">Desmarque os dias em que você não atende.</p>' + ORDEM.map(function (d) {
      var f = h.dias[d]; return linhaHora('dia' + d, NOMES[d], f || ['09:00', '19:00'], !!f);
    }).join('') + linhaHora('almoco', 'Almoço', h.almoco || ['12:00', '13:00'], !!h.almoco) +
      '<label for="x_passo">Oferecer horários de quanto em quanto tempo?</label><select id="x_passo">' + H.PASSOS.map(function (m) { return '<option value="' + m + '"' + (m === h.passo ? ' selected' : '') + '>' + (m === 60 ? '1 hora' : m + ' minutos') + '</option>'; }).join('') + '</select>' +
      '<div class="folha-acoes"><button class="btn-cheio" data-salva data-muda>Salvar</button></div>', 'expediente');
    cam.onchange = function (e) { if (e.target.type === 'checkbox') e.target.closest('.exp').classList.toggle('fecha', !e.target.checked); };
    cam.onclick = function (e) {
      if (e.target === cam || e.target.closest('[data-fechar]')) return A.tirarCamada(cam);
      if (!e.target.closest('[data-salva]')) return;
      var ruim = '', dias = [0, 1, 2, 3, 4, 5, 6].map(function (d) { return pega('dia' + d, NOMES[d]); }), al = pega('almoco', 'Almoço');
      if (A.erroEm(cam, ruim || (dias.some(Boolean) ? '' : 'Marque pelo menos um dia.'))) return;
      h.dias = dias; h.almoco = al; h.passo = +$('#x_passo', cam).value; guardar(h);
      U.fez('expediente', cam); A.tirarCamada(cam); A.pintar(); A.recado('Horário de atendimento salvo.');
      function pega(id, nome) {
        var l = $('[data-exp=' + id + ']', cam), v = $$('input[type=time]', l).map(function (i) { return i.value.slice(0, 5); });
        if (!$('input[type=checkbox]', l).checked) return null;
        if (H.min(v[0]) === null || H.min(v[1]) === null || H.min(v[1]) <= H.min(v[0])) { ruim = ruim || nome + ': o fim precisa ser depois do começo.'; return null; }
        return v;
      }
    };
  }
  function linhaHora(id, nome, f, on) {
    return '<div class="exp' + (on ? '' : ' fecha') + '" data-exp="' + id + '"><label class="check"><input type="checkbox"' + (on ? ' checked' : '') + '>' + nome + '</label><span><input type="time" aria-label="' + nome + ', das" value="' + f[0] + '"><i>às</i><input type="time" aria-label="' + nome + ', até" value="' + f[1] + '"></span><em>fechado</em></div>';
  }
  function camadaFolga() {
    var cam = A.camada('', 'folga'), dia = diaVisto > hoje() ? diaVisto : hoje();
    function desenhar() {
      var h = horario(), l = h.folgas.filter(function (f) { return f.dia >= hoje(); }).sort(function (a, b) { return a.dia + a.de < b.dia + b.de ? -1 : 1; });
      $('.folha-in', cam).innerHTML = A.topo('Bloquear horário') + '<p class="sub">Folga, médico, feriado: nesse tempo o app não oferece horário.</p><label for="f_dia">Dia</label><input type="date" id="f_dia" min="' + hoje() + '" value="' + dia + '"><label class="check"><input type="checkbox" id="f_todo" checked>O dia todo</label>' +
        '<div class="grid2" data-parte hidden><div><label for="f_de">Das</label><input type="time" id="f_de"></div><div><label for="f_ate">Até</label><input type="time" id="f_ate"></div></div><label for="f_nome">Motivo <small>só você vê</small></label><input type="text" id="f_nome" maxlength="40" autocomplete="off" placeholder="Folga">' +
        (l.length ? '<h2>Bloqueados</h2><div class="card">' + l.map(function (f) { return '<div class="par"><span>' + esc(X.grande(X.nomeDia(f.dia))) + '<small class="cinza">' + (f.de ? f.de + ' às ' + f.ate : 'o dia todo') + (f.nome ? ', ' + esc(f.nome) : '') + '</small></span><b><button class="link" data-libera="' + f.dia + ' ' + f.de + '" data-muda>liberar</button></b></div>'; }).join('') + '</div>' : '') +
        '<div class="folha-acoes"><button class="btn-cheio" data-salva data-muda>Bloquear</button></div>';
    }
    cam.onchange = function (e) { if (e.target.id === 'f_todo') $('[data-parte]', cam).hidden = e.target.checked; };
    cam.onclick = function (e) {
      if (e.target === cam || e.target.closest('[data-fechar]')) return A.tirarCamada(cam);
      var lib = e.target.closest('[data-libera]'), h = horario();
      if (lib) { var q = lib.getAttribute('data-libera').split(' '); h.folgas = h.folgas.filter(function (f) { return !(f.dia === q[0] && f.de === (q[1] || '')); }); guardar(h); desenhar(); return A.pintar(); }
      if (!e.target.closest('[data-salva]')) return;
      var d = $('#f_dia', cam).value, todo = $('#f_todo', cam).checked, de = todo ? '' : $('#f_de', cam).value.slice(0, 5), fim = todo ? '' : $('#f_ate', cam).value.slice(0, 5);
      if (A.erroEm(cam, !d ? 'Falta o dia.' : (!todo && (H.min(de) === null || H.min(fim) === null) ? 'Falta a hora.' : (!todo && H.min(fim) <= H.min(de) ? 'O fim precisa ser depois do começo.' : (h.folgas.length >= 100 ? 'Cabem até 100 bloqueios.' : ''))))) return;
      h.folgas = h.folgas.filter(function (f) { return !(f.dia === d && f.de === de); }).concat({ dia: d, de: de, ate: fim, nome: $('#f_nome', cam).value.trim() }); guardar(h);
      var em = marcados().filter(function (p) { return P.aberto(p) && p.entrega_dia === d && H.comeco(p) !== null && (todo || (H.comeco(p) < H.min(fim) && H.fim(p) > H.min(de))); }).length;
      U.fez('folga', cam); A.tirarCamada(cam); mostrar(d); A.pintar(); A.recado('Bloqueado.' + (em ? ' Nesse tempo ainda há ' + X.plural(em, 'horário marcado', 'horários marcados') + '.' : ''));
    };
    desenhar();
  }

  // ---------- toques nas telas ----------
  // Tocar em Agenda, embaixo, volta sempre para a agenda, mesmo saindo do caixa.
  document.addEventListener('click', function (e) { if (e.target.closest('#abas [data-aba=agenda]')) vista = 'agenda'; }, true);
  document.addEventListener('toggle', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-lembrar')) abertoLembrar = e.target.open; }, true);
  document.addEventListener('click', function (e) {
    var z = e.target.closest('#tela [data-lembra]'), p, b;
    if (z) { p = G.um('pedidos', z.getAttribute('data-lembra')); if (p) { p.itens[0].lembrou = hoje(); G.por('pedidos', p); setTimeout(A.pintar, 0); } return; }
    b = e.target.closest('#tela button'); if (!b) return;
    function at(n) { return b.getAttribute(n); }
    if (at('data-agv')) { vista = at('data-agv'); A.pintar(); window.scrollTo(0, 0); }
    else if (at('data-agdia')) { diaVisto = at('data-agdia') === hoje() ? '' : at('data-agdia'); A.pintar(); }
    else if (at('data-vira')) { volta = Math.max(-52, Math.min(52, volta + +at('data-vira'))); diaVisto = volta === 0 ? '' : P.somaDias(hoje(), volta * 7); A.pintar(); }
    else if (at('data-marcar') !== null) camadaMarcar(novo(null, null, diaVisto > hoje() ? diaVisto : ''), true);
    else if (at('data-livre')) camadaMarcar(novo(null, null, diaVisto || hoje(), at('data-livre')), true);
    else if (at('data-hor')) camadaVer(at('data-hor'));
    else if (at('data-pagou')) { p = G.um('pedidos', at('data-pagou')); G.por('pedidos', pagarTudo(p)); A.pintar(); A.recado(p.cliente_nome + ': feito e pago.'); }
    else if (at('data-faltou')) { p = G.um('pedidos', at('data-faltou')); G.por('pedidos', P.mudar(p, 'faltou')); A.pintar(); A.recado(p.cliente_nome + ': não veio.'); }
    else if (at('data-certo') !== null) { guardar(horario()); U.fez('expediente'); A.pintar(); }
    else if (at('data-expediente') !== null) camadaExpediente();
    else if (at('data-folga') !== null) camadaFolga();
    else if (at('data-devendo') !== null) camadaDevendo();
    else if (at('data-clv')) { lista = at('data-clv'); A.pintar(); }
    else if (at('data-sumido')) { ausente = +at('data-sumido'); A.pintar(); }
    else if (at('data-ficha')) camadaCliente(at('data-ficha'));
    else if (at('data-fichanova') !== null) camadaCliente(null);
  });
  return { agenda: telaAgenda, clientes: telaClientes, vista: function () { return vista; } };
};
