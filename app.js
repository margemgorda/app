// App da Margem Gorda: código no e-mail para criar a conta, senha para voltar, e os números guardados na nuvem.
// Veio do protótipo da etapa 0 (manual_precificacao/app/prototipo); a conta é a mesma, em motor.js.
(function () {
  'use strict';
  var M = MGMotor, V = MGValida, N = MGNuvem, U = MGUso;

  var OUTRO = {
    id: 'outro', nome: 'Outro negócio', cor: ['#132A44', '#0E9F6E'],
    config: { imposto: 0, horaModo: 'manual', valorHora: 20, horasSemana: 40, semanas: 4.33, profissionais: 1, ocupacao: 0.7 },
    custosFixos: [], equipamentos: [], insumos: [], itens: [],
    canais: [
      { nome: 'Pix ou dinheiro', comissao: 0, pagamento: 0, taxaFixa: 0, margem: 0.3, entrega: false, obs: '' },
      { nome: 'Cartão', comissao: 0, pagamento: 0.04, taxaFixa: 0, margem: 0.3, entrega: false, obs: 'Taxa média da maquininha: troque pela sua.' }
    ]
  };

  var ROTULOS = {
    rende: 'Rende quantas unidades?', porVenda: 'O preço é para quantas unidades?', minutos: 'Quanto tempo leva? (minutos)',
    emb: 'Embalagem (R$)', embEntrega: 'Embalagem para entrega (R$)', custoDireto: 'Quanto você paga nele? (R$)',
    outros: 'Outros custos por venda (R$)', comissaoProf: 'Comissão do profissional (%)',
    margem: 'Margem só deste item (%)', precoHoje: 'Quanto você cobra hoje? (R$)', categoria: 'Categoria'
  };
  // receita: o ramo faz receita que rende várias unidades. preparo: o ramo tem o que a pessoa faz (massa, recheio).
  var TERMOS = {
    confeitaria: { pedidos: true, insumos: 'Insumos', insumo: 'insumo', rende: 'porções', itens: 'Cardápio', item: 'produto', receita: true, aoLado: /ifood/i,
      pergunta: 'O que você vende?', exemplo: 'Ex.: brigadeiro de Ninho', oque: 'O que vai nele?', base: 'Conte a receita inteira, do jeito que você faz.',
      preparo: 'Massas, recheios e coberturas. Mudou um deles, todos os produtos que usam se refazem.', exPreparo: 'massa de brigadeiro',
      campos: ['rende', 'minutos', 'porVenda', 'emb', 'precoHoje'], lados: { faz: ['rende', 'minutos'], vende: ['porVenda', 'emb', 'precoHoje'] }, marque: 'Marque o que entra na receita. A quantidade e a caixa da venda vêm depois.',
      rotulos: { rende: 'Quantas unidades a receita faz?' }, dicas: { rende: 'ex.: 1 bolo, 8 potes, 100 brigadeiros', minutos: 'a receita inteira, com enrolar e embalar', emb: 'se não está na receita' },
      desc: 'Bolos, doces e encomendas' },
    hamburgueria: { insumos: 'Insumos', insumo: 'insumo', rende: 'porções', itens: 'Cardápio', item: 'lanche', aoLado: /ifood/i,
      pergunta: 'Qual é o lanche?', exemplo: 'Ex.: X-Tudo', oque: 'O que vai nele?', base: 'Conte 1 lanche.',
      campos: ['emb', 'embEntrega', 'precoHoje'], rotulos: { emb: 'Embalagem no balcão (R$)' }, desc: 'Lanches, balcão e delivery' },
    barbearia: { agenda: true, insumos: 'Insumos', insumo: 'insumo', rende: 'usos', itens: 'Serviços', item: 'serviço', medida: 'uso',
      pergunta: 'Qual é o serviço?', exemplo: 'Ex.: corte e barba', oque: 'O que você gasta nele?', base: 'Conte 1 atendimento.',
      campos: ['minutos', 'comissaoProf', 'precoHoje'], rotulos: { minutos: 'Quanto tempo dura? (minutos)', comissaoProf: 'Comissão do barbeiro (%)' },
      desc: 'Preço pela hora da cadeira' },
    beleza: { agenda: true, insumos: 'Materiais', insumo: 'material', rende: 'atendimentos', itens: 'Serviços', item: 'serviço', medida: 'uso',
      pergunta: 'Qual é o serviço?', exemplo: 'Ex.: manicure', oque: 'O que você gasta nele?', base: 'Conte 1 atendimento.',
      campos: ['minutos', 'categoria', 'precoHoje'], rotulos: { minutos: 'Quanto tempo dura? (minutos)' }, desc: 'Unhas, cílios, estética' },
    vendas_online: { semInsumos: true, itens: 'Produtos', item: 'produto', pergunta: 'Qual é o produto?', exemplo: 'Ex.: capinha de celular',
      campos: ['custoDireto', 'emb', 'outros', 'margem', 'precoHoje'],
      rotulos: { outros: 'Frete, anúncio e outros por venda (R$)', margem: 'Margem desejada (%)' }, desc: 'Shopee, Mercado Livre e outros' },
    outro: { insumos: 'Insumos', insumo: 'insumo', rende: 'usos', itens: 'Produtos e serviços', item: 'item',
      pergunta: 'O que você vende?', exemplo: 'Ex.: vela aromática', oque: 'O que entra nele?', base: '',
      campos: ['custoDireto', 'rende', 'porVenda', 'minutos', 'emb', 'outros', 'precoHoje'], rotulos: {}, desc: 'Monte do seu jeito' }
  };
  var PCT = { comissaoProf: 1, margem: 1 };

  // ---------- estado ----------
  // Uma cópia por conta neste aparelho. base = versão da nuvem que este aparelho conhece; sujo = mudou aqui e ainda não subiu.
  var conta = null;
  var estado = novoEstado();
  var memo = {};
  var aba = 'precos';
  function novoEstado() { return { atual: null, dados: {}, base: {}, sujo: {}, enviando: {}, situacao: null, carregado: false }; }
  function chave() { return 'mg_app_v1_' + conta.id; }
  function lerLocal() { try { return JSON.parse(localStorage.getItem(chave())); } catch (e) { return null; } }
  function guardarLocal() { try { localStorage.setItem(chave(), JSON.stringify(estado)); } catch (e) { recado('Este aparelho está sem espaço. Os seus números sobem para a nuvem quando tiver internet.'); } }
  function lembrar() { memo = {}; Object.keys(estado.dados).forEach(function (k) { memo[k] = JSON.stringify(estado.dados[k]); }); }
  function gravar() {
    Object.keys(estado.dados).forEach(function (k) {
      var j = JSON.stringify(estado.dados[k]);
      if (j !== memo[k]) { estado.sujo[k] = true; memo[k] = j; }
    });
    guardarLocal(); agendarEnvio(700);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function modelo(id) { return id === 'outro' ? clone(OUTRO) : MGComArvore(MG_SEGMENTOS.filter(function (s) { return s.id === id; })[0]); }
  function seg() { return estado.dados[estado.atual]; }
  function termos() { return TERMOS[estado.atual] || TERMOS.outro; }
  function casa() { return termos().agenda ? 'agenda' : 'pedidos'; }      // onde o app abre para quem já anotou alguma coisa
  function rotulo(c) { return termos().rotulos[c] || ROTULOS[c]; }
  function plural(p) { return { 'produto': 'produtos', 'lanche': 'lanches', 'serviço': 'serviços', 'item': 'itens' }[p] || p; }

  // ---------- números ----------
  function num(s) {
    s = String(s == null ? '' : s).trim().replace(/\s|R\$|%/g, '');
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var v = parseFloat(s);
    return isFinite(v) ? v : 0;
  }
  function brl(v) { return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function nfmt(v) { return v == null || v === '' ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 4, useGrouping: false }); }
  function dfmt(v) { return v == null || v === '' ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4, useGrouping: false }); }   // dinheiro dentro de campo: 9,90
  function pfmt(v) { return v == null || v === '' ? '' : nfmt(Math.round(Number(v) * 10000) / 100); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  // ---------- moldura ----------
  function pintar() {
    var s = seg();
    var cor = s ? s.cor : ['#132A44', '#0E9F6E'];
    document.documentElement.style.setProperty('--escuro', cor[0]);
    document.documentElement.style.setProperty('--destaque', cor[1]);
    $('meta[name=theme-color]').setAttribute('content', cor[0]);
    $('#topo-seg').textContent = s ? s.nome : ''; pintarMarca(s && s.loja);
    pintarFaixa(); $('#tela').setAttribute('data-uso', 'escolher_ramo');
    if (!s) { telaInicio(); $('#abas').innerHTML = ''; return; }
    var t = termos();
    var abas = [['precos', 'Preços']];
    if (!t.semInsumos) abas.push(['insumos', t.insumos]);
    if (t.pedidos) { abas.unshift(['pedidos', 'Pedidos'], ['producao', 'Produção']); abas.push(['ajustes', 'Ajustes']); }
    else if (t.agenda) { abas.unshift(['agenda', 'Agenda'], ['clientes', 'Clientes']); abas.push(['ajustes', 'Ajustes']); }
    else abas.push(['canais', 'Canais'], ['ajustes', 'Ajustes']);
    // Trocou de negócio: a aba que não existe no novo vira a parecida ou Preços.
    if (!t.pedidos && (aba === 'pedidos' || aba === 'producao')) aba = t.agenda ? 'agenda' : 'precos';
    if (!t.agenda && (aba === 'agenda' || aba === 'clientes')) aba = t.pedidos ? 'pedidos' : 'precos';
    var guardaCanais = t.pedidos || t.agenda;      // cinco abas embaixo: os canais moram em Ajustes
    if (t.semInsumos && aba === 'insumos') aba = 'precos';
    $('#abas').innerHTML = abas.map(function (a) {
      return '<button data-aba="' + a[0] + '" class="' + (a[0] === aba || (a[0] === 'ajustes' && (aba === 'contas' || (guardaCanais && aba === 'canais'))) ? 'on' : '') + '">' + a[1] + '</button>';
    }).join('');
    ({ pedidos: T.pedidos, producao: T.producao, agenda: AG.agenda, clientes: AG.clientes, precos: telaPrecos, insumos: telaInsumos, canais: telaCanais, ajustes: telaAjustes, contas: K.tela })[aba]();
    $('#tela').setAttribute('data-uso', aba === 'pedidos' ? T.vista() : (aba === 'agenda' ? AG.vista() : (aba === 'insumos' && t.preparo ? subaba : aba)));
    // Dentro de Ajustes moram as contas do mês e, com pedidos ou agenda na barra de baixo, também os canais.
    if (aba === 'ajustes' || aba === 'contas' || (guardaCanais && aba === 'canais')) $('#tela h1').insertAdjacentHTML('afterend', '<div class="sub-abas">' + [['ajustes', 'Geral']].concat(guardaCanais ? [['canais', 'Canais']] : [], [['contas', 'Contas do mês']]).map(function (a) {
      return '<button data-aba="' + a[0] + '" class="' + (a[0] === aba ? 'on' : '') + '">' + a[1] + '</button>';
    }).join('') + '</div>');
    if (MG_CONFIG.conversa && aba !== 'ajustes' && aba !== 'canais' && aba !== 'contas') $('#tela').insertAdjacentHTML('beforeend', F.botao);
    if (travado()) $$('#tela input:not(#aj_uso), #tela select').forEach(function (el) { el.disabled = true; });
  }
  // O nome da loja no alto do app. O título da página também muda: é o nome que o celular sugere ao pôr o app na tela inicial.
  var TITULO = document.title;
  function pintarMarca(loja) {
    var el = $('#topo .logo');
    el.className = 'logo' + (loja ? ' loja' : '');
    el.innerHTML = (loja ? '<b>' + esc(loja) + '</b><small>' : '') + 'Margem <em>Gorda</em>' + (loja ? '</small>' : '');
    document.title = loja || TITULO;
  }
  function nomeLoja(v) { return String(v || '').replace(/[*\s]+/g, ' ').trim().slice(0, 40); }   // o * vira negrito no WhatsApp
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-aba]');
    if (b) { aba = b.getAttribute('data-aba'); pintar(); window.scrollTo(0, 0); }
    else if (e.target.closest('[data-conversar]')) F.abrir();
  });

  // ---------- início ----------
  var digitouLoja = '';      // a tela pode se refazer enquanto os números chegam da nuvem: o que a pessoa já escreveu fica
  function telaInicio() {
    var escrevendo = document.activeElement && document.activeElement.id === 'i_loja';
    var ids = MG_SEGMENTOS.map(function (s) { return s.id; }).concat(['outro']);
    var loja = Object.keys(estado.dados).map(function (k) { return estado.dados[k].loja; }).filter(Boolean)[0] || ''; loja = digitouLoja || loja;
    $('#tela').innerHTML =
      '<h1>Qual é o seu negócio?</h1>' +
      '<p class="sub">O app já abre com números de exemplo do seu ramo. Troque pelos seus e o preço se refaz na hora.</p>' +
      (travado() ? '' : '<label for="i_loja">Nome da sua loja <small>se quiser</small></label><input type="text" id="i_loja" maxlength="40" autocomplete="organization" value="' + esc(loja) + '"><p class="sub rotulo">E o que você faz?</p>') +
      '<div class="negocios">' + ids.map(function (id) {
        var s = id === 'outro' ? OUTRO : MG_SEGMENTOS.filter(function (x) { return x.id === id; })[0];
        var tem = estado.dados[id] ? ' (seus dados)' : '';
        return '<button class="negocio" data-neg="' + id + '" style="--cor:' + s.cor[1] + '"><b>' + esc(s.nome) + '</b><span>' +
          esc(TERMOS[id].desc + tem) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="aviso">Números de exemplo: faça a conta com os seus.</p>' +
      '<p class="sub centro">Você entrou como ' + esc(conta.email) + '. <button class="link" data-sair>Sair</button></p>' +
      // Com o teste terminado, quem não escolheu ramo não abre nenhum e não chega aos Ajustes: apaga a conta por aqui.
      (travado() ? '<p class="sub centro"><button class="link" data-apagar-conta>Apagar a minha conta</button></p>' +
        '<p class="sub centro"><a href="privacidade.html" target="_blank" rel="noopener">Privacidade: o que a gente guarda</a></p>' : '');
    var cl = $('#i_loja');
    if (cl) { cl.oninput = function () { digitouLoja = cl.value; }; if (escrevendo) { cl.focus(); cl.setSelectionRange(cl.value.length, cl.value.length); } }
    $$('[data-neg]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-neg');
        if (!estado.dados[id]) {
          if (travado()) { recado(fraseTrava()); return; }
          estado.dados[id] = modelo(id);
        }
        var nome = $('#i_loja') ? nomeLoja($('#i_loja').value) : ''; digitouLoja = '';
        if (nome) estado.dados[id].loja = nome;
        estado.atual = id; aba = 'precos'; gravar(); pintar();
      };
    });
  }

  // ---------- preços: um canal por vez, um preço por item ----------
  function canalVisto(s) { var c = (estado.canalVisto || {})[estado.atual] || 0; return c < s.canais.length ? c : 0; }
  // O segundo preço, ao lado: nos ramos com iFood já vem ele. Fica guardado no aparelho, como o canal visto. -1 = sem comparar.
  function canalAoLado(s, ci) {
    var quer = (estado.aoLado || {})[estado.atual], i;
    if (quer === '') return -1;
    for (i = 0; i < s.canais.length; i++) if (i !== ci && (quer ? s.canais[i].nome === quer : termos().aoLado && termos().aoLado.test(s.canais[i].nome))) return i;
    return -1;
  }
  function folhaAoLado() {
    var s = seg(), ci = canalVisto(s), li = canalAoLado(s, ci);
    abrirFolha(topoFolha('Comparar com qual canal?') + '<p class="sub">O preço dele aparece ao lado de ' + esc(s.canais[ci].nome) + '.</p>' + s.canais.map(function (c, i) {
      return i === ci ? '' : '<button class="op' + (i === li ? ' on' : '') + '" data-aolado="' + i + '" aria-pressed="' + (i === li) + '">' + esc(c.nome) + '</button>';
    }).join('') + '<button class="btn-linha" data-aolado="-1">Não comparar</button>', 'comparar');
    $('#folha').onclick = function (e) {
      if (e.target.closest('[data-fechar]') || e.target === this) return fecharFolha();
      var b = e.target.closest('[data-aolado]'); if (!b) return;
      var i = +b.getAttribute('data-aolado');
      estado.aoLado = estado.aoLado || {}; estado.aoLado[estado.atual] = i < 0 ? '' : s.canais[i].nome;
      guardarLocal(); fecharFolha(); pintar();
    };
  }
  // O preço de um item num canal, do jeito que aparece na lista.
  function precoCurto(s, it, cn) {
    var r = M.preco(s, it, cn);
    return !r.viavel ? '<span class="nao">não fecha</span>' : (r.foraDaFaixa ? '<span class="nao">não serve</span>' : brl(r.preco) + '<small>sobra ' + brl(r.lucro) + '</small>');
  }
  function telaPrecos() {
    var s = seg(), t = termos(), ci = canalVisto(s), cn = s.canais[ci], li = canalAoLado(s, ci), dois = li >= 0;
    var html = '<h1>' + esc(t.itens) + '</h1>' + (s.canais.length > 1 ? '<p class="sub">Onde você vai vender?</p><div class="canais-vista">' + s.canais.map(function (c, i) {
      return '<button data-ver="' + i + '" class="' + (i === ci ? 'on' : '') + '" aria-pressed="' + (i === ci) + '">' + esc(c.nome) + '</button>';
    }).join('') + '</div>' + (s.itens.length ? '<p class="sub compara">' + (dois ? 'Ao lado: <b>' + esc(s.canais[li].nome) + '</b> ' : '') + '<button class="link" data-comparar>' + (dois ? 'Trocar' : 'Ver dois preços lado a lado') + '</button></p>' : '') : '');
    if (s.itens.length && usaMedia(s)) html += '<p class="sub compara">Conta pelo <b>preço médio</b> das compras. <button class="link" data-qualpreco>Mudar</button></p>';
    if (!s.itens.length) html += '<div class="card vazio">Toque em + Novo ' + esc(t.item) + ' para começar.</div>';
    s.itens.forEach(function (it, i) {
      var c = M.custos(s, it), r = M.preco(s, it, cn), dir, sub = '';
      if (semCusto(it, c)) { dir = ''; sub = 'Falta dizer o que vai nele. Toque para montar.'; }
      else if (!r.viavel) { dir = '<span class="nao">não fecha</span>'; sub = 'As taxas e a margem deste canal passam de 100%.'; }
      else if (r.foraDaFaixa) { dir = ''; sub = 'Este canal não serve para o preço deste ' + t.item + '.'; }
      else {
        dir = brl(r.preco) + '<small>sobra ' + brl(r.lucro) + '</small>';
        sub = 'custo ' + brl(r.custoVenda) + (it.porVenda > 1 ? ', ' + nfmt(it.porVenda) + ' unidades' : '') + (r.precoHora != null ? ', ' + brl(r.precoHora) + ' por hora' : '');
      }
      var par = dois && !semCusto(it, c);
      if (par) sub = 'custo ' + brl(r.custoVenda) + (it.porVenda > 1 ? ', ' + nfmt(it.porVenda) + ' unidades' : '');
      html += '<div class="card toque" data-item="' + i + '"><div class="linha-preco"><div><b>' + esc(it.nome) + '</b><span>' + esc(sub) + '</span></div>' + (par ? '' : '<div class="preco">' + dir + '</div>') + '</div>' +
        (par ? '<div class="dois-precos"><div><span>' + esc(cn.nome) + '</span><div class="preco">' + precoCurto(s, it, cn) + '</div></div><div><span>' + esc(s.canais[li].nome) + '</span><div class="preco ao-lado">' + precoCurto(s, it, s.canais[li]) + '</div></div></div>' : '') +
        (semCusto(it, c) ? '' : avisoHoje(s, it)) + '</div>';
    });
    html += '<button class="btn-cheio mais" id="novo-item">+ Novo ' + esc(t.item) + '</button>' + (s.itens.length ? '<p class="sub centro"><button class="link" data-promocao>Vai dar desconto? Veja quanto custa</button></p>' : '');
    $('#tela').innerHTML = html;
    $$('[data-ver]').forEach(function (b) {
      b.onclick = function () {
        var rolou = $('.canais-vista').scrollLeft;
        estado.canalVisto = estado.canalVisto || {}; estado.canalVisto[estado.atual] = +b.getAttribute('data-ver');
        guardarLocal(); pintar(); $('.canais-vista').scrollLeft = rolou;
      };
    });
    $$('[data-item]').forEach(function (el) { el.onclick = function () { folhaItem(+el.getAttribute('data-item')); }; });
    $('#novo-item').onclick = camadaNovoItem;
    if ($('[data-comparar]')) $('[data-comparar]').onclick = folhaAoLado;
    if ($('[data-qualpreco]')) $('[data-qualpreco]').onclick = function () { $('[data-aba=insumos]').click(); var c = $('[data-conta]'); if (c) c.closest('.card').scrollIntoView({ block: 'center' }); };
  }

  // "Você cobra R$ X; o certo é R$ Y", no canal em que ela cobra esse preço.
  function avisoHoje(s, it) {
    if (it.precoHoje == null || it.precoHoje === '') return '';
    var ci = Math.min(+it.canalHoje || 0, s.canais.length - 1);
    var cn = s.canais[ci], r = M.preco(s, it, cn);
    if (!r.viavel) return '';
    var cls = r.alertaHoje === 'abaixo do custo' ? 'mal' : (r.alertaHoje === 'ok' ? '' : 'meio');
    var txt = r.alertaHoje === 'ok' ? 'está no preço certo ou acima' : (r.alertaHoje === 'abaixo do custo' ? 'abaixo do custo: ' + (r.sobraHoje + r.partes.maoDeObra / (+it.rende || 1) * (+it.porVenda || 1) >= 0 ? 'não paga a sua hora inteira' : 'cada venda dá prejuízo') : 'abaixo do sugerido');
    return '<div class="hoje ' + cls + '">Você cobra ' + brl(it.precoHoje) + (s.canais.length > 1 ? ' (' + esc(cn.nome) + ')' : '') +
      '; o certo é ' + brl(r.preco) + '. ' + txt.charAt(0).toUpperCase() + txt.slice(1) + '. Sobra hoje: ' + brl(r.sobraHoje) + ' por venda.</div>';
  }

  function campoTexto(id, rot, val, dica) {
    return '<label for="' + id + '">' + esc(rot) + (dica ? ' <small>' + esc(dica) + '</small>' : '') + '</label>' +
      '<input type="text" id="' + id + '" value="' + esc(val) + '" inputmode="' + (/^(f_nome|f_cat|f_compra|f_obs)/.test(id) ? 'text' : 'decimal') + '">';
  }

  // ---------- camadas: uma tela por cima da outra, sem perder o que está embaixo ----------
  // uso = o nome da tela na contagem (uso.js). Cadastro novo termina em _novo ou _nova: assim dá para ver onde a pessoa desiste.
  function camada(html, uso) {
    var d = document.createElement('div'); d.className = 'folha camada'; d.setAttribute('role', 'dialog'); d.setAttribute('data-uso', uso || 'outra');
    d.innerHTML = '<div class="folha-in">' + html + '</div>';
    document.body.appendChild(d); document.body.style.overflow = 'hidden';
    return d;
  }
  function tirarCamada(d) {
    U.fechou(d); d.remove();
    if (!temFolha()) { document.body.style.overflow = ''; setTimeout(depoisDaFolha, 0); }
  }
  function temFolha() { return !$('#folha').hidden || !!$('.camada'); }
  function topoFolha(titulo) { return '<div class="folha-topo"><h2>' + esc(titulo) + '</h2><button class="btn-mini" data-fechar>Fechar</button></div>'; }
  var sequencia = 0;
  function campoC(nome, rot, val, dica, texto) {
    var id = 'c' + (++sequencia);
    return '<div><label for="' + id + '">' + esc(rot) + (dica ? ' <small>' + esc(dica) + '</small>' : '') + '</label><input type="text" id="' + id + '" data-c="' + nome +
      '" value="' + esc(val) + '" inputmode="' + (texto ? 'text' : 'decimal') + '" autocomplete="off"></div>';
  }
  function campoMedida(atual, lista) {
    var id = 'c' + (++sequencia);
    return '<div><label for="' + id + '">Medida</label><select id="' + id + '" data-c="medida">' + lista.map(function (m) {
      return '<option value="' + m[0] + '"' + (m[0] === atual ? ' selected' : '') + '>' + esc(m[1]) + '</option>';
    }).join('') + '</select></div>';
  }
  function erroEm(cam, frase) {
    var el = $('.erro', cam);
    if (!frase) { if (el) el.remove(); return false; }
    U.aviso(frase);
    if (!el) { el = document.createElement('p'); el.className = 'erro'; el.setAttribute('role', 'alert'); $('.folha-acoes', cam).before(el); }
    el.textContent = frase; el.scrollIntoView({ block: 'center' });
    return true;
  }
  // Falta um campo só: o aviso sai embaixo dele, com o cursor dentro. Some quando a pessoa digita.
  function erroNoCampo(campo, frase) {
    if (!frase) return false;
    U.aviso(frase);
    var id = campo.id + '_erro', el = document.getElementById(id);
    if (!el) {
      var outro = $('.erro', campo.closest('.folha')); if (outro) outro.remove();
      el = document.createElement('p'); el.id = id; el.className = 'erro'; el.setAttribute('role', 'alert'); campo.after(el);
      campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', id);
      campo.addEventListener('input', function () { el.remove(); campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }, { once: true });
    }
    el.textContent = frase; campo.focus(); campo.scrollIntoView({ block: 'center' });
    return true;
  }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function repetido(lista, idx, nome, oQue) {
    var antes = idx >= 0 ? semAcento(lista[idx].nome) : null, n = semAcento(nome);
    return n !== antes && lista.some(function (x, i) { return i !== idx && semAcento(x.nome) === n; }) ? 'Já existe ' + oQue + ' com esse nome.' : '';
  }
  function maiuscula(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function brlFino(v) { return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 1 ? 4 : 2 }); }
  function preparos(s) { return s.preparos || []; }
  function porId(lista, id) { return lista.filter(function (x) { return x.id === id; })[0]; }
  function preparosCom(s, insumo) { return preparos(s).filter(function (p) { return p.ficha.some(function (l) { return l.insumo === insumo; }); }); }
  // Itens que usam um insumo (direto ou por dentro de um preparo) ou um preparo.
  function itensCom(s, tipo, id) {
    var ps = tipo === 'preparo' ? [id] : preparosCom(s, id).map(function (p) { return p.id; });
    return s.itens.filter(function (it) {
      return (it.ficha || []).some(function (l) { return (tipo === 'insumo' && l.insumo === id) || (l.preparo && ps.indexOf(l.preparo) >= 0); });
    });
  }
  function quantos(n, um) { return n + ' ' + (n === 1 ? um : (um === 'receita' ? 'receitas' : plural(um))); }
  function precosDe(s, itens) { return itens.map(function (it) { return s.canais.map(function (cn) { return M.preco(s, it, cn); }); }); }

  // ---------- medidas: guarda em g, ml ou unidade; quem compra escolhe kg e litro ----------
  var MEDE = { g: 'g', ml: 'ml', unidade: 'un', 'porção': 'porção', receita: 'receita' };
  function un(x) { return x && MEDE[x.medida] || ''; }
  function fina(m) { return m === 'g' || m === 'ml'; }
  function paraGuardar(q, m) { return m === 'kg' ? [q * 1000, 'g'] : (m === 'litro' ? [q * 1000, 'ml'] : [q, m]); }
  function paraMostrar(q, m) { return fina(m) && q >= 1000 ? [q / 1000, m === 'g' ? 'kg' : 'litro'] : [q, m]; }
  // O que muda a cada toque no + e no -.
  function passoDe(x, q, sobe) {
    if (x && fina(x.medida)) { var p = sobe ? (q < 100 ? 10 : (q < 1000 ? 50 : 100)) : (q <= 100 ? 10 : (q <= 1000 ? 50 : 100)); return Math.max(sobe ? p : 5, q + (sobe ? p : -p)); }
    if (sobe) return q < 1 ? Math.min(1, q * 2) : q + 1;
    return q > 1 ? Math.max(0.5, q - 1) : Math.max(0.25, q / 2);
  }
  // Em g e ml a quantidade começa em branco: um número já posto passaria sem ninguém reparar e o preço sairia errado.
  function faltaQtd(d) {
    var s = seg(), l = (d.ficha || []).filter(function (y) { return !(y.qtd > 0); })[0], x = l && acharChave(s, chaveDe(l));
    return l ? 'Diga quanto vai de ' + (x ? x.nome : 'cada um') + '.' : '';
  }
  function acharChave(s, k) { k = k.split(':'); return porId(k[0] === 'preparo' ? preparos(s) : s.insumos, k.slice(1).join(':')); }
  function chaveDe(l) { return l.preparo ? 'preparo:' + l.preparo : 'insumo:' + l.insumo; }
  function porNaFicha(ficha, k) {
    var x = acharChave(seg(), k), l = { qtd: x && fina(x.medida) ? 0 : 1 }, tipo = k.split(':')[0];
    l[tipo] = x.id;
    if (tipo === 'preparo') ficha.splice(ficha.filter(function (y) { return y.preparo; }).length, 0, l); else ficha.push(l);
  }

  // ---------- escolher o que vai: uma lista só, com busca. Não achou, cadastra ali mesmo ----------
  function escolha(caixa, marcados, o) {
    var s = seg(), t = termos(), comPreparo = !o.ehPreparo && !!t.preparo;
    caixa.innerHTML = '<input type="text" data-c="busca" placeholder="Buscar" aria-label="Buscar" autocomplete="off"><div class="escolhidos"></div><div class="lista-escolha"></div>';
    var busca = $('[data-c=busca]', caixa);
    function linha(tipo, x) {
      var k = tipo + ':' + x.id, ja = (o.jaTem || []).indexOf(k) >= 0, on = marcados.indexOf(k) >= 0;
      return '<button class="op' + (on ? ' on' : '') + '" data-op="' + esc(k) + '"' + (ja ? ' disabled' : '') + ' aria-pressed="' + on + '"><span>' + esc(x.nome) + (ja ? '<small>já está aqui</small>' : (tipo === 'preparo' ? '' : '<small>' + esc(x.compra ? x.compra + ' por ' : '') + brl(x.preco) + '</small>')) + '</span><i class="bola"></i></button>';
    }
    function cadastrar(nome) {
      return '<div class="criar"><p>' + (nome ? '<b>' + esc(nome) + '</b> ainda não está na sua lista.' : 'Não achou? Cadastre aqui.') + '</p><div><button data-muda data-cria="insumo">' +
        (comPreparo ? 'Eu compro' : 'Cadastrar') + '</button>' + (comPreparo ? '<button data-muda data-cria="preparo">Eu faço</button>' : '') + '</div></div>';
    }
    function pintarLista() {
      var b = semAcento(busca.value);
      function serve(x) { return semAcento(x.nome).indexOf(b) >= 0; }
      var ps = comPreparo ? preparos(s).filter(serve) : [], is = s.insumos.filter(serve);
      var igual = b && ps.concat(is).some(function (x) { return semAcento(x.nome) === b; });
      $('.escolhidos', caixa).innerHTML = marcados.map(function (k) { return '<button data-tirar="' + esc(k) + '" aria-label="Tirar ' + esc(acharChave(s, k).nome) + '">' + esc(acharChave(s, k).nome) + '<i>x</i></button>'; }).join('');
      $('.lista-escolha', caixa).innerHTML = (b && !igual ? cadastrar(maiuscula(busca.value)) : '') +
        (ps.length ? '<h3>Você faz</h3>' + ps.map(function (x) { return linha('preparo', x); }).join('') : '') +
        (is.length ? (ps.length || comPreparo ? '<h3>Você compra</h3>' : '') + is.map(function (x) { return linha('insumo', x); }).join('') : '') + (b ? '' : cadastrar(''));
      o.mudou(marcados.length);
    }
    busca.oninput = function (e) { e.stopPropagation(); pintarLista(); };
    caixa.onclick = function (e) {
      var op = e.target.closest('[data-op],[data-tirar]'), cria = e.target.closest('[data-cria]');
      if (op) {
        var k = op.getAttribute('data-op') || op.getAttribute('data-tirar'), i = marcados.indexOf(k);
        if (i >= 0) marcados.splice(i, 1); else { marcados.push(k); if (busca.value) busca.value = ''; }
        pintarLista();
      } else if (cria) {
        var tipo = cria.getAttribute('data-cria');
        (tipo === 'preparo' ? camadaPreparo : camadaInsumo)(-1, { nome: maiuscula(busca.value), volta: function (novo) { if (novo) { marcados.push(tipo + ':' + novo.id); busca.value = ''; } pintarLista(); } });
      }
    };
    pintarLista();
  }
  function camadaEscolha(ficha, ehPreparo, pronto) {
    var marcados = [], cam = camada(topoFolha('O que mais vai aqui?') + '<div data-lista></div><div class="folha-acoes"><button class="btn-cheio" data-ok disabled>Marque na lista</button></div>', 'escolher');
    escolha($('[data-lista]', cam), marcados, { ehPreparo: ehPreparo, jaTem: ficha.map(chaveDe), mudou: function (n) {
      var ok = $('[data-ok]', cam); ok.disabled = !n; ok.textContent = n ? 'Adicionar (' + n + ')' : 'Marque na lista';
    } });
    cam.onclick = function (e) {
      if (e.target === cam || e.target.closest('[data-fechar]')) return tirarCamada(cam);
      if (e.target.closest('[data-ok]')) { tirarCamada(cam); pronto(marcados); }
    };
  }

  // ---------- árvore: o que compõe um item ou um preparo, com a quantidade de cada um ----------
  function montarArvore(caixa, dono, ehPreparo, mudou) {
    var s = seg(), t = termos(), abertos = {};
    dono.ficha = dono.ficha || [];
    function oDaLinha(l) { return l.preparo ? porId(preparos(s), l.preparo) : porId(s.insumos, l.insumo); }
    function folhinha(nome, sub, v) { return '<div class="folhinha"><span>' + esc(nome) + '<small>' + esc(sub) + '</small></span><b>' + brl(v) + '</b></div>'; }
    function galho(p, qtd) {
      var parte = qtd / (p.rende || 1);
      return p.ficha.map(function (l) {
        var x = porId(s.insumos, l.insumo), q = l.qtd * parte;
        return x ? folhinha(x.nome, un(x) ? nfmt(q) + ' ' + un(x) : nfmt(q) + ' x ' + brlFino(M.custoUso(x, s)), q * M.custoUso(x, s)) : '';
      }).join('') + (+p.minutos ? folhinha('Tempo para fazer', nfmt(p.minutos * parte) + ' min', p.minutos * parte / 60 * M.valorHora(s)) : '');
    }
    function pintarNos() {
      caixa.innerHTML = '<div class="arvore"><div class="raiz"><b><span data-raiz></span><small data-inteira hidden>custo da receita inteira</small></b><span data-total></span></div>' +
        dono.ficha.map(function (l, i) {
          var x = oDaLinha(l), p = l.preparo && x, nome = x ? x.nome : 'Apagado';
          return '<div class="no' + (p ? ' no-preparo' : '') + '"><div class="no-linha"><button class="no-nome" ' + (p ? 'data-abre="' + i + '" aria-expanded="' + !!abertos[l.preparo] + '"' : 'data-insumo="' + i + '"') + '>' +
            (p ? '<i class="seta' + (abertos[l.preparo] ? ' aberta' : '') + '"></i>' : '') + esc(nome) + '</button><span class="no-custo" data-custo="' + i + '"></span>' +
            '<div class="qt"><button data-menos="' + i + '" aria-label="Menos ' + esc(nome) + '">-</button><input type="text" inputmode="decimal" data-qtd="' + i + '" value="' + (l.qtd ? nfmt(l.qtd) : '') + '" placeholder="0" aria-label="Quantidade de ' + esc(nome) + '">' +
            '<button data-mais="' + i + '" aria-label="Mais ' + esc(nome) + '">+</button><span class="un">' + esc(un(x)) + '</span></div><button class="x" data-tira="' + i + '" aria-label="Tirar ' + esc(nome) + '">tirar</button></div>' +
            (p && abertos[l.preparo] ? '<div class="galho"><div data-galho="' + i + '"></div><button class="btn-mini" data-edita="' + i + '">Mudar esta receita</button></div>' : '') + '</div>';
        }).join('') +
        '<div class="no fixo" data-tempo hidden><div class="no-linha"><span class="no-nome">Seu tempo<small></small></span><span class="no-custo"></span></div></div>' +
        '<div class="no fixo" data-direto hidden><div class="no-linha"><span class="no-nome">Custo do produto</span><span class="no-custo"></span></div></div></div>' +
        '<button class="btn-linha soma" data-muda data-soma>+ Adicionar</button>';
      contas();
    }
    // Atualiza só os valores, sem redesenhar: quem está digitando não perde o campo.
    function contas() {
      var tempo = (+dono.minutos || 0) / 60 * M.valorHora(s), direto = +dono.custoDireto || 0, total = tempo + direto;
      dono.ficha.forEach(function (l, i) {
        var c = M.custoLinha(s, l) * l.qtd; total += c;
        $('[data-custo="' + i + '"]', caixa).textContent = brl(c);
        var g = $('[data-galho="' + i + '"]', caixa); if (g) g.innerHTML = galho(porId(preparos(s), l.preparo), l.qtd);
      });
      var nt = $('[data-tempo]', caixa), nd = $('[data-direto]', caixa);
      nt.hidden = !tempo; $('small', nt).textContent = nfmt(dono.minutos) + ' min a ' + brl(M.valorHora(s)) + ' a hora'; $('.no-custo', nt).textContent = brl(tempo);
      nd.hidden = !direto; $('.no-custo', nd).textContent = brl(direto);
      $('[data-raiz]', caixa).textContent = dono.nome || (ehPreparo ? 'Total' : 'Novo ' + t.item); $('[data-total]', caixa).textContent = brl(total);
      $('[data-inteira]', caixa).hidden = !(+dono.rende > 1);
    }
    function ler() { $$('[data-qtd]', caixa).forEach(function (el) { dono.ficha[+el.getAttribute('data-qtd')].qtd = num(el.value); }); }
    caixa.onclick = function (e) {
      function pega(a) { var b = e.target.closest('[' + a + ']'); return b ? b.getAttribute(a) : null; }
      var v, sobe;
      if ((v = pega('data-mais')) != null || (v = pega('data-menos')) != null) {
        sobe = pega('data-mais') != null; ler(); var l = dono.ficha[+v]; l.qtd = passoDe(oDaLinha(l), l.qtd, sobe);
        $('[data-qtd="' + v + '"]', caixa).value = nfmt(l.qtd); contas(); mudou();
      }
      else if ((v = pega('data-tira')) != null) { ler(); dono.ficha.splice(+v, 1); pintarNos(); mudou(); }
      else if ((v = pega('data-abre')) != null) { ler(); var id = dono.ficha[+v].preparo; abertos[id] = !abertos[id]; pintarNos(); }
      else if ((v = pega('data-edita')) != null) { ler(); camadaPreparo(preparos(s).indexOf(porId(preparos(s), dono.ficha[+v].preparo)), { volta: volta }); }
      else if ((v = pega('data-insumo')) != null) { ler(); var x = s.insumos.indexOf(porId(s.insumos, dono.ficha[+v].insumo)); if (x >= 0) camadaInsumo(x, { volta: volta }); }
      else if (pega('data-soma') != null) { ler(); camadaEscolha(dono.ficha, ehPreparo, function (ks) { ks.forEach(function (k) { porNaFicha(dono.ficha, k); }); volta(); }); }
    };
    // Voltou de uma camada: alguém pode ter apagado um preparo ou insumo que estava aqui.
    function volta() { dono.ficha = dono.ficha.filter(oDaLinha); pintarNos(); mudou(); }
    pintarNos();
    return { ler: ler, contas: contas, pintar: pintarNos };
  }

  // ---------- perguntas do item (rende, tempo, embalagem...), iguais no cadastro e na edição ----------
  var ATALHOS = { porVenda: [[1, '1'], [25, '25'], [50, '50'], [100, 'Cento'], ['', 'Outro']], minutos: [[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']] };
  var OPCIONAL = { precoHoje: 'se já vende', margem: 'vazio = a margem do canal', categoria: 'se quiser' };
  // O preço é para 1, 25, o cento... A quantia entra na pergunta da embalagem, na do preço de hoje e no quadro do preço.
  function rotuloDe(c, it) {
    var v = +it.porVenda || 1;
    if (!termos().lados || (c !== 'emb' && c !== 'precoHoje')) return rotulo(c);
    if (c === 'emb') return 'Embalagem ' + (v === 1 ? 'de cada unidade' : (v === 100 ? 'do cento' : 'para ' + nfmt(v))) + ' (R$)';
    return 'Quanto você cobra hoje' + (v === 1 ? '' : (v === 100 ? ' no cento' : ' por ' + nfmt(v))) + '? (R$)';
  }
  // lado: 'faz' (o que sai da receita) ou 'vende'. Nos ramos sem receita, tudo junto.
  function camposItem(it, lado) {
    var s = seg();
    return (lado ? termos().lados[lado] : termos().campos).map(function (c) {
      var vazio = it[c] == null || (it[c] === 0 && c !== 'rende'), id = 'f_' + c, dica = (termos().dicas || {})[c] || OPCIONAL[c];
      var v = c === 'categoria' ? it[c] || '' : (vazio ? '' : (PCT[c] ? pfmt(it[c]) : nfmt(it[c])));
      var a5 = ATALHOS[c] && ATALHOS[c].length === 5, fora = a5 && !ATALHOS[c].some(function (a) { return a[0] === +it[c]; });
      return '<div class="pergunta"><label for="' + id + '"><span data-rot="' + c + '">' + esc(rotuloDe(c, it)) + '</span>' + (dica ? ' <small>' + dica + '</small>' : '') + '</label>' +
        (ATALHOS[c] ? '<div class="atalhos' + (a5 ? ' cinco' : '') + '">' + ATALHOS[c].map(function (a) { return '<button type="button" data-poe="' + a[0] + '" class="' + (a[0] === '' ? (fora ? 'on' : '') : (+it[c] === a[0] ? 'on' : '')) + '">' + a[1] + '</button>'; }).join('') + '</div>' : '') +
        '<input type="text" id="' + id + '" data-f="' + c + '" value="' + esc(v) + '" placeholder="' + (c === 'categoria' || c === 'rende' || dica ? '' : '0') + '" inputmode="' + (c === 'categoria' ? 'text' : 'decimal') + '" autocomplete="off"' + (a5 && !fora ? ' hidden' : '') + '>' +
        (c === 'precoHoje' && s.canais.length > 1 ? '<select id="f_canalHoje" aria-label="Onde você cobra esse preço"' + (vazio ? ' hidden' : '') + '>' + s.canais.map(function (cn, ci) {
          return '<option value="' + ci + '"' + ((+it.canalHoje || 0) === ci ? ' selected' : '') + '>' + esc(cn.nome) + '</option>';
        }).join('') + '</select>' : '') + '</div>';
    }).join('');
  }
  function lerCampos(raiz, it) {
    $$('[data-f]', raiz).forEach(function (el) {
      var c = el.getAttribute('data-f'), v = el.value.trim();
      if (c === 'categoria') it[c] = v;
      else if (v === '' && (c === 'margem' || c === 'precoHoje' || c === 'rende')) it[c] = null;
      else if (v === '' && c === 'porVenda') it[c] = 1;
      else it[c] = PCT[c] ? num(v) / 100 : num(v);
    });
    $$('[data-rot]', raiz).forEach(function (el) { el.textContent = rotuloDe(el.getAttribute('data-rot'), it); });
    var ch = $('#f_canalHoje', raiz); if (ch) { ch.hidden = it.precoHoje == null; it.canalHoje = +ch.value; }
  }
  function faltaRende(it) { return termos().campos.indexOf('rende') >= 0 && it.rende == null ? 'Escreva quantas unidades a receita faz. Se é um bolo, escreva 1.' : ''; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-poe]'); if (!b) return;
    var i = $('input', b.closest('.pergunta')), cinco = b.parentNode.classList.contains('cinco');
    if (b.getAttribute('data-poe') === '') { i.hidden = false; $$('[data-poe]', b.parentNode).forEach(function (x) { x.classList.toggle('on', x === b); }); i.focus(); return; }   // Outro: abre o campo
    if (cinco) i.hidden = true;
    i.value = nfmt(+b.getAttribute('data-poe')); i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  function marcaAtalho(campo) {
    var p = campo.closest && campo.closest('.pergunta');
    if (p) $$('[data-poe]', p).forEach(function (b) { var v = b.getAttribute('data-poe'); b.classList.toggle('on', v === '' ? !campo.hidden : campo.hidden === !!$('[data-poe=""]', p) && +v === num(campo.value)); });
  }
  document.addEventListener('input', function (e) { marcaAtalho(e.target); });
  // Tocou num campo de número: já marca o que está lá, para digitar por cima.
  document.addEventListener('focusin', function (e) {
    if (e.target.matches('input[inputmode=decimal]')) setTimeout(function () { try { e.target.setSelectionRange(0, e.target.value.length); } catch (x) {} }, 0);
  });

  // ---------- item novo: uma pergunta por tela ----------
  function novoItem(nome) { return { nome: nome || '', rende: 1, porVenda: 1, minutos: 0, emb: 0, embEntrega: 0, custoDireto: 0, outros: 0, comissaoProf: 0, margem: null, precoHoje: null, ficha: [] }; }
  function camadaNovoItem() {
    var s = seg(), t = termos(), it = novoItem(''), k = 0, nota = '', arv = null, marcados = [];
    if (t.receita) it.rende = null;
    var passos = ['nome'].concat(t.semInsumos ? [] : ['oque', 'quanto'], t.lados ? ['dados', 'venda', 'preco'] : ['dados', 'preco']);
    var mods = estado.atual === 'outro' ? [] : modelo(estado.atual).itens.filter(function (m) { return !s.itens.some(function (x) { return semAcento(x.nome) === semAcento(m.nome); }); });
    var cam = camada('', 'produto_novo'); cam.classList.add('passos');

    function ir(p) { k = passos.indexOf(p); desenhar(); }
    function desenhar() {
      $('.folha-in', cam).innerHTML = '<div class="passo-topo">' + (k ? '<button class="btn-mini" data-volta>Voltar</button>' : '<span></span>') +
        '<div class="trilho" role="img" aria-label="Passo ' + (k + 1) + ' de ' + passos.length + '">' + passos.map(function (p, i) { return '<i class="' + (i <= k ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<button class="btn-mini" data-fechar>Fechar</button></div><div class="passo" data-passo="' + passos[k] + '"></div><div class="folha-acoes"><button class="btn-cheio" data-segue>Continuar</button></div>';
      cam.oninput = null; arv = null;
      ({ nome: passoNome, oque: passoOque, quanto: passoQuanto, dados: passoDados, venda: passoVenda, preco: passoPreco })[passos[k]]($('.passo', cam), $('[data-segue]', cam));
    }
    function titulo(frase, sub) { return (it.nome && k ? '<p class="olho">' + esc(it.nome) + '</p>' : '') + '<h2>' + esc(frase) + '</h2>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : ''); }

    function passoNome(c) {
      c.innerHTML = titulo(t.pergunta) + '<input type="text" data-c="nome" aria-label="Nome" maxlength="80" autocomplete="off" placeholder="' + esc(t.exemplo) + '" value="' + esc(it.nome) + '"><div class="lista-escolha"></div>';
      var campo = $('[data-c=nome]', c);
      function parecido(x) {
        var b = semAcento(campo.value), n = semAcento(x.nome);
        return !b || n.indexOf(b) >= 0 || b.split(/\s+/).some(function (p) { return p.length > 3 && n.indexOf(p) >= 0; });
      }
      function grupo(frase, lista, at, todos) {
        return lista.length ? '<h3>' + frase + '</h3>' + lista.map(function (x) { return '<button class="op" data-' + at + '="' + todos.indexOf(x) + '"><span>' + esc(x.nome) + '</span><i class="seta"></i></button>'; }).join('') : '';
      }
      function pintarLista() {
        $('.lista-escolha', c).innerHTML = grupo('Receita pronta para ajustar', mods.filter(parecido), 'modelo', mods) + grupo('É parecido com um destes? Toque para copiar', s.itens.filter(parecido), 'copia', s.itens);
        $('[data-segue]', cam).disabled = !campo.value.trim();
      }
      cam.oninput = function () { it.nome = maiuscula(campo.value); erroEm(cam, ''); pintarLista(); };
      campo.onkeydown = function (e) { if (e.key === 'Enter' && campo.value.trim()) $('[data-segue]', cam).click(); };
      pintarLista(); campo.focus();
    }
    function copiar(de, ehModelo) {
      var nome = it.nome, igual = !nome || semAcento(de.nome).indexOf(semAcento(nome)) >= 0;
      nome = igual ? de.nome + (ehModelo ? '' : ' (cópia)') : nome;
      if (erroEm(cam, repetido(s.itens, -1, nome, 'um ' + t.item))) return;
      it = ehModelo ? trazerModelo(s, de) : clone(de); delete it.id; it.nome = nome; it.precoHoje = null;
      nota = ehModelo ? 'Receita de exemplo. Números de exemplo: faça a conta com os seus.' : 'Copiado de ' + de.nome + '. Troque só o que muda.';
      ir(t.semInsumos ? 'dados' : 'quanto');
    }
    function passoOque(c, segue) {
      marcados = it.ficha.map(chaveDe);
      c.innerHTML = titulo(t.oque, t.marque || 'Marque tudo o que entra. A quantidade vem depois.') + '<div data-lista></div>';
      escolha($('[data-lista]', c), marcados, { mudou: function (n) { segue.textContent = n ? 'Continuar (' + n + ')' : 'Pular'; } });
    }
    function passoQuanto(c) {
      c.innerHTML = titulo('Quanto vai de cada?', t.base) + (nota ? '<p class="aviso">' + esc(nota) + '</p>' : '') + '<div data-arvore></div>';
      arv = montarArvore($('[data-arvore]', c), it, false, function () {});
      cam.oninput = function () { arv.ler(); arv.contas(); };
    }
    function passoDados(c) {
      if (!t.lados) { c.innerHTML = titulo('Para fechar a conta') + camposItem(it); cam.oninput = function () { lerCampos(c, it); }; return; }
      c.innerHTML = titulo('Quanto sai dessa receita?') + camposItem(it, 'faz') + '<div data-custo-faz>' + quadroCusto(s, it) + '</div>';
      cam.oninput = function () { lerCampos(c, it); $('[data-custo-faz]', c).innerHTML = quadroCusto(s, it); };
    }
    function passoVenda(c) { c.innerHTML = titulo('Agora, a venda', semCusto(it, M.custos(s, it)) ? '' : 'Cada unidade custa ' + brl(M.custos(s, it).unidade) + ' para fazer.') + camposItem(it, 'vende'); cam.oninput = function () { lerCampos(c, it); }; }
    function passoPreco(c, segue) {
      segue.textContent = 'Salvar'; segue.setAttribute('data-muda', '');
      if (semCusto(it, M.custos(s, it))) { c.innerHTML = titulo('Falta o custo', 'Diga o que vai nele para o preço aparecer. Você também pode salvar e completar depois.'); return; }
      c.innerHTML = titulo('Preço certo') + quadroPrecos(s, it, canalVisto(s));
    }

    function segue() {
      var p = passos[k], c = $('.passo', cam);
      if (p === 'nome') {
        if (erroEm(cam, !it.nome ? 'Falta o nome.' : repetido(s.itens, -1, it.nome, 'um ' + t.item))) return;
      } else if (p === 'oque') {
        it.ficha = it.ficha.filter(function (l) { return marcados.indexOf(chaveDe(l)) >= 0; });
        var tem = it.ficha.map(chaveDe); marcados.forEach(function (m) { if (tem.indexOf(m) < 0) porNaFicha(it.ficha, m); });
        if (!it.ficha.length) return ir('dados');
      } else if (p === 'quanto') { arv.ler(); if (erroEm(cam, faltaQtd(it) || V.item(it))) return; }
      else if (p === 'dados') { lerCampos(c, it); if (erroNoCampo($('#f_rende', c), faltaRende(it)) || erroEm(cam, V.item(it))) return; }
      else if (p === 'venda') { lerCampos(c, it); if (erroEm(cam, V.item(it))) return; }
      else {
        if (erroEm(cam, V.item(it) || cabe(-1, s.itens, 500))) return;
        s.itens.push(it); gravar(); U.fez('produto_novo', cam); tirarCamada(cam); pintar(); recado(it.nome + ' está salvo.'); return;
      }
      k++; desenhar();
    }
    cam.onclick = function (e) {
      var f = e.target.closest('[data-fechar]'), m = e.target.closest('[data-modelo]'), cp = e.target.closest('[data-copia]');
      if (f) {
        if ((it.nome || it.ficha.length) && !f.classList.contains('armado')) { f.classList.add('armado'); f.textContent = 'Descartar?'; return; }
        return tirarCamada(cam);
      }
      if (e.target.closest('[data-volta]')) {
        if (arv) arv.ler(); if (passos[k] === 'dados') lerCampos($('.passo', cam), it);
        k -= passos[k] === 'dados' && !it.ficha.length && !t.semInsumos ? 2 : 1; return desenhar();
      }
      if (m) return copiar(mods[+m.getAttribute('data-modelo')], true);
      if (cp) return copiar(s.itens[+cp.getAttribute('data-copia')], false);
      if (e.target.closest('[data-segue]')) segue();
    };
    desenhar();
  }
  // Traz a receita do modelo ligando aos insumos e preparos que ela já tem; o que faltar entra com o número de exemplo.
  function trazerModelo(s, item) {
    var base = modelo(estado.atual), it = clone(item);
    function meu(lista, x) {
      var igual = lista.filter(function (y) { return semAcento(y.nome) === semAcento(x.nome) && (y.medida || '') === (x.medida || ''); })[0];
      if (igual) return igual.id;
      var novo = clone(x); novo.id = novoId(x.id.charAt(0));
      if (novo.ficha) novo.ficha.forEach(function (l) { l.insumo = meu(s.insumos, porId(base.insumos, l.insumo)); });
      lista.push(novo); return novo.id;
    }
    it.ficha.forEach(function (l) {
      if (l.preparo) { s.preparos = s.preparos || []; l.preparo = meu(s.preparos, porId(base.preparos, l.preparo)); }
      else l.insumo = meu(s.insumos, porId(base.insumos, l.insumo));
    });
    gravar();
    return it;
  }
  function novoId(letra) { return letra + Date.now().toString(36) + (++sequencia).toString(36); }
  function semCusto(it, c) { return !c.base && !+it.emb && !+it.embEntrega && !+it.outros; }

  // O preço em destaque num canal e, embaixo, os outros canais.
  function quadroPrecos(s, it, ci) {
    var r = M.preco(s, it, s.canais[ci]), outros = '';
    if (!r.viavel || r.foraDaFaixa) {
      s.canais.some(function (cn, i) { var x = M.preco(s, it, cn); if (x.viavel && !x.foraDaFaixa) { ci = i; r = x; return true; } });
    }
    s.canais.forEach(function (cn, i) {
      var x = M.preco(s, it, cn); if (i === ci || (x.viavel && x.foraDaFaixa)) return;
      outros += '<div class="par"><span>' + esc(cn.nome) + '</span><b>' + (x.viavel ? brl(x.preco) + '<small>sobra ' + brl(x.lucro) + '</small>' : 'não fecha') + '</b></div>';
    });
    return (r.viavel && !r.foraDaFaixa ? '<div class="precao"><span>' + esc(s.canais[ci].nome) + (it.porVenda > 1 ? ', ' + (+it.porVenda === 100 ? 'o cento' : nfmt(it.porVenda) + ' unidades') : '') + '</span><b>' + brl(r.preco) + '</b><small>' + (it.porVenda > 1 ? 'Dá ' + brl(r.preco / it.porVenda) + ' por unidade. ' : '') + 'Sobra ' + brl(r.lucro) + (+it.porVenda === 100 ? ' no cento' : (it.porVenda > 1 ? ' nas ' + nfmt(it.porVenda) + ' unidades' : ' em cada venda')) +
      '. Abaixo de ' + brl(r.minimo) + (r.partes.maoDeObra > 0 ? ' não paga a sua hora inteira' : ' dá prejuízo') + '.</small></div>' : '<div class="precao"><span>As taxas e a margem passam de 100%. Ajuste em Canais.</span></div>') + avisoHoje(s, it) + (outros ? '<h3>Nos outros canais</h3>' + outros : '');
  }

  // Só o custo de fazer, sem falar em venda: a receita inteira e cada unidade que sai dela.
  function quadroCusto(s, it) {
    var c = M.custos(s, it), n = +it.rende;
    if (semCusto(it, c)) return '<div class="resumo">Diga o que vai na receita e o custo aparece aqui.</div>';
    return '<div class="resumo">Fazer a receita custa <b>' + brl(c.ficha + c.maoDeObra) + '</b>' + (c.maoDeObra ? ', com o seu tempo' : '') + '.' +
      (n > 1 ? '<br>Ela faz ' + nfmt(n) + ': cada unidade custa <b>' + brl(c.unidade) + '</b>.' : (n > 0 ? '' : '<br>Escreva quantas unidades ela faz para ver o custo de cada uma.')) + '</div>';
  }

  // Quando o último preço e o médio dão custos diferentes, mostra os dois lado a lado. O que o app usa está marcado.
  function quadroMedio(s, it, ci) {
    var usa = s.config.custoInsumo === 'medio' ? 'medio' : 'ultimo';
    var r = ['ultimo', 'medio'].map(function (modo) {
      var x = {}; for (var k in s) x[k] = s[k];
      x.config = clone(s.config); x.config.custoInsumo = modo; return M.preco(x, it, s.canais[ci]);
    });
    if (!r[0].viavel || !r[1].viavel || r[0].foraDaFaixa || r[1].foraDaFaixa || Math.abs(r[0].custoVenda - r[1].custoVenda) < 0.005) return '';
    return '<h3>Quanto cobrar' + (s.canais.length > 1 ? ' em ' + esc(s.canais[ci].nome) : '') + '</h3>' + r.map(function (x, i) {
      var modo = i ? 'medio' : 'ultimo';
      return '<div class="par' + (modo === usa ? ' usa' : '') + '"><span>' + (i ? 'Com o preço médio de compra' : 'Com o último preço de compra') + (modo === usa ? '<small>é o que o app usa</small>' : '') + '</span><b>' + brl(x.preco) + '<small class="cinza">custo ' + brl(x.custoVenda) + '</small></b></div>';
    }).join('');
  }

  function folhaItem(idx) {
    var s = seg(), t = termos(), it = clone(s.itens[idx]);
    var html = topoFolha(it.nome) + campoTexto('f_nome', 'Nome', it.nome);
    if (t.lados) html += '<div class="sub-abas"><button data-lado="faz" class="on">Como eu faço</button><button data-lado="vende">Como eu vendo</button></div><div data-parte-item="faz">';
    if (!t.semInsumos) {
      html += '<h2>' + esc(t.oque) + '</h2><div id="ficha"></div>' + (t.receita ? '<details><summary>Fazer outra quantidade</summary><p class="sub">Muda tudo o que vai na receita e o quanto ela rende.</p><button class="btn-mini" data-escala="2">Dobrar</button> ' +
        '<button class="btn-mini" data-escala="0.5">Pela metade</button><p class="sub" id="nota-escala" hidden></p></details>' : '');
    }
    html += (t.lados ? '<h2>Quanto sai dessa receita?</h2>' + camposItem(it, 'faz') + '<div id="custo-faz"></div></div><div data-parte-item="vende" hidden>' + camposItem(it, 'vende') : '<h2>Para fechar a conta</h2>' + camposItem(it)) + '<h2>Preço certo</h2><div id="prev"></div>' + (t.lados ? '</div>' : '') + '<div class="folha-acoes"><button class="btn-perigo" id="excluir">Excluir</button><button class="btn-cheio" id="salvar">Salvar</button></div>';
    abrirFolha(html, 'produto');
    var folha = $('#folha');
    var arv = t.semInsumos ? null : montarArvore($('#ficha'), it, false, function () { previa(); });
    function mostraLado(l) {
      if (!t.lados) return;
      $$('[data-parte-item]', folha).forEach(function (x) { x.hidden = x.getAttribute('data-parte-item') !== l; });
      $$('[data-lado]', folha).forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-lado') === l); });
    }
    function lerForm() { it.nome = $('#f_nome').value.trim(); lerCampos(folha, it); if (arv) arv.ler(); }
    function previa() {
      lerForm(); if (arv) arv.contas();
      if (t.lados) $('#custo-faz').innerHTML = quadroCusto(s, it);
      var c = M.custos(s, it), aberta = $('#prev details') && $('#prev details').open;
      if (semCusto(it, c)) { $('#prev').innerHTML = '<div class="resumo">Diga o que vai neste ' + esc(t.item) + ' e o preço aparece aqui.</div>'; return; }
      var conta = (t.semInsumos ? '' : 'O que vai nele: <b>' + brl(c.ficha) + '</b><br>') +
        (+it.custoDireto ? 'Custo do produto: <b>' + brl(it.custoDireto) + '</b><br>' : '') +
        (c.maoDeObra ? 'Seu tempo: <b>' + brl(c.maoDeObra) + '</b> (' + nfmt(it.minutos) + ' min a ' + brl(M.valorHora(s)) + ' a hora)<br>' : '') +
        (+it.rende > 1 ? 'Dividido por ' + nfmt(it.rende) + ': <b>' + brl(c.unidade) + '</b> cada<br>' : '') +
        (+it.porVenda > 1 ? 'Vezes ' + nfmt(it.porVenda) + ' por venda<br>' : '') + 'Custo por venda: <b>' + brl(c.base) + '</b>' +
        s.canais.map(function (cn) {
          var r = M.preco(s, it, cn); if (!r.viavel || r.foraDaFaixa) return '';
          return '<div class="conta-canal"><b>' + esc(cn.nome) + '</b><br>Com embalagem e taxa fixa: ' + brl(r.custoVenda) + '. Taxas ' + pfmt(r.taxas) + '%, margem ' + pfmt(r.margem) + '%.</div>';
        }).join('');
      $('#prev').innerHTML = quadroPrecos(s, it, canalVisto(s)) + quadroMedio(s, it, canalVisto(s)) + '<details' + (aberta ? ' open' : '') + '><summary>Ver a conta</summary><div class="resumo">' + conta + '</div></details>';
    }
    previa();
    folha.oninput = previa; folha.onchange = previa;
    folha.onclick = function (e) {
      if (e.target.closest('[data-fechar]') || e.target === folha) return fecharFolha();
      var lado = e.target.closest('[data-lado]'); if (lado) return mostraLado(lado.getAttribute('data-lado'));
      var esc_ = e.target.closest('[data-escala]');
      if (esc_) {
        lerForm();
        var f = +esc_.getAttribute('data-escala');
        it.ficha.forEach(function (l) { l.qtd = Math.round(l.qtd * f * 10000) / 10000; });
        if (+it.rende > 1) { it.rende = Math.round(it.rende * f * 100) / 100; if ($('#f_rende')) $('#f_rende').value = nfmt(it.rende); }
        var aviso = $('#nota-escala'); aviso.hidden = false;
        aviso.textContent = (f > 1 ? 'Receita dobrada' : 'Receita pela metade') + '. Confira o tempo de trabalho' + (+it.rende > 1 ? ' e quanto rende.' : '.');
        arv.pintar(); previa(); return;
      }
      if (e.target.id === 'excluir') {
        if (!e.target.classList.contains('armado')) { e.target.classList.add('armado'); e.target.textContent = 'Toque de novo para excluir'; return; }
        s.itens.splice(idx, 1); gravar(); fecharFolha(); pintar(); return;
      }
      if (e.target.id === 'salvar') {
        lerForm();
        if (!it.nome) { $('#f_nome').focus(); return erroFolha('Falta o nome.'); }
        if (faltaQtd(it) || faltaRende(it)) mostraLado('faz');
        if (erroFolha(faltaQtd(it)) || erroNoCampo($('#f_rende', folha), faltaRende(it)) || erroFolha(V.item(it) || repetido(s.itens, idx, it.nome, 'um ' + t.item))) return;
        s.itens[idx] = it; gravar(); U.fez('produto'); fecharFolha(); pintar();
      }
    };
  }

  // ---------- o que compro (insumos) e o que faço (preparos) ----------
  var subaba = 'insumos';
  function telaInsumos() {
    var s = seg(), t = termos(), faz = !!t.preparo && subaba === 'preparos';
    var html = '<h1>' + esc(t.preparo ? 'O que vai nos ' + plural(t.item) : t.insumos) + '</h1>' + (t.preparo ? '<div class="sub-abas"><button data-sub="insumos" class="' + (faz ? '' : 'on') + '">O que eu compro</button><button data-sub="preparos" class="' + (faz ? 'on' : '') + '">O que eu faço</button></div>' : '');
    if (faz) {
      html += '<p class="sub">' + esc(t.preparo) + '</p>';
      if (!preparos(s).length) html += '<div class="card vazio">Nada aqui ainda.</div>';
      preparos(s).forEach(function (p, i) {
        var n = itensCom(s, 'preparo', p.id).length;
        html += '<div class="card toque linha-lista" data-pre="' + i + '"><div class="d"><b>' + esc(p.nome) + '</b><span>' + (n ? 'entra em ' + quantos(n, t.item) : 'sem uso ainda') + '</span></div><div class="v">' + brl(M.custoPreparo(s, p) * p.rende) +
          '<small>' + (p.medida === 'receita' ? 'a receita' : esc(nfmt(p.rende) + ' ' + un(p))) + '</small></div></div>';
      });
    } else {
      html += '<p class="sub">Comprou de novo? Toque em <b>Comprei</b> e anote quanto pagou: os seus preços se refazem sozinhos.</p>' + escolhaConta(s);
      if (!s.insumos.length) html += '<div class="card vazio">Nada aqui ainda.</div>';
      s.insumos.forEach(function (x, i) {
        html += '<div class="card toque linha-lista" data-ins="' + i + '"><div class="d"><b class="inteiro">' + esc(x.nome) + '</b><span>' + esc(x.compra || '') + (x.medida && x.medida !== 'uso' ? '' : (x.compra ? ', ' : '') + 'rende ' + nfmt(x.rende)) + '</span>' + oscilou(x) + '</div><div class="v">' + brl(x.preco) + (M.compras(x).length > 1 ? '<small>médio ' + brl(M.medio(x) * x.rende) + '</small>' : '') +
          '</div><button class="btn-mini" data-comprei="' + i + '" data-muda aria-label="Comprei ' + esc(x.nome) + '">Comprei</button></div>';
      });
    }
    html += '<button class="btn-cheio mais" id="' + (faz ? 'novo-pre' : 'novo-ins') + '" data-muda>+ Cadastrar</button>';
    $('#tela').innerHTML = html;
    $$('[data-sub]').forEach(function (b) { b.onclick = function () { subaba = b.getAttribute('data-sub'); pintar(); }; });
    $$('[data-ins]').forEach(function (el) { el.onclick = function (e) { var b = e.target.closest('[data-comprei]'); if (b) camadaCompra(+b.getAttribute('data-comprei')); else camadaInsumo(+el.getAttribute('data-ins')); }; });
    $$('[data-conta]').forEach(function (b) { b.onclick = function () { trocarConta(b.getAttribute('data-conta')); }; });
    $$('[data-pre]').forEach(function (el) { el.onclick = function () { camadaPreparo(+el.getAttribute('data-pre')); }; });
    if ($('#novo-ins')) $('#novo-ins').onclick = function () { camadaInsumo(-1); };
    if ($('#novo-pre')) $('#novo-pre').onclick = function () { camadaPreparo(-1); };
  }

  // ---------- compras: o último preço e o médio ----------
  function hoje() { return MGPedidos.dataDe(new Date()); }
  function quando(d) { return !d ? 'antes' : d.slice(8) + '/' + d.slice(5, 7) + (d.slice(0, 4) === hoje().slice(0, 4) ? '' : '/' + d.slice(2, 4)); }
  // O preço de exemplo do app não é uma compra da pessoa: não entra no médio.
  function exemplo(x) { var m = porId(modelo(estado.atual).insumos || [], x.id); return !!m && m.preco === x.preco && m.rende === x.rende; }
  // Quanto o preço mudou da compra anterior para a última, na mesma quantidade.
  function oscilou(x) {
    var l = M.compras(x), a = l[l.length - 2], b = l[l.length - 1]; if (!a) return '';
    var p = Math.round((M.ultimo(b) / M.ultimo(a) - 1) * 100); if (!isFinite(p) || !p) return '';
    return '<span class="' + (p > 0 ? 'subiu' : 'caiu') + '">' + (p > 0 ? 'subiu ' : 'caiu ') + Math.abs(p) + '%</span>';
  }
  // Só aparece quando faz diferença: antes da segunda compra, o último e o médio são o mesmo número.
  function escolhaConta(s) {
    var usa = s.config.custoInsumo === 'medio' ? 'medio' : 'ultimo';
    if (usa === 'ultimo' && !s.insumos.some(function (x) { return Math.abs(M.medio(x) - M.ultimo(x)) > 1e-9; })) return '';
    return '<div class="card"><b>Qual preço de compra o app usa?</b><div class="sub-abas">' + [['ultimo', 'Último preço'], ['medio', 'Preço médio']].map(function (o) {
      return '<button data-conta="' + o[0] + '" data-muda aria-pressed="' + (o[0] === usa) + '" class="' + (o[0] === usa ? 'on' : '') + '">' + o[1] + '</button>';
    }).join('') + '</div><p class="sub sem-topo" style="margin-bottom:0"><b>Último preço:</b> o da sua última compra. Se ele sobe, o seu preço de venda sobe junto.<br><b>Preço médio:</b> o total que você pagou, dividido pela quantidade que comprou. O seu preço de venda muda menos.</p></div>';
  }
  // O preço médio está na conta e faz diferença? Então a tela diz, onde quer que mostre preço.
  function usaMedia(s) { return (s.config || {}).custoInsumo === 'medio' && s.insumos.some(function (x) { return Math.abs(M.medio(x) - M.ultimo(x)) > 1e-9; }); }
  // O preço subiu e a média caiu (ou o contrário): diz por quê e oferece o último preço. Sem isso, parece conta errada.
  function porqueMedia(m) {
    if (!m.contra) return '';
    return '<div class="nota-olha">' + (m.sobe ? 'O preço subiu, mas a média caiu' : 'O preço caiu, mas a média subiu') + (m.puxa ? ': ' + (m.puxa.dia ? 'a compra de ' + quando(m.puxa.dia) + ', por ' : 'o preço de antes, ') + brl(m.puxa.preco) + ', ainda entra na conta.' : '.') + '</div><button class="btn-linha" style="margin-top:10px" data-usaultimo data-muda>Usar o último preço em todas as compras</button>';
  }
  function trocarConta(modo) {
    var s = seg(); if ((s.config.custoInsumo === 'medio' ? 'medio' : 'ultimo') === modo) return;
    var custo = function (it) { return M.custos(s, it).base; }, eram = s.itens.map(custo), antes = precosDe(s, s.itens);
    s.config.custoInsumo = modo; gravar(); pintar();
    var foi = s.itens.map(function (it, i) { return Math.abs(custo(it) - eram[i]) > 0.004; });
    function so(l) { return l.filter(function (x, i) { return foi[i]; }); }
    if (so(s.itens).length) folhaMudou(s, so(s.itens), so(antes), null, 'A conta agora usa ' + (modo === 'medio' ? 'o preço médio' : 'o último preço') + ' do que você compra.');
  }
  // O texto de quanto vem ("395 g", "12 unidades"), do jeito que a lista mostra.
  function quantoVem(q, m) { return nfmt(q) + ' ' + ({ unidade: q === 1 ? 'unidade' : 'unidades', litro: q === 1 ? 'litro' : 'litros' }[m] || m); }

  // Comprei: quanto pagou em cada, quantos, quanto vem e o dia. O resto do cadastro não muda.
  function camadaCompra(idx) {
    var s = seg(), t = termos(), x = clone(s.insumos[idx]), m0 = x.medida || 'uso', mostra = paraMostrar(x.rende, m0), h = hoje(), id = 'c' + (++sequencia);
    var cam = camada(topoFolha('Comprei') + '<p class="olho">' + esc(x.nome) + '</p>' +
      campoC('preco', 'Quanto você pagou em cada? (R$)', '', (exemplo(x) && !M.compras(x).length ? 'no exemplo, ' : 'a última foi ') + brl(x.preco)) +
      '<div class="grid2 pe">' + campoC('n', 'Quantos comprou?', '1') + campoC('rende', 'Quanto vem em cada?', nfmt(mostra[0]), m0 === 'uso' ? t.rende : (mostra[1] === 'unidade' ? 'unidades' : mostra[1])) + '</div>' +
      '<label for="' + id + '">Quando?</label><input type="date" id="' + id + '" data-c="dia" value="' + h + '" max="' + h + '"><div class="resumo" hidden></div>' +
      '<div class="folha-acoes"><button class="btn-cheio" data-muda data-salva>Salvar</button></div>', 'comprei');
    function c(n) { return $('[data-c=' + n + ']', cam); }
    function ler() { return { dia: c('dia').value, preco: num(c('preco').value), rende: paraGuardar(num(c('rende').value), mostra[1])[0], n: num(c('n').value) }; }
    function novo() { var y = M.comprou(clone(x), ler(), exemplo(x)); if (y.rende !== x.rende && m0 !== 'uso') { var v = paraMostrar(y.rende, m0); y.compra = quantoVem(v[0], v[1]); } return y; }
    function previa() {
      var k = ler(), r = $('.resumo', cam), y, l; r.hidden = true; if (!(k.preco > 0 && k.rende > 0 && k.n > 0 && k.dia)) return;
      y = novo(); l = M.compras(y); r.hidden = k.n === 1 && l.length < 2;      // na primeira compra, o último e o médio são o mesmo número
      r.innerHTML = (k.n !== 1 ? 'No total: <b>' + brl(k.preco * k.n) + '</b><br>' : '') + (l.length < 2 ? '' : 'Último preço: <b>' + brl(y.preco) + '</b><br>Preço médio: <b>' + brl(M.medio(y) * y.rende) + '</b>, ' + (l[0].dia ? 'em ' + l.length + ' compras' : 'contando o preço de antes'));
    }
    cam.oninput = previa; cam.onchange = previa;
    cam.onclick = function (e) {
      if (e.target === cam || e.target.closest('[data-fechar]')) return tirarCamada(cam);
      if (!e.target.closest('[data-salva]')) return;
      var k = ler();
      if (erroEm(cam, c('preco').value.trim() === '' ? 'Falta quanto você pagou.' : (c('n').value.trim() === '' ? 'Falta quantos você comprou.' : (c('rende').value.trim() === '' ? 'Falta quanto vem.' :
        (!k.dia ? 'Falta o dia da compra.' : (k.dia > h ? 'O dia da compra ainda não chegou.' : V.insumo({ preco: k.preco, rende: k.rende, compras: [k] }))))))) return;
      salvarCadastro(cam, 'insumo', idx, s.insumos, novo(), null, 'comprei');
    };
    c('preco').focus();
  }

  // As compras de um insumo: último, médio, o sobe e desce e a lista, com como tirar a que entrou errada.
  function quadroCompras(x) {
    var l = M.compras(x), m = M.medio(x) * x.rende; if (!l.length) return '';
    return '<div class="card compras">' + (l.length > 1 ? '<div class="grid2"><div><small>Último preço</small><b>' + brl(x.preco) + '</b></div><div><small>Preço médio</small><b>' + brl(m) + '</b></div></div>' : '') + (l.length > 2 ? risco(l, x, m) : '') +
      '<details' + (l.length < 4 ? ' open' : '') + '><summary>' + (l.length === 1 ? '1 compra anotada' : l.length + ' compras anotadas') + '</summary>' + l.map(function (c, i) {
        var v = paraMostrar(c.rende, x.medida || 'uso');
        return '<div class="par"><span>' + quando(c.dia) + '<small class="cinza">' + (c.n !== 1 ? nfmt(c.n) + ' x ' : '') + (c.rende !== x.rende ? 'com ' + esc(x.medida && x.medida !== 'uso' ? quantoVem(v[0], v[1]) : nfmt(c.rende) + ' ' + termos().rende) : 'cada') + '</small></span><b>' + brl(c.preco) +
          (l.length > 1 ? ' <button class="btn-mini x" data-muda data-tiracompra="' + i + '" aria-label="Tirar a compra de ' + quando(c.dia) + '">x</button>' : '') + '</b></div>';
      }).reverse().join('') + '</details></div>';
  }
  // O sobe e desce: um ponto por compra, no mesmo tamanho de embalagem. A linha tracejada é o médio.
  function risco(l, x, m) {
    var v = l.map(function (c) { return M.ultimo(c) * x.rende; }), a = Math.min.apply(null, v.concat([m])), b = Math.max.apply(null, v.concat([m])), L = 300, A = 74;
    function py(p) { return Math.round((b > a ? A - 12 - (p - a) / (b - a) * (A - 24) : A / 2) * 10) / 10; }
    function px(i) { return Math.round((8 + i * (L - 16) / (l.length - 1)) * 10) / 10; }
    return '<svg class="risco" viewBox="0 0 ' + L + ' ' + A + '" role="img" aria-label="O preço em cada compra, de ' + brl(a) + ' a ' + brl(b) + '"><line class="med" x1="0" x2="' + L + '" y1="' + py(m) + '" y2="' + py(m) + '"></line><polyline points="' +
      v.map(function (p, i) { return px(i) + ',' + py(p); }).join(' ') + '"></polyline>' + v.map(function (p, i) { return '<circle cx="' + px(i) + '" cy="' + py(p) + '" r="4.5"><title>' + quando(l[i].dia) + ': ' + brl(p) + '</title></circle>'; }).join('') +
      '</svg><p class="sub leg">Da compra mais antiga para a mais nova. A linha tracejada é o preço médio.</p>';
  }
  // Mudou o preço no cadastro e já havia compra de outro dia: só a pessoa sabe se comprou de novo ou se estava errado.
  function perguntarCompra(x, volta) {
    var de = M.compras(x).slice(-1)[0].preco, igual = de === x.preco;      // igual: o preço é o mesmo, mudou só quanto vem
    var cam = camada(topoFolha(igual ? 'Mudou quanto vem' : 'O preço mudou') + '<p>' + (igual ? 'O preço de <b>' + esc(x.nome) + '</b> é o mesmo, mas agora vem outra quantidade.' : 'De <b>' + brl(de) + '</b> para <b>' + brl(x.preco) + '</b> em ' + esc(x.nome) + '.') + '</p><div class="folha-acoes sobre"><button class="btn-cheio" data-foi="1">' + (igual ? 'Comprei assim hoje' : 'Comprei por esse preço hoje') + '</button><button data-foi="">Só corrigir o que estava errado</button></div>', 'preco_mudou');
    cam.onclick = function (e) {
      var b = e.target.closest('[data-foi]'); if (!b && e.target !== cam && !e.target.closest('[data-fechar]')) return;
      tirarCamada(cam); if (b) volta(!!b.getAttribute('data-foi'));
    };
  }

  // Grava, fecha e mostra o que mudou. Com "volta", a tela de baixo continua de onde parou.
  function salvarCadastro(cam, tipo, idx, lista, x, volta, fez) {
    var s = seg(), afetados = idx >= 0 ? itensCom(s, tipo, x.id) : [], antes = precosDe(s, afetados), era = idx >= 0 ? lista[idx] : null, m = null;
    if (era && tipo === 'insumo' && s.config.custoInsumo === 'medio' && M.compras(x).length > 1) m = M.mediaAndou(era, x);
    if (idx >= 0) lista[idx] = x; else lista.push(x);
    gravar(); U.fez(fez || (tipo === 'insumo' ? 'compra' : 'receita') + (idx >= 0 ? '' : '_nova'), cam); tirarCamada(cam); pintar();
    if (volta) { if (afetados.length) recado('Salvo. Vale para ' + quantos(afetados.length, termos().item) + '.'); volta(x); }
    else if (afetados.length) folhaMudou(s, afetados, antes, x, null, m && Math.abs(m.de - m.para) >= 0.005 ? m : null);
  }
  function apagarCadastro(botao, cam, usos, fazer, volta) {
    if (!botao.classList.contains('armado')) {
      botao.classList.add('armado'); botao.textContent = usos ? 'Sai de ' + usos + '. Toque de novo' : 'Toque de novo para excluir'; return;
    }
    fazer(); gravar(); tirarCamada(cam); pintar(); if (volta) volta();
  }

  // O que ela compra: nome, quanto paga e quanto vem.
  function camadaInsumo(idx, o) {
    o = o || {};
    var s = seg(), t = termos();
    var x = idx >= 0 ? clone(s.insumos[idx]) : { id: novoId('i'), nome: o.nome || '', compra: '', preco: 0, rende: 1, medida: t.medida || 'unidade' };
    var m0 = x.medida || 'uso', mostra = paraMostrar(x.rende, m0), eraRende = x.rende, eraMedida = m0;
    var ni = itensCom(s, 'insumo', x.id).length, np = preparosCom(s, x.id).length;
    var usos = [np ? quantos(np, 'receita') : '', ni ? quantos(ni, t.item) : ''].filter(Boolean).join(' e ');
    var cam = camada(topoFolha(idx >= 0 ? x.nome : 'O que você compra') + campoC('nome', 'Nome', x.nome, '', true) + campoC('preco', 'Quanto você paga? (R$)', idx < 0 ? '' : dfmt(x.preco)) +
      '<div class="grid2">' + campoC('rende', 'Quanto vem?', idx < 0 ? '' : nfmt(mostra[0]), x.compra) +
      campoMedida(mostra[1], [['unidade', 'unidades'], ['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['litro', 'litros'], ['uso', t.rende]]) + '</div><div class="resumo"></div><div class="anotadas"></div>' +
      (usos ? '<p class="sub" style="margin-top:10px">Entra em ' + esc(usos) + '.</p>' : '') +
      '<div class="folha-acoes">' + (idx >= 0 ? '<button class="btn-perigo" data-muda data-apaga>Excluir</button>' : '') + '<button class="btn-cheio" data-muda data-salva>Salvar</button></div>', idx >= 0 ? 'compra' : 'compra_nova');
    function c(n) { return $('[data-c=' + n + ']', cam); }
    function ler() {
      var g = paraGuardar(num(c('rende').value), c('medida').value);
      x.nome = c('nome').value.trim(); x.preco = num(c('preco').value); x.rende = g[0];
      if (idx < 0 || eraMedida !== g[1]) x.medida = g[1];
      if (idx < 0 || g[0] !== eraRende || g[1] !== eraMedida) x.compra = g[1] === 'uso' ? (idx < 0 ? '' : x.compra) : quantoVem(num(c('rende').value), c('medida').value);
    }
    // O preço do cadastro é o da última compra. Se ele mudou aqui, a compra de hoje entra na lista (ou corrige a que já é de hoje).
    function anotar(comprou) {
      var l = M.compras(x), u = l[l.length - 1], de = u || (idx >= 0 ? s.insumos[idx] : { preco: 0, rende: 1 }), p = x.preco, r = x.rende;
      if (trocouMedida() && !u && p === s.insumos[idx].preco) return;      // só acertou a medida
      if (trocouMedida()) { x.compras = []; de = { preco: 0, rende: 1 }; }
      else if (idx >= 0 && p === de.preco && r === de.rende) return;
      if (u && !comprou && !trocouMedida()) { u.preco = p; u.rende = r; return; }
      var ex = !u && idx >= 0 && exemplo(s.insumos[idx]);
      x.preco = de.preco; x.rende = de.rende; M.mudouPreco(x, p, r, hoje(), ex);
    }
    function trocouMedida() { return idx >= 0 && eraMedida !== (x.medida || 'uso'); }
    function pintarCompras() { $('.anotadas', cam).innerHTML = idx >= 0 ? quadroCompras(x) : ''; }
    function previa() {
      ler(); var cu = M.ultimo(x), r = $('.resumo', cam); r.hidden = !x.preco || !x.rende;
      r.innerHTML = (fina(x.medida) ? 'Cada 100 ' + x.medida + ' custa' : (x.medida === 'unidade' ? 'Cada unidade custa' : 'Cada ' + esc(t.rende.replace(/ções$/, 'ção').replace(/s$/, '')) + ' custa')) + ' <b>' + brlFino(fina(x.medida) ? cu * 100 : cu) + '</b>.';
    }
    previa(); pintarCompras(); cam.oninput = previa; cam.onchange = previa;
    cam.onclick = function (e) {
      if (e.target === cam || e.target.closest('[data-fechar]')) return tirarCamada(cam);
      var tc = e.target.closest('[data-tiracompra]');
      if (tc) {
        if (!tc.classList.contains('armado')) { tc.classList.add('armado'); tc.textContent = 'Tirar?'; return; }
        x.compras.splice(+tc.getAttribute('data-tiracompra'), 1); M.acerta(x);
        var q = paraMostrar(x.rende, x.medida || 'uso'); c('preco').value = dfmt(x.preco); c('rende').value = nfmt(q[0]); if (c('medida').value !== q[1]) c('medida').value = q[1];
        previa(); pintarCompras(); $('.anotadas details', cam).open = true; return;
      }
      if (e.target.closest('[data-apaga]')) {
        return apagarCadastro(e.target, cam, usos, function () {
          function fica(l) { return l.insumo !== x.id; }
          s.insumos.splice(idx, 1);
          s.itens.concat(preparos(s)).forEach(function (d) { d.ficha = (d.ficha || []).filter(fica); });
        }, o.volta);
      }
      if (e.target.closest('[data-salva]')) {
        ler();
        var feitas = M.compras(x), u = feitas[feitas.length - 1], trocou = trocouMedida() && (usos || feitas.length > 1);
        if (erroEm(cam, !x.nome ? 'Falta o nome.' : (c('preco').value.trim() === '' ? 'Falta quanto você paga.' : (c('rende').value.trim() === '' ? 'Falta quanto vem.' :
          V.insumo(x) || repetido(s.insumos, idx, x.nome, 'um ' + t.insumo) || cabe(idx, s.insumos, 500))))) return;
        // Trocou de unidade para grama: a quantidade já usada nas receitas está na medida velha.
        if (trocou && !cam.avisou) { cam.avisou = true; return erroEm(cam, 'Você trocou a medida.' + (usos ? ' Depois confira a quantidade em ' + usos + '.' : '') + (feitas.length > 1 ? ' As compras anotadas recomeçam do zero.' : '') + ' Toque em Salvar de novo para confirmar.'); }
        if (u && u.dia !== hoje() && !trocouMedida() && (u.preco !== x.preco || u.rende !== x.rende)) return perguntarCompra(x, function (comprou) { anotar(comprou); salvarCadastro(cam, 'insumo', idx, s.insumos, x, o.volta); });
        anotar(true); salvarCadastro(cam, 'insumo', idx, s.insumos, x, o.volta);
      }
    };
    if (idx < 0) (x.nome ? c('preco') : c('nome')).focus();
  }

  // O que ela faz (massa, recheio): o que vai e se usa a receita inteira ou só uma parte em cada produto.
  function camadaPreparo(idx, o) {
    o = o || {};
    var s = seg(), t = termos();
    var p = idx >= 0 ? clone(s.preparos[idx]) : { id: novoId('p'), nome: o.nome || '', rende: 1, medida: 'receita', minutos: 0, ficha: [] };
    var ni = itensCom(s, 'preparo', p.id).length, usos = ni ? quantos(ni, t.item) : '', eraMedida = p.medida;
    var mostra = paraMostrar(p.rende, p.medida), parte = p.medida !== 'receita';
    var cam = camada(topoFolha(idx >= 0 ? p.nome : 'O que você faz') + campoC('nome', 'Nome', p.nome, 'ex.: ' + t.exPreparo, true) + '<h2>O que vai nele?</h2><div data-arvore></div>' +
      '<h2>Quanto você usa em cada ' + esc(t.item) + '?</h2><div class="sub-abas"><button data-parte="0">A receita inteira</button><button data-parte="1">Só uma parte</button></div>' +
      '<div class="grid2" data-rende>' + campoC('rende', 'Quanto dá no total?', parte ? nfmt(mostra[0]) : '') + campoMedida(parte ? mostra[1] : 'g', [['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['litro', 'litros'], ['unidade', 'unidades'], ['porção', 'porções']]) + '</div>' +
      '<details' + (+p.minutos ? ' open' : '') + '><summary>Contar o tempo para fazer</summary>' + campoC('minutos', 'Minutos', +p.minutos ? nfmt(p.minutos) : '', 'só se não contou no ' + t.item) + '</details><div class="resumo"></div>' +
      (usos ? '<p class="sub" style="margin-top:10px">Entra em ' + esc(usos) + '.</p>' : '') +
      '<div class="folha-acoes">' + (idx >= 0 ? '<button class="btn-perigo" data-muda data-apaga>Excluir</button>' : '') + '<button class="btn-cheio" data-muda data-salva>Salvar</button></div>', idx >= 0 ? 'receita' : 'receita_nova');
    function c(n) { return $('[data-c=' + n + ']', cam); }
    var arv = montarArvore($('[data-arvore]', cam), p, true, function () { previa(); });
    function ler() {
      arv.ler(); p.nome = c('nome').value.trim(); p.minutos = num(c('minutos').value);
      var g = parte ? paraGuardar(num(c('rende').value), c('medida').value) : [1, 'receita']; p.rende = g[0]; p.medida = g[1];
    }
    function previa() {
      if (!arv) return; ler(); arv.contas();
      $$('[data-parte]', cam).forEach(function (b) { b.classList.toggle('on', (b.getAttribute('data-parte') === '1') === parte); });
      $('[data-rende]', cam).hidden = !parte;
      var r = $('.resumo', cam), cu = M.custoPreparo(s, p); r.hidden = !p.rende || !cu;
      r.innerHTML = p.medida === 'receita' ? 'A receita custa <b>' + brl(cu) + '</b>.' : 'Cada ' + (fina(p.medida) ? '100 ' + p.medida : esc(p.medida)) + ' custa <b>' + brlFino(fina(p.medida) ? cu * 100 : cu) + '</b>.';
    }
    previa(); cam.oninput = previa; cam.onchange = previa;
    cam.onclick = function (e) {
      if (e.target === cam || e.target.closest('[data-fechar]')) return tirarCamada(cam);
      var pt = e.target.closest('[data-parte]');
      if (pt) { parte = pt.getAttribute('data-parte') === '1'; previa(); if (parte) c('rende').focus(); return; }
      if (e.target.closest('[data-apaga]')) {
        return apagarCadastro(e.target, cam, usos, function () {
          s.preparos.splice(idx, 1);
          s.itens.forEach(function (it) { it.ficha = (it.ficha || []).filter(function (l) { return l.preparo !== p.id; }); });
        }, o.volta);
      }
      if (e.target.closest('[data-salva]')) {
        ler(); s.preparos = s.preparos || [];
        var trocou = idx >= 0 && usos && eraMedida !== p.medida;
        if (erroEm(cam, !p.nome ? 'Falta o nome.' : (!p.ficha.length ? 'Falta dizer o que vai nele.' : (parte && c('rende').value.trim() === '' ? 'Falta quanto dá no total.' :
          faltaQtd(p) || V.preparo(p) || repetido(s.preparos, idx, p.nome, 'uma receita') || cabe(idx, s.preparos, 200))))) return;
        if (trocou && !cam.avisou) { cam.avisou = true; return erroEm(cam, 'Você trocou a medida. Depois confira a quantidade em ' + usos + '. Toque em Salvar de novo para confirmar.'); }
        salvarCadastro(cam, 'preparo', idx, s.preparos, p, o.volta);
      }
    };
    if (idx < 0 && !p.nome) c('nome').focus();
  }

  // Depois de salvar um insumo: o que mudou, com o preço velho riscado e o novo.
  // O custo andou e o preço ficou parado: diz por quê. l = quanto o custo andou em cada preço que ficou igual; onde = o começo, se outros mudaram.
  function porqueParado(l, onde) {
    var f; l = l.filter(function (v) { return Math.abs(v) >= 0.005; }); if (!l.length) return '';
    f = l.every(function (v) { return v > 0; }) ? 'o custo subiu, mas ainda cabe no mesmo preço, porque ele termina em ,90.' :
      (l.every(function (v) { return v < 0; }) ? 'o custo caiu, mas o preço continua o mesmo, porque ele termina em ,90.' : 'o custo mudou, mas o preço continua o mesmo, porque ele termina em ,90.');
    return '<p class="sub" style="margin-top:10px">' + (onde ? onde + ': ' + f : 'O' + f.slice(1)) + '</p>';
  }
  function folhaMudou(s, afetados, antes, x, frase, media) {
    var t = termos(), mudou = false, parados = [], cartoes = '';
    var html = '<div class="folha-topo"><h2>O que mudou</h2><button class="btn-mini" data-fechar>Fechar</button></div>' +
      '<p class="sub">' + esc(frase || x.nome + ' entra em ' + afetados.length + ' ' + (afetados.length > 1 ? plural(t.item) : t.item) + '.') + '</p>' +
      (media ? '<p class="sub">O app usa o preço médio: era ' + brl(media.de) + ', agora é ' + brl(media.para) + '.</p>' + porqueMedia(media) : '');
    afetados.forEach(function (it, i) {
      var linhas = '';
      s.canais.forEach(function (cn, ci) {
        var a = antes[i][ci], d = M.preco(s, it, cn);
        if (!a.viavel || !d.viavel || (d.foraDaFaixa && a.foraDaFaixa)) return;
        var igual = Math.abs(a.preco - d.preco) < 0.005;
        if (!igual) mudou = true; else parados.push(d.custoVenda - a.custoVenda);
        linhas += '<tr><td>' + esc(cn.nome) + '</td><td class="p">' + (igual ? brl(d.preco) + '<span class="l">não mudou</span>'
          : '<span class="riscado">' + brl(a.preco) + '</span> ' + brl(d.preco)) + '</td></tr>';
      });
      cartoes += '<div class="card"><b>' + esc(it.nome) + '</b><table class="precos">' + linhas + '</table>' + avisoHoje(s, it) + '</div>';
    });
    html += (porqueParado(parados, mudou ? 'Onde não mudou' : '') || (mudou ? '' : '<p class="sub">Nenhum preço mudou.</p>')) + cartoes;
    html += '<div class="folha-acoes"><button class="btn-cheio" data-fechar>Entendi</button></div>';
    abrirFolha(html, 'o_que_mudou');
    var folha = $('#folha');
    folha.oninput = null; folha.onchange = null;
    folha.onclick = function (e) {
      if (e.target.closest('[data-usaultimo]')) { fecharFolha(); return trocarConta('ultimo'); }
      if (e.target.closest('[data-fechar]') || e.target === folha) fecharFolha();
    };
  }

  // ---------- canais ----------
  function telaCanais() {
    var s = seg();
    var html = '<h1>Canais</h1><p class="sub">Onde você vende: comissão, taxa de pagamento e a margem que quer sobrar depois de tudo.</p>';
    s.canais.forEach(function (c, i) {
      html += '<div class="card toque linha-lista" data-can="' + i + '"><div class="d"><b>' + esc(c.nome) + '</b><span>comissão ' + pfmt(c.comissao) +
        '%, pagamento ' + pfmt(c.pagamento) + '%' + (c.taxaFixa ? ', ' + brl(c.taxaFixa) + ' por venda' : '') + '</span>' +
        (c.conferido ? '<span class="conf">' + (/^\d/.test(c.conferido) ? 'Taxa conferida em ' + esc(c.conferido) : esc(c.conferido.charAt(0).toUpperCase() + c.conferido.slice(1))) + '</span>' : '') +
        '</div><div class="v">margem ' + pfmt(c.margem) + '%</div></div>';
    });
    html += '<button class="btn-cheio btn-linha" id="novo-can">Adicionar canal</button>';
    $('#tela').innerHTML = html;
    $$('[data-can]').forEach(function (el) { el.onclick = function () { folhaCanal(+el.getAttribute('data-can')); }; });
    $('#novo-can').onclick = function () { folhaCanal(-1); };
  }

  function folhaCanal(idx) {
    var s = seg(), t = termos();
    var c = idx >= 0 ? clone(s.canais[idx]) : { nome: '', comissao: 0, pagamento: 0, taxaFixa: 0, margem: 0.3, entrega: false, obs: '' };
    var temEntrega = t.campos.indexOf('embEntrega') >= 0;
    var temFaixa = estado.atual === 'vendas_online' || c.faixaMin != null || c.faixaMax != null;
    abrirFolha('<div class="folha-topo"><h2>' + (idx >= 0 ? 'Editar canal' : 'Novo canal') + '</h2><button class="btn-mini" data-fechar>Fechar</button></div>' +
      campoTexto('f_nome', 'Nome', c.nome) +
      '<div class="grid2">' + campoTexto('f_com', 'Comissão (%)', pfmt(c.comissao)) + campoTexto('f_pag', 'Pagamento (%)', pfmt(c.pagamento)) + '</div>' +
      '<div class="grid2">' + campoTexto('f_fixa', 'Taxa fixa por venda (R$)', dfmt(c.taxaFixa)) + campoTexto('f_marg', 'Margem que você quer (%)', pfmt(c.margem)) + '</div><p class="sub" id="diz-marg"></p>' +
      (temFaixa ? '<div class="grid2">' + campoTexto('f_min', 'Faixa: preço mínimo', nfmt(c.faixaMin)) + campoTexto('f_max', 'Faixa: preço máximo', nfmt(c.faixaMax)) + '</div>' : '') +
      (temEntrega ? '<label class="check"><input type="checkbox" id="f_ent"' + (c.entrega ? ' checked' : '') + '> Usa a embalagem de entrega</label>' : '') +
      campoTexto('f_obs', 'Observação', MGSemAba(c.obs)) +
      '<label for="f_conf">Taxa conferida em</label><input type="text" id="f_conf" value="' + esc(c.conferido || '') + '">' +
      '<label for="f_fonte">Página oficial da taxa</label><input type="text" id="f_fonte" value="' + esc(c.fonte || '') + '" placeholder="https://...">' +
      (c.fonte ? '<p class="sub" style="margin-top:6px"><a href="' + esc(c.fonte) + '" target="_blank" rel="noopener">Abrir a página oficial</a></p>' : '') +
      '<p class="sub" style="margin-top:6px">Mudou a comissão, o pagamento ou a taxa fixa? A data passa a ser a de hoje.</p>' +
      '<div class="folha-acoes">' + (idx >= 0 ? '<button class="btn-perigo" id="excluir">Excluir</button>' : '') + '<button class="btn-cheio" id="salvar">Salvar</button></div>', idx >= 0 ? 'canal' : 'canal_novo');
    var folha = $('#folha');
    function dizMargem() { var m = num($('#f_marg').value); $('#diz-marg').textContent = m > 0 && m < 100 ? 'De cada R$ 100 vendidos, sobram ' + brl(m).replace(',00', '') + ' depois do custo, da sua hora e das taxas.' : ''; }
    dizMargem(); folha.oninput = dizMargem; folha.onchange = null;
    folha.onclick = function (e) {
      if (e.target.closest('[data-fechar]') || e.target === folha) return fecharFolha();
      if (e.target.id === 'excluir') {
        if (s.canais.length === 1) { e.target.textContent = 'Precisa de pelo menos 1 canal'; return; }
        if (!e.target.classList.contains('armado')) { e.target.classList.add('armado'); e.target.textContent = 'Toque de novo para excluir'; return; }
        s.canais.splice(idx, 1); gravar(); fecharFolha(); pintar(); return;
      }
      if (e.target.id === 'salvar') {
        c.nome = $('#f_nome').value.trim(); if (!c.nome) { $('#f_nome').focus(); return erroFolha('Falta o nome.'); }
        var velho = [c.comissao, c.pagamento, c.taxaFixa].join('|'), confVelho = c.conferido || '';
        c.comissao = num($('#f_com').value) / 100; c.pagamento = num($('#f_pag').value) / 100;
        c.taxaFixa = num($('#f_fixa').value); c.margem = num($('#f_marg').value) / 100;
        c.conferido = $('#f_conf').value.trim() || null; c.fonte = $('#f_fonte').value.trim() || null;
        if (velho !== [c.comissao, c.pagamento, c.taxaFixa].join('|') && (c.conferido || '') === confVelho) {
          c.conferido = new Date().toLocaleDateString('pt-BR') + ' (por você)';
        }
        if (temFaixa) {
          c.faixaMin = $('#f_min').value.trim() === '' ? null : num($('#f_min').value);
          c.faixaMax = $('#f_max').value.trim() === '' ? null : num($('#f_max').value);
        }
        if (temEntrega) c.entrega = $('#f_ent').checked;
        c.obs = $('#f_obs').value.trim();
        if (erroFolha(V.canal(c) || cabe(idx, s.canais, 30))) return;
        if (idx >= 0) s.canais[idx] = c; else s.canais.push(c);
        gravar(); U.fez(idx >= 0 ? 'canal' : 'canal_novo', folha); fecharFolha(); pintar();
      }
    };
  }

  // ---------- ajustes ----------
  function telaAjustes() {
    var s = seg(), cfg = s.config;
    var html = '<h1>Ajustes</h1>' +
      '<div class="card"><h2 style="margin-top:0">Imposto</h2>' + campoAj('config.imposto', 'Imposto sobre vendas (%)', pfmt(cfg.imposto), 'pct', 'MEI: 0') + '</div>' +
      '<div class="card"><h2 style="margin-top:0">Valor da hora</h2><label for="aj_modo">Como calcular</label><select id="aj_modo">' +
      [['manual', 'Eu digito quanto vale a minha hora'], ['custos', 'Pelos custos do mês e as horas de trabalho'], ['nenhum', 'Não cobro pelo tempo']].map(function (o) {
        return '<option value="' + o[0] + '"' + (cfg.horaModo === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select>';
    if (cfg.horaModo === 'manual') html += campoAj('config.valorHora', 'Valor da sua hora (R$)', dfmt(cfg.valorHora), 'num');
    if (cfg.horaModo === 'custos') {
      html += '<h2>Custos fixos do mês</h2><table class="mini-tabela">' + s.custosFixos.map(function (c, i) {
        return '<tr><td><input type="text" data-aj="custosFixos.' + i + '.nome" data-tipo="txt" value="' + esc(c.nome) + '"></td><td style="width:34%"><input type="text" inputmode="decimal" data-aj="custosFixos.' + i + '.valor" data-tipo="num" value="' + nfmt(c.valor) + '"></td><td style="width:34px"><button class="btn-mini x" data-tirafixo="' + i + '">x</button></td></tr>';
      }).join('') + '</table><button class="btn-mini" id="add-fixo" style="margin-top:6px">Adicionar custo</button>' +
        '<h2>Equipamentos <small style="font-weight:500;color:var(--suave)">(desgaste por mês)</small></h2><table class="mini-tabela">' + s.equipamentos.map(function (e, i) {
          return '<tr><td><input type="text" data-aj="equipamentos.' + i + '.nome" data-tipo="txt" value="' + esc(e.nome) + '"></td><td style="width:26%"><input type="text" inputmode="decimal" data-aj="equipamentos.' + i + '.valor" data-tipo="num" value="' + nfmt(e.valor) + '" aria-label="Valor pago"></td><td style="width:18%"><input type="text" inputmode="decimal" data-aj="equipamentos.' + i + '.meses" data-tipo="num" value="' + nfmt(e.meses) + '" aria-label="Vida útil em meses"></td><td style="width:34px"><button class="btn-mini x" data-tiraeq="' + i + '">x</button></td></tr>';
        }).join('') + '</table><p class="sub" style="margin:4px 0 0">Valor pago e vida útil em meses.</p><button class="btn-mini" id="add-eq" style="margin-top:6px">Adicionar equipamento</button>' +
        '<div class="grid2">' + campoAj('config.horasSemana', 'Horas por semana', nfmt(cfg.horasSemana), 'num') + campoAj('config.profissionais', 'Profissionais ou cadeiras', nfmt(cfg.profissionais), 'num') + '</div>' +
        campoAj('config.ocupacao', 'Ocupação realista (%)', pfmt(cfg.ocupacao), 'pct', 'quanto da agenda enche de verdade') +
        '<div class="resumo">Custos do mês: <b>' + brl(M.totalFixos(s)) + '</b><br>Horas vendáveis: <b>' + nfmt(Math.round(M.horasVendaveis(cfg) * 10) / 10) +
        '</b><br>Custo da hora: <b>' + brl(M.valorHora(s)) + '</b> (o minuto: ' + brl(M.valorHora(s) / 60) + ')</div>';
    }
    if (cfg.horaModo !== 'nenhum' && !(M.valorHora(s) > 0)) html += '<div class="aviso">A sua hora está valendo R$ 0, e o preço sai baixo. ' +
      (cfg.horaModo === 'custos' ? 'Preencha os custos do mês e inclua quanto você quer ganhar.' : 'Digite quanto vale a sua hora.') + '</div>';
    html += '</div><div class="card"><h2 style="margin-top:0">Negócio</h2><p class="sub">Você está em ' + esc(s.nome) + '. Os dados de cada negócio ficam guardados.</p>' +
      '<button class="btn-linha" id="trocar">Trocar de negócio</button>' +
      '<button class="btn-linha btn-perigo" id="recomecar" style="margin-top:8px">Voltar aos números de exemplo</button></div>' +
      '<div class="card"><h2 style="margin-top:0">Sua loja</h2><label for="aj_loja">Nome da loja</label><input type="text" id="aj_loja" data-aj="loja" data-tipo="txt" maxlength="40" autocomplete="organization" value="' + esc(s.loja || '') + '">' +
      '<p class="sub" style="margin:6px 0 0">Aparece no alto do app' + (termos().pedidos ? ' e no pedido que você manda no WhatsApp' : (termos().agenda ? ' e na mensagem que você manda no WhatsApp' : '')) + '.</p></div>' +
      '<div class="card"><h2 style="margin-top:0">Sua conta</h2><p class="sub">' + esc(conta.email) + '<br>' + esc(fraseConta()) + '</p>' +
      '<button class="btn-linha" data-senha>' + (conta.senha ? 'Trocar a senha' : 'Criar uma senha') + '</button>' +
      '<button class="btn-linha" data-sair style="margin-top:8px">Sair deste aparelho</button>' +
      '<button class="btn-linha btn-perigo" data-apagar-conta style="margin-top:8px">Apagar a minha conta</button>' +
      (MG_CONFIG.uso ? '<label class="check"><input type="checkbox" id="aj_uso"' + (U.ligado() ? ' checked' : '') + '>Sistema de melhoria contínua</label><p class="sub">Esta opção ativada nos permite aperfeiçoar o sistema com base no uso real.</p>' : '') +
      '<p class="sub centro"><a href="privacidade.html" target="_blank" rel="noopener">Privacidade: o que a gente guarda</a></p></div>';
    $('#tela').innerHTML = html;
  }
  document.addEventListener('change', function (e) {
    var el = e.target; if (el.id !== 'aj_uso' || !conta) return;
    var quer = el.checked; el.disabled = true;
    U.ligar(quer).then(function () { recado(quer ? 'Melhoria contínua ligada. Obrigado por ajudar.' : 'Melhoria contínua desligada.'); },
      function (x) { el.checked = !quer; recado(x && x.rede ? 'Sem internet. Confira a conexão e tente de novo.' : 'Não deu para mudar agora. Tente de novo em alguns minutos.'); })
      .then(function () { el.disabled = false; });
  });
  function campoAj(path, rot, val, tipo, dica) {
    return '<label>' + esc(rot) + (dica ? ' <small>' + esc(dica) + '</small>' : '') + '</label><input type="text" inputmode="decimal" data-aj="' + path + '" data-tipo="' + tipo + '" value="' + esc(val) + '">';
  }
  function poe(obj, path, v) { var p = path.split('.'); for (var i = 0; i < p.length - 1; i++) obj = obj[p[i]] || (obj[p[i]] = {}); obj[p[p.length - 1]] = v; }
  document.addEventListener('change', function (e) {
    if (!seg() || (aba !== 'ajustes' && aba !== 'contas')) return;
    var el = e.target, s = seg();
    if (el.id === 'aj_modo') { s.config.horaModo = el.value; gravar(); pintar(); return; }
    var path = el.getAttribute('data-aj'); if (!path) return;
    var tipo = el.getAttribute('data-tipo');
    var teste = clone(s), v = tipo === 'txt' ? (path === 'loja' ? nomeLoja(el.value) : el.value) : (tipo === 'pct' ? num(el.value) / 100 : num(el.value));
    poe(teste, path, v);
    var erro = V.ajustes(teste);
    if (erro) { recado(erro); pintar(); return; }
    poe(s, path, v);
    gravar(); pintar();
  });
  document.addEventListener('click', function (e) {
    if (!seg() || (aba !== 'ajustes' && aba !== 'contas') || e.target.closest('#folha')) return;
    var s = seg(), el = e.target;
    if (travado() && (el.id === 'add-fixo' || el.id === 'add-eq' || el.hasAttribute('data-tirafixo') || el.hasAttribute('data-tiraeq'))) { recado(fraseTrava()); return; }
    if ((el.id === 'add-fixo' && s.custosFixos.length >= 100) || (el.id === 'add-eq' && s.equipamentos.length >= 100)) { recado('Chegou ao limite de 100 nesta lista.'); return; }
    if (el.id === 'add-fixo') { s.custosFixos.push({ nome: 'Novo custo', valor: 0 }); gravar(); pintar(); }
    else if (el.id === 'add-eq') { s.equipamentos.push({ nome: 'Equipamento', valor: 0, meses: 36 }); gravar(); pintar(); }
    else if (el.hasAttribute('data-tirafixo')) { s.custosFixos.splice(+el.getAttribute('data-tirafixo'), 1); gravar(); pintar(); }
    else if (el.hasAttribute('data-tiraeq')) { s.equipamentos.splice(+el.getAttribute('data-tiraeq'), 1); gravar(); pintar(); }
    else if (el.id === 'trocar') { estado.atual = null; gravar(); pintar(); }
    else if (el.id === 'recomecar') {
      if (!el.classList.contains('armado')) { el.classList.add('armado'); el.textContent = 'Apaga o que você digitou. Toque de novo'; return; }
      var minha = seg().config.agenda, zero = modelo(estado.atual); if (minha) zero.config.agenda = minha;      // os horários marcados continuam: o de atendimento também
      estado.dados[estado.atual] = zero; gravar(); aba = 'precos'; pintar();
    }
  });

  // ---------- folha ----------
  function abrirFolha(html, uso) { var f = $('#folha'); f._fez = false; f.setAttribute('data-uso', uso || 'outra'); f.innerHTML = '<div class="folha-in">' + html + '</div>'; f.hidden = false; document.body.style.overflow = 'hidden'; }
  function fecharFolha() { var f = $('#folha'); U.fechou(f); f.hidden = true; f.innerHTML = ''; f.onclick = f.oninput = f.onchange = null; if (!$('.camada')) document.body.style.overflow = ''; setTimeout(depoisDaFolha, 0); }
  function erroFolha(frase) {
    if (!frase) return false;
    U.aviso(frase);
    var el = $('#erro-folha'), acoes = $('#folha .folha-acoes');
    if (!el) { el = document.createElement('p'); el.id = 'erro-folha'; el.className = 'erro'; el.setAttribute('role', 'alert'); acoes.parentNode.insertBefore(el, acoes); }
    el.textContent = frase; el.scrollIntoView({ block: 'center' });
    return true;
  }
  function cabe(idx, lista, max) { return idx < 0 && lista.length >= max ? 'Chegou ao limite de ' + max + ' nesta lista.' : ''; }
  var relogioRecado;
  function recado(frase) {
    var el = $('#recado'); el.textContent = frase; el.hidden = false; U.aviso(frase, true);
    clearTimeout(relogioRecado); relogioRecado = setTimeout(function () { el.hidden = true; }, 6000);
  }

  // ---------- acesso: teste de 7 dias, pago ou travado ----------
  // Quem decide é o servidor (tem_acesso). Sem internet, vale a data que ele mandou por último.
  function travado() {
    var a = estado.situacao;
    if (!conta || !a) return false;
    if (!a.tem_acesso) return true;
    var pago = a.pago_ate && new Date(a.pago_ate + 'T23:59:59') >= new Date();
    return !pago && !!a.teste_fim && new Date(a.teste_fim) <= new Date();
  }
  function semPrazo(a) { return !!a && String(a.pago_ate || '') >= '2099'; }      // acesso dado pela casa: não vence e não tem assinatura
  function dia(d) { return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
  function hora(d) { return new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function fraseTeste(fim) {
    fim = new Date(fim);
    var dias = Math.ceil((fim - new Date() - 3600000) / 86400000);   // 1 h de folga: relógio do aparelho atrasado não pode virar "8 dias"
    if (dias > 1) return 'Teste grátis: faltam ' + dias + ' dias.';
    return 'Teste grátis: termina ' + (fim.toDateString() === new Date().toDateString() ? 'hoje' : 'amanhã') + ' às ' + hora(fim) + '.';
  }
  function fraseTrava() {
    var a = estado.situacao || {};
    return (a.pago_ate ? 'O seu acesso venceu em ' + dia(a.pago_ate + 'T12:00:00') + '.' : 'O seu teste grátis terminou.') +
      ' Os seus números ficam guardados' + (a.guarda_ate ? ' até ' + dia(a.guarda_ate + 'T12:00:00') : '') + ' e você pode ver tudo, mas não dá para mudar.';
  }
  function fraseConta() {
    var a = estado.situacao;
    if (!a) return '';
    if (travado()) return fraseTrava();
    if (semPrazo(a)) return 'Acesso liberado, sem prazo e sem cobrança.';
    if (a.pago_ate && new Date(a.pago_ate + 'T23:59:59') >= new Date()) return 'Acesso pago até ' + dia(a.pago_ate + 'T12:00:00') + '/' + a.pago_ate.slice(0, 4) + '.';
    return a.teste_fim ? fraseTeste(a.teste_fim) : '';
  }
  function pintarFaixa() {
    var f = $('#faixa'), a = estado.situacao;
    var pago = a && a.pago_ate && !travado() && new Date(a.pago_ate + 'T23:59:59') >= new Date();
    if (!conta || !a || pago) { f.hidden = true; return; }
    f.className = 'faixa' + (travado() ? ' presa' : '');
    f.innerHTML = esc(fraseConta()) + (travado() ? '<button class="btn-cheio" data-assinar>Quero continuar</button>' : ' <button class="link" data-assinar>E depois?</button>');
    f.hidden = false;
  }
  // O preço e o próximo passo, no teste e depois dele. Sem o link dos planos, a pessoa fala com a gente e recebe o link.
  function folhaAssinar() {
    var a = estado.situacao || {}, C = MG_CONFIG, preso = travado(), n = G.lista('pedidos', estado.atual).length;
    var aberta = C.planos.every(function (p) { return p.link; });
    var ate = a.guarda_ate ? ' até ' + dia(a.guarda_ate + 'T12:00:00') : '';
    var fim = a.teste_fim ? new Date(a.teste_fim) : null;
    abrirFolha(topoFolha(preso ? 'Quer continuar?' : 'E depois do teste?') +
      '<p>' + (preso ? esc(a.pago_ate ? 'O seu acesso venceu em ' + dia(a.pago_ate + 'T12:00:00') + '.' : 'O seu teste grátis terminou.') + (n ? (termos().agenda ? ' Você já marcou ' + n + (n === 1 ? ' horário' : ' horários') : ' Você já anotou ' + n + (n === 1 ? ' pedido' : ' pedidos')) + ' aqui.' : '')
        : 'O seu teste vai até ' + dia(fim) + ' às ' + hora(fim) + '. Você não pôs cartão, então nada é cobrado sozinho.') + '</p>' +
      '<p class="sub">Os três planos têm o app inteiro, em todos os seus aparelhos. Se você assinar, a cobrança se repete todo mês, a cada 3 meses ou todo ano, até você cancelar.</p>' +
      '<div class="planos">' + C.planos.map(function (p) {
        var d = '<span class="nome">' + esc(p.nome) + '</span><span class="valor"><b>' + esc(p.preco) + '</b> ' + esc(p.cada) + '</span><span class="sub">' + esc(p.conta) + '</span>';
        return aberta ? '<a class="plano" href="' + esc(p.link) + '" target="_blank" rel="noopener">' + d + '<span class="ir">Assinar o ' + esc(p.nome.toLowerCase()) + '</span></a>' : '<div class="plano">' + d + '</div>';
      }).join('') + '</div>' +
      '<p class="sub">' + (aberta ? 'Na compra, use o mesmo e-mail daqui: <b>' + esc(conta.email) + '</b>. A gente libera o seu acesso em até 1 dia útil depois do pagamento.'
        : 'A assinatura ainda não abriu. Fale com a gente, e a gente avisa e manda o link quando abrir. Diga o e-mail que você usa aqui: <b>' + esc(conta.email) + '</b>') + '</p>' +
      (aberta ? '' : '<div class="folha-acoes sobre"><a class="btn btn-cheio" href="' + esc(C.direct) + '" target="_blank" rel="noopener">Falar no direct do Instagram</a><a class="btn" href="mailto:' + esc(C.email) + '?subject=' + encodeURIComponent('Quero continuar no app') + '">Falar por e-mail</a></div>') +
      '<p class="sub centro">Não quer continuar? Não precisa fazer nada. Os seus números ficam guardados' + ate + ' e depois são apagados.</p>', 'assinar');
    $('#folha').onclick = function (ev) { if (ev.target.closest('[data-fechar]') || ev.target === this) fecharFolha(); };
  }
  document.addEventListener('click', function (e) { if (conta && e.target.closest('[data-assinar]')) folhaAssinar(); });
  // Travado: dá para abrir e ver tudo. O que muda alguma coisa para aqui, antes de chegar aos botões.
  var MUDA = '#salvar,#excluir,#duplicar,#novo-item,#novo-ins,#novo-can,#add-linha,#add-fixo,#add-eq,[data-tira],[data-escala],[data-tirafixo],[data-tiraeq],#recomecar,[data-muda]';
  document.addEventListener('click', function (e) {
    if (travado() && e.target.closest(MUDA)) { e.stopImmediatePropagation(); e.preventDefault(); recado(fraseTrava()); }
  }, true);

  // ---------- nuvem ----------
  var relogioEnvio = null, enviando = false, deNovo = false, conflito = null, espera = 0;
  function sinal(txt) { $('#topo-sinc').textContent = txt; }
  function temSujo() { return Object.keys(estado.sujo).length > 0; }
  function falta() { return temSujo() || G.temSujo(); }
  function agendarEnvio(ms) { clearTimeout(relogioEnvio); relogioEnvio = setTimeout(enviar, ms); if (temSujo()) sinal('Salvando...'); }
  // Compara o conteúdo sem ligar para a ordem dos campos (o banco devolve em outra ordem).
  function igual(a, b) { return canonico(a) === canonico(b); }
  function canonico(x) {
    if (Array.isArray(x)) return '[' + x.map(canonico).join(',') + ']';
    if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + canonico(x[k]); }).join(',') + '}';
    return JSON.stringify(x === undefined ? null : x);
  }
  function mexendo() {
    var el = document.activeElement;
    return temFolha() || (el && /^(INPUT|SELECT)$/.test(el.tagName) && $('#tela').contains(el));
  }

  function enviar() {
    if (!conta) return;
    if (enviando) { deNovo = true; return; }
    var dona = conta.id, fila = Object.keys(estado.sujo).filter(function (k) { return !(conflito && conflito.segmento === k); });
    if (!fila.length || travado()) { pintarSinal(); return; }
    enviando = true; sinal('Salvando...');
    fila.reduce(function (p, k) { return p.then(function () { if (conta && conta.id === dona) return enviarUm(k); }); }, Promise.resolve())
      .then(function () { espera = 0; pintarSinal(); }, function (e) {
        if (e && e.rede) { espera = Math.min(60000, (espera || 5000) * 2); relogioEnvio = setTimeout(enviar, espera); sinal('Sem internet: salvo só neste aparelho'); }
        else if (!(e && e.caiu)) { sinal('Não subiu ainda: salvo só neste aparelho'); if (e && e.frase) recado(e.frase); }
      }).then(function () { enviando = false; if (deNovo) { deNovo = false; agendarEnvio(200); } });
  }
  function pintarSinal() {
    var p = G.andamento();
    sinal(!conta || !estado.carregado ? '' : (temSujo() || p === 'indo' ? (travado() ? '' : 'Salvando...') : (p === 'fora' ? 'Sem internet: salvo só neste aparelho' : (p === 'parado' ? 'Um pedido não subiu: abra e confira' : 'Salvo'))));
  }

  function enviarUm(k) {
    var erro = V.tudo(estado.dados[k]);
    if (erro) return Promise.reject({ frase: 'Falta corrigir um número para salvar na nuvem: ' + erro });
    var foto = memo[k], dados = JSON.parse(foto);
    // O que foi mandado fica anotado: se a resposta se perder no caminho, dá para saber que aquela versão na nuvem é nossa.
    var antes = estado.enviando[k]; estado.enviando[k] = foto; guardarLocal();
    return N.gravar(k, dados, estado.base[k]).then(function (r) {
      if (r.ok && r.dados && r.dados.length === 1) return subiu(k, r.dados[0].atualizado_em, foto);
      var cod = (r.dados && r.dados.code) || '';
      if (cod === '23514') throw { frase: 'Um número não foi aceito. Confira o que você mudou por último em ' + estado.dados[k].nome + '.' };
      if (r.status === 429 || r.status >= 500) throw { rede: true };
      if (!r.ok && cod !== '23505' && cod !== '42501') throw { frase: 'Não deu para salvar na nuvem agora. Os números estão guardados neste aparelho.' };
      return entender(k, antes, foto);
    });
  }
  function subiu(k, versao, foto) {
    estado.base[k] = versao; delete estado.enviando[k];
    if (memo[k] === foto) delete estado.sujo[k]; else deNovo = true;
    guardarLocal();
  }
  // Voltou 0 linha ou recusa: ou o acesso acabou, ou outro aparelho gravou antes.
  function entender(k, antes, foto) {
    return Promise.all([N.situacao(), N.baixar(k)]).then(function (v) {
      estado.situacao = v[0]; guardarLocal();
      if (travado()) { pintar(); return; }
      var linha = v[1][0];
      if (!linha) { estado.base[k] = null; delete estado.enviando[k]; deNovo = true; return; }
      if (igual(linha.dados, JSON.parse(foto))) return subiu(k, linha.atualizado_em, foto);
      if (linha.atualizado_em === estado.base[k] || (antes && igual(linha.dados, JSON.parse(antes)))) {
        estado.base[k] = linha.atualizado_em; deNovo = true; guardarLocal(); return;
      }
      conflito = linha; perguntarConflito();
    });
  }

  function aceitar(linha) {
    var k = linha.segmento;
    estado.dados[k] = linha.dados; estado.base[k] = linha.atualizado_em; memo[k] = JSON.stringify(linha.dados);
    delete estado.sujo[k]; delete estado.enviando[k];
  }
  function perguntarConflito() {
    if (!conflito || temFolha()) return;
    var k = conflito.segmento, nome = (estado.dados[k] || conflito.dados).nome;
    abrirFolha('<h2>Qual versão fica?</h2><p class="sub">Os seus números de ' + esc(nome) + ' foram mudados em outro aparelho em ' + dia(conflito.atualizado_em) +
      ' às ' + hora(conflito.atualizado_em) + ', e este aparelho tem mudanças que ainda não tinham subido. A que não ficar será apagada.</p>' +
      '<button class="btn-cheio btn-linha" data-fica="nuvem">Ficar com a do outro aparelho</button>' +
      '<button class="btn-linha" data-fica="aqui" style="margin-top:8px">Ficar com a deste aparelho</button>', 'conflito');
    $('#folha').onclick = function (e) {
      var b = e.target.closest('[data-fica]'); if (!b) return;
      if (b.getAttribute('data-fica') === 'nuvem') aceitar(conflito);
      else { estado.base[k] = conflito.atualizado_em; delete estado.enviando[k]; }
      conflito = null; guardarLocal(); fecharFolha(); pintar(); agendarEnvio(100);
    };
  }
  function depoisDaFolha() { if (conflito) perguntarConflito(); else if (G.conflito()) T.conflito(); }

  // Traz o que está na nuvem. O que mudou aqui e ainda não subiu nunca é trocado sem perguntar.
  function atualizar() {
    var dona = conta.id;
    return Promise.all([N.situacao(), N.baixar()]).then(function (v) {
      if (!conta || conta.id !== dona) return;
      estado.situacao = v[0];
      if (estado.carregado && (mexendo() || enviando)) { guardarLocal(); return; }
      var naNuvem = {};
      v[1].forEach(function (linha) {
        var k = linha.segmento; naNuvem[k] = true;
        if (!estado.dados[k] || !estado.sujo[k]) aceitar(linha);
        else if (linha.atualizado_em !== estado.base[k] && !igual(linha.dados, estado.dados[k])) {
          if (estado.enviando[k] && igual(linha.dados, JSON.parse(estado.enviando[k]))) estado.base[k] = linha.atualizado_em;
          else conflito = conflito || linha;
        } else if (linha.atualizado_em !== estado.base[k]) aceitar(linha);
      });
      Object.keys(estado.dados).forEach(function (k) {
        if (naNuvem[k]) return;
        if (estado.base[k] && !estado.sujo[k]) { delete estado.dados[k]; delete estado.base[k]; delete memo[k]; }
        else { estado.base[k] = null; estado.sujo[k] = true; }
      });
      var ids = Object.keys(estado.dados);
      if (estado.atual && !estado.dados[estado.atual]) estado.atual = null;
      if (!estado.carregado && !estado.atual && ids.length === 1) estado.atual = ids[0];
      // Quem já usava o app antes dos preparos: a receita passa a abrir em árvore, com o mesmo custo.
      if (!conflito && !travado()) ids.forEach(function (k) {
        if (MG_PREPAROS[k] && !estado.dados[k].preparos) estado.dados[k] = MGComArvore(estado.dados[k]);
      });
      estado.carregado = true; gravar(); pintar(); pintarSinal();
      if (conflito) perguntarConflito();
      if (temSujo()) agendarEnvio(100);
      G.baixar().catch(function () {});       // pedidos vêm à parte: se falharem, os preços continuam funcionando
    });
  }

  // ---------- entrar e sair ----------
  function abrirConta(sessao) {
    conta = { id: sessao.id, email: sessao.email, senha: sessao.senha };
    try { localStorage.setItem(PORTA, '1'); localStorage.removeItem(FALTA); } catch (e) {}
    estado = lerLocal() || novoEstado(); lembrar(); G.abrir(conta.id); U.abrir(conta.id, N);
    if (G.lista('pedidos', estado.atual).length) aba = casa();
    if (estado.carregado) pintar(); else telaCarregando();
    atualizar().catch(function (e) {
      if (!conta || (e && e.caiu)) return;
      if (estado.carregado) { sinal('Sem internet: salvo só neste aparelho'); return; }
      $('#tela').innerHTML = '<h1>Não deu para carregar</h1><p class="sub">Confira a internet e tente de novo.</p><button class="btn-cheio btn-linha" id="de-novo">Tentar de novo</button>';
      $('#de-novo').onclick = function () { abrirConta(sessao); };
    });
  }
  function telaCarregando() { moldura(); $('#tela').innerHTML = '<div class="card vazio" style="margin-top:18px">Carregando os seus números...</div>'; }
  function moldura() {
    document.documentElement.style.removeProperty('--escuro'); document.documentElement.style.removeProperty('--destaque');
    $('meta[name=theme-color]').setAttribute('content', '#132A44');
    digitouLoja = ''; pintarMarca(''); $('#topo-seg').textContent = ''; $('#abas').innerHTML = ''; $('#faixa').hidden = true; sinal('');
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sair]'); if (!b || !conta) return;
    if (falta() && !travado() && !b.classList.contains('armado')) {
      b.classList.add('armado'); agendarEnvio(0); G.enviar();
      b.textContent = 'Há mudanças que ainda não subiram. Toque de novo para sair e perder'; return;
    }
    localStorage.removeItem(chave()); localStorage.removeItem(LEMBRA); G.esquecer(); fecharConta(); N.sair(); telaEmail();
  });
  // Apagar a conta: pede o e-mail digitado, para ninguém apagar sem querer. Vale mesmo com o teste terminado.
  document.addEventListener('click', function (e) {
    if (!conta || !e.target.closest('[data-apagar-conta]')) return;
    var a = estado.situacao || {}, email = conta.email;
    abrirFolha(topoFolha('Apagar a minha conta') + '<p>Apaga agora o seu login, os seus números, os seus clientes e os seus pedidos, em todos os negócios. <b>Não dá para desfazer.</b></p><p class="sub" style="margin-top:8px">Usa o app em outros aparelhos? Antes, toque em Sair deste aparelho em cada um. Apagar aqui não tira a cópia que ficou neles.</p>' +
      (a.pago_ate && !semPrazo(a) ? '<div class="aviso">Você tem uma assinatura. Cancele a cobrança na Kiwify antes: apagar a conta aqui não cancela o pagamento.</div>' : '') +
      '<label for="ac_email">Para confirmar, digite o seu e-mail <small>' + esc(email) + '</small></label><input type="email" id="ac_email" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      '<div class="folha-acoes"><button class="btn-perigo" id="ac_vai">Apagar tudo</button><button class="btn-cheio" data-fechar>Não apagar</button></div>', 'apagar_conta');
    $('#folha').onclick = function (ev) { if (ev.target.closest('[data-fechar]') || ev.target === this) fecharFolha(); };
    $('#ac_vai').onclick = function () {
      var b = this;
      if ($('#ac_email').value.trim().toLowerCase() !== email.toLowerCase()) { erroFolha('O e-mail não é igual ao da sua conta.'); return; }
      b.disabled = true; b.textContent = 'Apagando...'; clearTimeout(relogioEnvio);
      N.apagarConta(email).then(function (foi) {
        if (!foi) throw {};
        localStorage.removeItem(chave()); localStorage.removeItem(LEMBRA); G.esquecer(); localStorage.removeItem(PORTA); fecharConta(); telaEmail('', 'A sua conta e tudo o que você digitou foram apagados.');
      }).catch(function (x) {
        if (x && x.caiu) return;
        b.disabled = false; b.textContent = 'Apagar tudo';
        erroFolha(x && x.rede ? 'Sem internet. Nada foi apagado: confira a conexão e tente de novo.' : 'Não deu para apagar agora. Nada mudou. Tente de novo em alguns minutos.');
      });
    };
  });
  function fecharConta() {
    U.fechar(); primeira = true;
    clearTimeout(relogioEnvio); G.fechar(); conta = null; conflito = null; deNovo = false; estado = novoEstado(); memo = {}; aba = 'precos';
    $$('.camada').forEach(function (d) { d.remove(); }); document.body.style.overflow = '';
    if (!$('#folha').hidden) fecharFolha();
  }
  N.quandoCair(function () {
    var email = conta ? conta.email : '';
    fecharConta(); telaEmail(email, 'Por segurança, entre de novo para ver os seus números.', 'volta');
  });

  // O e-mail que está esperando o código fica anotado: no celular, ir ao aplicativo de e-mail pode recarregar esta página.
  var ESPERA = 'mg_login_espera';
  function pendente() {
    try { var p = JSON.parse(localStorage.getItem(ESPERA)); return p && Date.now() - p.quando < 3600000 ? p : null; } catch (e) { return null; }
  }

  // Um aceite só, na entrada: tudo sobre os dados está em privacidade.html, e as outras telas não repetem. Fica marcado neste aparelho até sair da conta.
  // Sem o aceite não sai código, então toda conta criada a partir daqui aceitou. Mudou a página em algo importante? Troque a data, e o app pergunta de novo na próxima entrada.
  var ACEITE = '2026-12-30b', LEMBRA = 'mg_aceito';
  function aceitou() { try { return localStorage.getItem(LEMBRA) === ACEITE; } catch (e) { return false; } }

  // Duas portas, sempre à vista: quem chega pede o código e cria a senha; quem já tem conta entra com a senha.
  // O Safari do iPhone apaga o que o app guarda depois de 7 dias sem abrir. Por isso o aparelho só sugere a porta, e a pessoa troca com um toque.
  var PORTA = 'mg_porta', FALTA = 'mg_falta_senha';
  function telaEmail(email, frase, porta) {
    var volta = porta ? porta === 'volta' : !!localStorage.getItem(PORTA);
    moldura();
    $('#tela').innerHTML = '<h1>' + (volta ? 'Entre na sua conta' : 'Crie a sua conta') + '</h1>' +
      '<div class="sub-abas"><button type="button" data-porta="nova" aria-pressed="' + !volta + '" class="' + (volta ? '' : 'on') + '">Primeira vez</button><button type="button" data-porta="volta" aria-pressed="' + volta + '" class="' + (volta ? 'on' : '') + '">Já tenho conta</button></div>' +
      '<form id="f-email" class="card" novalidate><label for="l_email" style="margin-top:0">Seu e-mail</label>' +
      '<input type="email" id="l_email" name="email" autocomplete="' + (volta ? 'username' : 'email') + '" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="254" value="' + esc(email || '') + '">' +
      (volta ? campoSenha('Sua senha', 'current-password')
        : '<p class="sub" style="margin:6px 0 0">A gente manda um código para ele. Depois, você cria a sua senha.</p><label class="check"><input type="checkbox" id="l_aceito"' + (aceitou() ? ' checked' : '') + '><span>Li e aceito <a href="privacidade.html" target="_blank" rel="noopener">como o app usa os dados</a></span></label>') +
      '<div id="l_robo" class="robo"></div><p class="erro" id="l_erro" role="alert"' + (frase ? '' : ' hidden') + '>' + esc(frase || '') + '</p>' +
      '<button class="btn-cheio btn-linha" id="l_vai" style="margin-top:14px">' + (volta ? 'Entrar' : 'Receber o código') + '</button>' +
      (volta ? '<p class="centro"><button type="button" class="link" id="l_esqueci">Esqueci ou não tenho senha</button></p>' : '') + '</form>' +
      (volta ? '' : '<p class="sub centro">No primeiro acesso você ganha 7 dias grátis, sem cartão. Depois, ' + esc(MG_CONFIG.preco) + ', só se você quiser.</p>');
    MGRobo.mostrar($('#l_robo'));
    $$('[data-porta]').forEach(function (b) { b.onclick = function () { telaEmail($('#l_email').value.trim(), '', b.getAttribute('data-porta')); }; });
    function lerEmail() {
      var v = $('#l_email').value.trim().toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return v;
      erroLogin(v ? 'Confira o e-mail: parece que falta alguma coisa nele.' : 'Digite o seu e-mail.'); $('#l_email').focus(); return '';
    }
    function mandarCodigo(v, esqueci, botao) {
      ocupado('Mandando...');
      MGRobo.pegar().then(function (prova) { return N.pedirCodigo(v, prova, esqueci); }).then(function () {
        localStorage.setItem(ESPERA, JSON.stringify({ email: v, quando: Date.now(), esqueci: esqueci })); telaCodigo(v);
      }).catch(function (x) { livre(botao); erroLogin(fraseErro(x)); });
    }
    $('#f-email').onsubmit = function (e) {
      e.preventDefault();
      var v = lerEmail(); if (!v) return;
      if (volta) {
        var senha = $('#l_senha').value;
        if (!senha) { erroLogin('Digite a sua senha.'); $('#l_senha').focus(); return; }
        ocupado('Entrando...');
        MGRobo.pegar().then(function (prova) { return N.entrarComSenha(v, senha, prova); }).then(abrirConta)
          .catch(function (x) { livre('Entrar'); erroLogin(fraseErro(x)); });
        return;
      }
      if (!$('#l_aceito').checked) { erroLogin('Para continuar, marque que você leu e aceita.'); $('#l_aceito').focus(); return; }
      try { localStorage.setItem(LEMBRA, ACEITE); } catch (x) {}
      mandarCodigo(v, false, 'Receber o código');
    };
    if (volta) { ligarSenha($('#f-email')); $('#l_esqueci').onclick = function () { var v = lerEmail(); if (v) mandarCodigo(v, true, 'Entrar'); }; }
  }

  // ---------- senha ----------
  function campoSenha(rot, qual, dica) {
    return '<label for="l_senha">' + rot + (dica ? ' <small>' + dica + '</small>' : '') + '</label><div class="com-olho"><input type="password" id="l_senha" name="senha" autocomplete="' + qual + '" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="72"><button type="button" class="btn-mini" data-olho>Mostrar</button></div>';
  }
  function ligarSenha(onde) {
    var b = $('[data-olho]', onde), c = $('#l_senha', onde);
    b.onclick = function () { var ver = c.type === 'password'; c.type = ver ? 'text' : 'password'; b.textContent = ver ? 'Esconder' : 'Mostrar'; c.focus(); };
  }
  function senhaRuim(v, email) {
    if (v.length < 8) return 'A senha precisa de 8 letras ou números, no mínimo.';
    if (new TextEncoder().encode(v).length > 72) return 'A senha ficou comprida demais.';
    var x = v.toLowerCase();
    return /^(.)\1+$/.test(x) || '01234567890'.indexOf(x) >= 0 || '9876543210'.indexOf(x) >= 0 || x === email.toLowerCase() || x === email.toLowerCase().split('@')[0] ? 'Essa senha é fácil de descobrir. Escolha outra.' : '';
  }
  // Depois do código: a pessoa cria a senha e nas próximas vezes não precisa mais do e-mail. Se a página recarregar aqui, volta para esta tela.
  function telaSenha(sessao, esqueci) {
    moldura();
    $('#tela').innerHTML = '<h1>' + (esqueci ? 'Crie uma senha nova' : 'Crie a sua senha') + '</h1><p class="sub">Da próxima vez, você entra com o e-mail e esta senha.</p>' +
      '<form id="f-senha" class="card" novalidate><input type="email" class="so-gerenciador" autocomplete="username" value="' + esc(sessao.email) + '" tabindex="-1" aria-hidden="true" readonly>' + campoSenha('Senha', 'new-password', '8 letras ou números, no mínimo') +
      '<p class="erro" id="l_erro" role="alert" hidden></p><button class="btn-cheio btn-linha" id="l_vai" style="margin-top:14px">Salvar e entrar</button><p class="centro" id="l_pula" hidden><button type="button" class="link">Entrar e criar a senha depois</button></p></form>';
    function segue(s) { localStorage.removeItem(FALTA); abrirConta(s); }
    ligarSenha($('#f-senha')); $('#l_senha').focus();
    $('#l_pula button').onclick = function () { segue(N.sessao() || sessao); };
    $('#f-senha').onsubmit = function (e) {
      e.preventDefault();
      var v = $('#l_senha').value, ruim = senhaRuim(v, sessao.email); if (ruim) { erroLogin(ruim); $('#l_senha').focus(); return; }
      ocupado('Salvando...');
      N.criarSenha(v).then(segue).catch(function (x) { if (x && x.caiu) return; livre('Salvar e entrar'); erroLogin(fraseErro(x)); $('#l_pula').hidden = false; });
    };
  }
  // Em Ajustes: criar ou trocar a senha sem sair do app.
  document.addEventListener('click', function (e) {
    if (!conta || !e.target.closest('[data-senha]')) return;
    var tinha = conta.senha;
    var cam = camada(topoFolha(tinha ? 'Trocar a senha' : 'Criar uma senha') + '<form novalidate><input type="email" class="so-gerenciador" autocomplete="username" value="' + esc(conta.email) + '" tabindex="-1" aria-hidden="true" readonly>' + campoSenha(tinha ? 'Senha nova' : 'Senha', 'new-password', '8 letras ou números, no mínimo') +
      '<p class="sub" style="margin:8px 0 0">Se o app estiver aberto em outro aparelho, você entra de novo lá.</p><div class="folha-acoes"><button class="btn-cheio">Salvar</button></div></form>', 'senha');
    ligarSenha(cam); $('#l_senha', cam).focus();
    cam.onclick = function (ev) { if (ev.target === cam || ev.target.closest('[data-fechar]')) tirarCamada(cam); };
    $('form', cam).onsubmit = function (ev) {
      ev.preventDefault();
      var v = $('#l_senha', cam).value, b = $('.btn-cheio', cam); if (erroEm(cam, senhaRuim(v, conta.email))) return;
      b.disabled = true; b.textContent = 'Salvando...';
      N.criarSenha(v).then(function () { conta.senha = true; tirarCamada(cam); pintar(); recado('Senha salva. Da próxima vez, entre com ela.'); })
        .catch(function (x) { if (x && x.caiu) return; b.disabled = false; b.textContent = 'Salvar'; erroEm(cam, fraseErro(x)); });
    };
  });

  function telaCodigo(email) {
    moldura();
    var D = MG_CONFIG.digitos, esqueci = !!(pendente() || {}).esqueci;
    $('#tela').innerHTML = '<h1>Digite o código</h1>' +
      '<p class="sub">Mandamos um código de ' + D + ' números para <b>' + esc(email) + '</b>. Vale por 1 hora. Se não chegar em 1 minuto, olhe o spam.</p>' +
      '<form id="f-codigo" class="card" novalidate><label for="l_codigo" style="margin-top:0">Código</label>' +
      '<input type="text" id="l_codigo" class="codigo" name="codigo" autocomplete="one-time-code" inputmode="numeric" maxlength="' + (D + 6) + '">' +
      '<p class="erro" id="l_erro" role="alert" hidden></p>' +
      '<button class="btn-cheio btn-linha" id="l_vai" style="margin-top:14px">Entrar</button></form>' +
      '<div id="l_robo" class="robo"></div><button class="btn-linha" id="l_outro"></button><button class="btn-linha" id="l_troca" style="margin-top:8px">Usar outro e-mail</button>';
    var campo = $('#l_codigo'), indo = false;
    function entrar() {
      var c = campo.value.replace(/\D/g, '');
      if (indo) return;
      if (c.length !== D) { erroLogin('O código tem ' + D + ' números.'); return; }
      indo = true; ocupado('Entrando...');
      N.entrar(email, c).then(function (s) {
        localStorage.removeItem(ESPERA);
        if (s.senha && !esqueci) return abrirConta(s);
        localStorage.setItem(FALTA, '1'); telaSenha(s, esqueci);
      })
        .catch(function (x) { indo = false; livre('Entrar'); erroLogin(fraseErro(x)); campo.select(); });
    }
    $('#f-codigo').onsubmit = function (e) { e.preventDefault(); entrar(); };
    campo.oninput = function () { $('#l_erro').hidden = true; if (campo.value.replace(/\D/g, '').length === D) entrar(); };
    $('#l_troca').onclick = function () { localStorage.removeItem(ESPERA); telaEmail(email, '', esqueci ? 'volta' : 'nova'); };
    var outro = $('#l_outro');
    function contar() {
      if (!document.body.contains(outro)) return;
      var p = pendente(), falta = p ? Math.ceil(MG_CONFIG.reenviar - (Date.now() - p.quando) / 1000) : 0;
      outro.disabled = falta > 0; outro.textContent = falta > 0 ? 'Mandar outro código em ' + falta + ' s' : 'Mandar outro código';
      if (falta > 0) setTimeout(contar, 1000);
    }
    outro.onclick = function () {
      outro.disabled = true; outro.textContent = 'Mandando...';
      MGRobo.pegar().then(function (prova) { return N.pedirCodigo(email, prova, esqueci); }).then(function () {
        localStorage.setItem(ESPERA, JSON.stringify({ email: email, quando: Date.now(), esqueci: esqueci })); contar(); recado('Mandamos outro código. Vale só o último.');
      }).catch(function (x) { contar(); erroLogin(fraseErro(x)); });
    };
    MGRobo.mostrar($('#l_robo')); contar(); campo.focus();
  }
  function erroLogin(f) { var el = $('#l_erro'); if (el) { el.textContent = f; el.hidden = false; } }
  function fraseErro(x) { return x && x.frase ? x.frase : 'Sem internet. Confira a conexão e tente de novo.'; }
  function ocupado(t) { var b = $('#l_vai'); b.disabled = true; b.textContent = t; $('#l_erro').hidden = true; }
  function livre(t) { var b = $('#l_vai'); if (b) { b.disabled = false; b.textContent = t; } }

  // ---------- começo e volta ao app ----------
  function voltar() { if (conta && estado.carregado && document.visibilityState === 'visible') atualizar().catch(function () {}); }
  document.addEventListener('visibilitychange', voltar);
  window.addEventListener('online', function () { if (conta) { espera = 0; agendarEnvio(0); G.enviar(); voltar(); } });
  window.addEventListener('storage', function (e) {
    if (e.key === 'mg_sessao') { if (!e.newValue && conta) { fecharConta(); telaEmail(); } return; }
    if (conta && e.key === chave() && e.newValue && !temSujo() && !mexendo()) { estado = lerLocal() || estado; lembrar(); pintar(); }
  });

  // ---------- pedidos e clientes: guarda.js guarda, telas_pedidos.js mostra ----------
  var primeira = true;
  var G = MGGuarda({
    travado: travado, mexendo: mexendo, igual: igual, avisar: recado, sinal: function () { if (!enviando) pintarSinal(); },
    situacao: function () { return N.situacao().then(function (s) { estado.situacao = s; guardarLocal(); }); },
    mudou: function () {
      if (mexendo() || !estado.carregado) return;
      if (primeira && aba === 'precos' && seg() && (termos().pedidos || termos().agenda) && G.lista('pedidos', estado.atual).length) aba = casa();
      primeira = false; pintar(); pintarSinal();
    },
    conflito: function () { if (!temFolha()) T.conflito(); }
  });
  var pecas = {
    $: $, $$: $$, esc: esc, num: num, brl: brl, nfmt: nfmt, dfmt: dfmt, camada: camada, tirarCamada: tirarCamada, topo: topoFolha, erroEm: erroEm, recado: recado, semAcento: semAcento, maiuscula: maiuscula,
    seg: seg, segmento: function () { return estado.atual; }, canalVisto: function () { return canalVisto(seg()); }, paraMostrar: paraMostrar, novoId: novoId, gravar: gravar,
    travado: travado, pintar: pintar, temFolha: temFolha, loja: function () { return seg().loja || ''; }, noCaixa: function () { return K.noCaixa(); }, agenda: function () { return !!termos().agenda; }, abrir: function (a) { aba = a; pintar(); }
  };
  var T = MGTelasPedidos(pecas, G), AG = MGTelasAgenda(pecas, G, T);
  var K = MGTelasContas({ $: $, $$: $$, esc: esc, brl: brl, dfmt: dfmt, recado: recado, semAcento: semAcento, seg: seg, segmento: function () { return estado.atual; }, canalVisto: function () { return canalVisto(seg()); },
    termos: termos, gravar: gravar, pintar: pintar, travado: travado, fraseTrava: fraseTrava, abrir: function (a) { aba = a; pintar(); } }, G);
  // Assistente: conversa.js confere o que a IA apontou, telas_conversa.js mostra. Desligado em config.js, o botão não aparece.
  var F = MGTelasConversa({
    $: $, $$: $$, esc: esc, brl: brl, camada: camada, tirarCamada: tirarCamada, recado: recado, avisoHoje: avisoHoje, porqueMedia: porqueMedia, usaMedia: usaMedia, porqueParado: porqueParado, segmento: function () { return estado.atual; },
    dados: function () { var t = termos(); return { seg: seg(), campos: t.campos, canal: canalVisto(seg()), uso: t.rende, pedidos: !!t.pedidos, semInsumos: !!t.semInsumos, hoje: hoje(), exemplo: exemplo }; },
    trocar: function (s) { estado.dados[estado.atual] = s; gravar(); pintar(); },
    cadastrar: function (nome, volta) { camadaInsumo(-1, { nome: nome, volta: volta }); }
  }, T, G);

  var inicio = N.sessao(), aguarda = pendente();
  if (inicio && localStorage.getItem(FALTA)) telaSenha(inicio); else if (inicio) abrirConta(inicio); else if (aguarda) telaCodigo(aguarda.email); else telaEmail();
})();
