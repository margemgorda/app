// Assistente: a pessoa escreve o que mudou, o app mostra como estava e como fica, e só salva quando ela toca em Salvar.
// A leitura é da IA, no servidor (supabase/functions/conversar). O que ela aponta passa inteiro por conversa.js antes de aparecer.
// A conversa não é guardada: fechou, acabou.
var MGTelasConversa = function (A, T, G) {
  'use strict';
  var C = MGConversa, L = MGLeitura, P = MGPedidos, M = MGMotor, U = MGUso, $ = A.$, $$ = A.$$, esc = A.esc, brl = A.brl;
  function hoje() { return P.dataDe(new Date()); }

  function abrir() {
    var o = A.dados(), falas = [], vez = 0, lendo = false, cartao = null;
    var cam = A.camada('<div class="folha-topo"><h2>Assistente</h2><button class="btn-mini" data-fechar>Fechar</button></div><div class="falas" role="log" aria-live="polite">' +
      '<div class="fala"><p>Sou uma inteligência artificial. Escreva do seu jeito o que mudou. Eu mostro como fica e só salvo quando você confirmar.</p><div class="exemplos">' +
      C.exemplos(o).map(function (t) { return '<button data-exemplo>' + esc(t) + '</button>'; }).join('') + '</div><p class="sub">Prefere falar? Toque no microfone do teclado do celular.</p></div></div>' +
      '<div class="escreve"><textarea rows="1" maxlength="' + C.TEXTO + '" aria-label="Escreva o que mudou" placeholder="O que mudou?"></textarea><button class="btn-cheio" data-manda data-muda>Enviar</button></div>', 'conversa');
    var caixa = $('textarea', cam), lista = $('.falas', cam);
    cam.classList.add('conversa'); encaixar();

    // O teclado do celular cobre a parte de baixo: a folha acompanha o pedaço da tela que sobra.
    function encaixar() {
      var v = window.visualViewport; if (!v) return;
      if (!cam.isConnected) { v.removeEventListener('resize', encaixar); v.removeEventListener('scroll', encaixar); return; }
      cam.style.height = v.height + 'px'; cam.style.top = v.offsetTop + 'px';
    }
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', encaixar); window.visualViewport.addEventListener('scroll', encaixar); }

    function crescer() { caixa.style.height = 'auto'; caixa.style.height = Math.min(132, caixa.scrollHeight + 2) + 'px'; }
    function por(html, cls) { var d = document.createElement('div'); d.className = 'fala' + (cls ? ' ' + cls : ''); d.innerHTML = html; lista.appendChild(d); d.scrollIntoView({ block: 'end' }); return d; }
    function lembra(de, texto) { texto = String(texto || '').slice(0, C.TEXTO); if (texto) falas.push({ de: de, texto: texto }); }
    function chips(opcoes) { return opcoes && opcoes.length ? '<div class="exemplos">' + opcoes.map(function (t) { return '<button data-responde>' + esc(t) + '</button>'; }).join('') + '</div>' : ''; }
    // Só o último cartão fica valendo: dois abertos ao mesmo tempo confundem o que está salvo.
    function aposentar(aviso) {
      if (!cartao) return; var b = $('.folha-acoes', cartao.el); if (b) b.outerHTML = '<p class="sub">' + (aviso || 'Não foi salvo.') + '</p>'; cartao = null;
    }

    function manda(texto) {
      texto = String(texto || '').trim(); if (lendo) return; if (!texto) { caixa.focus(); return; }
      var minha = ++vez, d = A.dados(), corpo = C.lista(d), el;
      aposentar(); $$('.exemplos', cam).forEach(function (x) { x.remove(); });
      lembra('pessoa', texto); caixa.value = ''; crescer(); por('<p>' + esc(texto).replace(/\n/g, '<br>') + '</p>', 'minha');
      el = por('<p class="pensa" role="status"><i></i><i></i><i></i><span>Lendo...</span></p>'); lendo = true; $('[data-manda]', cam).disabled = true;
      corpo.falas = falas.slice(-C.FALAS); corpo.hoje = hoje(); corpo.pedidos = !!d.pedidos; if (d.uso) corpo.uso = d.uso;
      MGNuvem.conversar(corpo).then(function (r) { if (minha === vez && cam.isConnected) { el.remove(); solta(); responde(r.resposta, r.restam); } }).catch(function (e) {
        if (minha !== vez || !cam.isConnected || (e && e.caiu)) return;
        el.remove(); solta(); falas.pop();
        var m = e && e.rede ? 'sem_internet' : (e && /^(limite|cheio|acesso|login|ocupado|grande|ruim|falhou)$/.test(e.motivo) ? e.motivo : 'outro');
        U.mais('aviso:ia_' + m + '.conversa');
        por('<p>' + (e && e.rede ? 'Sem internet agora. Confira a conexão e tente de novo.' : C.frase(e && e.motivo)) + '</p>'); if (!caixa.value) { caixa.value = texto; crescer(); }
      });
    }
    function solta() { lendo = false; $('[data-manda]', cam).disabled = false; }

    function responde(r, restam) {
      var d = A.dados(), p = C.entender(r, d), algo = false;
      if (p.linhas.length) { algo = true; mostraMudanca(p, d); }
      if (p.pedido) { algo = true; mostraPedido(p.pedido, d); }
      if (p.ver.length) { algo = true; mostraPreco(p.ver, d); }
      if (p.jaEra) { algo = true; diz('Já está assim. Não tem nada para mudar.'); }
      if (p.faltam.length) {
        algo = true; lembra('app', 'Não está na lista: ' + p.faltam.join(', '));
        if (d.semInsumos) por('<p>' + p.faltam.map(esc).join(', ') + (p.faltam.length > 1 ? ' não estão' : ' não está') + ' na sua lista. Cadastre pela tela Preços e volte aqui.</p>');
        else por('<p>' + (p.faltam.length > 1 ? 'Estes ainda não estão na sua lista. Cadastre e me conte de novo a mudança:' : 'Isto ainda não está na sua lista. Cadastre e me conte de novo a mudança:') + '</p><div class="exemplos">' + p.faltam.map(function (t) { return '<button data-cadastra="' + esc(t) + '" data-muda>+ ' + esc(t) + '</button>'; }).join('') + '</div>');
      }
      p.perguntas.forEach(function (q) { algo = true; lembra('app', q.frase); por('<p>' + esc(q.frase) + '</p>' + chips(q.opcoes)); });
      if (!algo || (p.fora && !p.linhas.length && !p.perguntas.length)) { U.mais('aviso:ia_fora.conversa'); diz('Isso eu ainda não faço. Por aqui dá para mudar quanto você paga, corrigir ' + (d.semInsumos ? 'um produto' : 'o que vai em cada produto ou serviço') + (d.pedidos ? ', anotar um pedido' : '') + ' e ver o preço certo.'); }
      if (restam === 0) por('<p class="sub">Foi a última mensagem de hoje. Amanhã tem mais.</p>');
    }
    function diz(t) { lembra('app', t); por('<p>' + esc(t) + '</p>'); }

    // ---------- mudança de custo ou de receita ----------
    function corpoDaMudanca(p, d) {
      var parados = [], mudou = false, onde = '', html = '<b class="titulo">Confira como fica</b>', cn = d.seg.canais[d.canal].nome, mais = p.produtos.length > 5;
      p.linhas.forEach(function (l) {
        if (l.onde !== onde) html += '<h3>' + esc(l.onde) + '</h3>'; onde = l.onde;
        html += '<div class="par"><span>' + esc(l.oque) + (l.media || l.nota ? '<small class="cinza">' + esc(l.nota || 'é o que o app usa na conta') + '</small>' : '') + '</span><b>' + (l.de && l.para ? '<span class="riscado">' + esc(l.de) + '</span> ' + esc(l.para) : (l.para ? '<small class="entra">entra</small>' + esc(l.para) : '<small class="sai">sai</small><span class="riscado">' + esc(l.de) + '</span>')) + '</b></div>' +
          (l.longe ? '<p class="olha">Mudou bastante. Confira se o número é esse mesmo.</p>' : '') + (l.media ? A.porqueMedia(l.media) : '');
      });
      if (p.produtos.length) {
        html += '<h3>Os seus preços' + (d.seg.canais.length > 1 ? ' em ' + esc(cn) : '') + '</h3>';
        p.produtos.slice(0, 5).forEach(function (x) {
          var igual = x.de != null && x.para != null && Math.abs(x.de - x.para) < 0.005; if (igual) parados.push(x.custoPara - x.custoDe); else mudou = true;
          html += '<div class="par"><span>' + esc(x.nome) + (x.vendas > 1 ? ', ' + C.num(x.vendas) + ' unidades' : '') + '<small class="cinza">custo ' + (Math.abs(x.custoDe - x.custoPara) < 0.005 ? brl(x.custoPara) : 'de ' + brl(x.custoDe) + ' para ' + brl(x.custoPara)) + '</small></span><b>' +
            (x.trava ? (x.trava.naoFecha ? 'não fecha' : '') : (igual || x.de == null ? brl(x.para) + (igual ? '<small class="cinza">não muda</small>' : '') : '<span class="riscado">' + brl(x.de) + '</span> ' + brl(x.para))) + '</b></div>' + (x.trava ? '<p class="sub">' + esc(x.trava.frase) + '</p>' : '') + (x.trava && x.trava.vazio ? '' : A.avisoHoje(p.novo, p.novo.itens[x.i]));
        });
        html += A.porqueParado(parados, mudou ? 'Onde não muda' : '');
        if (mais) html += '<p class="sub">E mais ' + (p.produtos.length - 5) + '.</p>';
      } else html += '<p class="sub">Os seus preços continuam iguais.</p>';
      return html;
    }
    var BOTOES = '<div class="folha-acoes"><button data-naoera>Não era isso</button><button class="btn-cheio" data-confirma data-muda>Salvar</button></div>';
    function mostraMudanca(p, d) {
      aposentar(); lembra('app', 'Mostrei para confirmar: ' + C.resumo({ linhas: p.linhas, perguntas: [] }));
      cartao = { el: por(corpoDaMudanca(p, d) + BOTOES, 'cartao'), p: p, foi: JSON.stringify(d.seg) };
    }
    // O custo caiu com a compra mais cara, por causa do preço médio: refaz o cartão com o último preço. Só vale quando a pessoa salvar.
    function usaUltimo() {
      var d = A.dados(), c = cartao, m; if (!c) return;
      d.usaUltimo = c.usaUltimo = true; m = c.p.mudancas; c.p = C.propor(m, d); c.p.mudancas = m; c.foi = JSON.stringify(d.seg); c.el.innerHTML = corpoDaMudanca(c.p, d) + BOTOES;
      lembra('app', 'A pessoa preferiu usar o último preço de compra. Mostrei de novo para confirmar.');
    }
    function confirma() {
      var d = A.dados(), c = cartao, antes = JSON.stringify(d.seg), depois, m; if (!c) return;
      if (antes !== c.foi) {                                                         // os números mudaram depois que o cartão apareceu: refaz e pede de novo
        d.usaUltimo = c.usaUltimo; m = c.p.mudancas; c.p = C.propor(m, d); c.p.mudancas = m; c.foi = antes; c.el.innerHTML = '<p class="olha">Os seus números mudaram. Confira de novo.</p>' + corpoDaMudanca(c.p, d) + BOTOES; return;
      }
      A.trocar(c.p.novo); depois = JSON.stringify(A.dados().seg); cartao = null; U.fez('conversa_mudanca');
      $('.titulo', c.el).textContent = 'Salvo'; $('.folha-acoes', c.el).outerHTML = '<div class="folha-acoes"><button data-desfaz data-muda>Desfazer</button></div>'; c.el.classList.add('salvo');
      c.el._desfaz = function () {
        if (JSON.stringify(A.dados().seg) !== depois) return A.recado('Os números já mudaram de novo. Ajuste pela tela.');
        A.trocar(JSON.parse(antes)); U.mais('fez:conversa_desfez'); $('.titulo', c.el).textContent = 'Desfeito'; c.el.classList.remove('salvo'); $('.folha-acoes', c.el).remove(); lembra('app', 'A pessoa desfez a mudança.');
      };
      lembra('app', 'A pessoa confirmou e a mudança foi salva.');
    }

    // ---------- pedido: abre a mesma conferência do pedido por foto ----------
    function mostraPedido(r, d) {
      if (!d.pedidos) return diz('Anotar pedido, por enquanto, só na Confeitaria.');
      var itens = d.seg.itens.slice(0, 500), x = L.traduzir(r, { seg: d.seg, itens: itens, canal: d.seg.canais[d.canal], clientes: G.lista('clientes', A.segmento()), hoje: hoje() }), el;
      if (!x.achou) return diz('Qual é o produto do pedido, e quantos?');
      lembra('app', 'Montei o pedido para a pessoa conferir.');                      // sem o nome: ele pode ter vindo do cadastro, e isto vai para a IA
      el = por('<b class="titulo">Montei o pedido</b><h3>' + esc(x.p.cliente_nome || 'Falta o cliente') + '</h3>' + x.p.itens.map(function (l) { return '<div class="par"><span>' + C.num(l.un) + ' ' + esc(l.nome) + '</span><b>' + brl(l.preco * l.vendas) + '</b></div>'; }).join('') +
        x.soltos.map(function (l) { return '<div class="par"><span>' + C.num(l.un) + ' ' + esc(l.nome) + '</span><b>fora do cardápio</b></div>'; }).join('') + '<p class="sub">' + (x.p.entrega_dia ? esc(T.quando(x.p)) : 'Falta o dia') + (r.modo || x.p.frete ? (x.p.modo === 'entrega' ? ', entrega' : ', retirada') : '') + '</p>' +
        '<div class="folha-acoes"><button class="btn-cheio" data-pedido data-muda>Conferir e salvar</button></div>', 'cartao');
      el._pedido = function () {
        T.rascunho(JSON.parse(JSON.stringify(x)), function () { $('.titulo', el).textContent = 'Pedido salvo'; $('.folha-acoes', el).remove(); el.classList.add('salvo'); U.mais('fez:conversa_pedido'); lembra('app', 'O pedido foi salvo.'); });
      };
    }

    // ---------- "quanto eu cobro?" ----------
    function mostraPreco(l, d) {
      var cn = d.seg.canais[d.canal]; lembra('app', 'Mostrei o preço de ' + l.map(function (i) { return d.seg.itens[i].nome; }).join(', '));
      por('<b class="titulo">O preço certo' + (d.seg.canais.length > 1 ? ' em ' + esc(cn.nome) : '') + '</b>' + l.map(function (i) {
        var it = d.seg.itens[i], r = M.preco(d.seg, it, cn), nao = C.semPreco(d.seg, it, cn);
        return '<div class="par"><span>' + esc(it.nome) + (it.porVenda > 1 ? ', ' + C.num(it.porVenda) + ' unidades' : '') + (nao && nao.vazio ? '' : '<small class="cinza">custo ' + brl(r.custoVenda) + '</small>') + '</span><b>' + (nao ? (nao.naoFecha ? 'não fecha' : '') : brl(r.preco) + '<small>sobra ' + brl(r.lucro) + '</small>') + '</b></div>' + (nao ? '<p class="sub">' + esc(nao.frase) + '</p>' : '') + (nao && nao.vazio ? '' : A.avisoHoje(d.seg, it));
      }).join('') + (A.usaMedia(d.seg) ? '<p class="sub">Conta pelo preço médio das compras.</p>' : ''), 'cartao');
    }

    caixa.oninput = crescer;
    // No computador, Enter envia. No celular, Enter pula linha, como a pessoa espera.
    caixa.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('[data-manda]', cam).click(); } };
    cam.onclick = function (e) {
      var b = e.target.closest('button'), f; if (!b) return; f = b.closest('.fala');
      var x = $('[data-fechar].armado', cam); if (x && x !== b) { x.classList.remove('armado'); x.textContent = 'Fechar'; }
      if (b.hasAttribute('data-fechar')) {
        if (cartao && !b.classList.contains('armado')) { b.classList.add('armado'); b.textContent = 'Sair sem salvar?'; return; }
        vez++; return A.tirarCamada(cam);
      }
      if (b.hasAttribute('data-manda')) return manda(caixa.value);
      if (b.hasAttribute('data-exemplo')) { caixa.value = b.textContent; crescer(); caixa.focus(); return; }
      if (b.hasAttribute('data-responde')) return manda(b.textContent);
      if (b.hasAttribute('data-cadastra')) return A.cadastrar(b.getAttribute('data-cadastra'), function (x) { b.outerHTML = '<span class="feito">' + esc(x.nome) + ' está na lista</span>'; });
      if (b.hasAttribute('data-naoera')) { aposentar(); U.mais('fez:conversa_naoera'); lembra('app', 'A pessoa disse que não era isso. Nada foi salvo.'); por('<p>Nada foi salvo. Escreva de outro jeito, com o nome do produto e o número.</p>'); caixa.focus(); return; }
      if (b.hasAttribute('data-usaultimo')) return usaUltimo();
      if (b.hasAttribute('data-confirma')) return confirma();
      if (b.hasAttribute('data-desfaz')) return f._desfaz();
      if (b.hasAttribute('data-pedido')) return f._pedido();
    };
    if (window.matchMedia('(pointer:fine)').matches) caixa.focus();
  }

  return { abrir: abrir, botao: '<button class="fala-op" data-conversar data-muda>Assistente</button>' };
};
