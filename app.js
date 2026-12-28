// App da Margem Gorda (etapa 1): login por código no e-mail e os números guardados na nuvem.
// Veio do protótipo da etapa 0 (manual_precificacao/app/prototipo); a conta é a mesma, em motor.js.
(function () {
  'use strict';
  var M = MGMotor, V = MGValida, N = MGNuvem;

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
    rende: 'Rende (unidades)', porVenda: 'Unidades por venda', minutos: 'Tempo de trabalho (min)',
    emb: 'Embalagem (R$)', embEntrega: 'Embalagem para entrega (R$)', custoDireto: 'Custo do produto (R$)',
    outros: 'Outros custos por venda (R$)', comissaoProf: 'Comissão do profissional (%)',
    margem: 'Margem só deste item (%)', precoHoje: 'Preço que você cobra hoje (R$)', categoria: 'Categoria'
  };
  var TERMOS = {
    confeitaria: { insumos: 'Insumos', insumo: 'insumo', rende: 'porções', itens: 'Cardápio', item: 'produto', ficha: 'Receita',
      campos: ['rende', 'porVenda', 'minutos', 'precoHoje'],
      rotulos: { rende: 'A receita rende (unidades)', porVenda: 'Unidades por venda (cento = 100)', minutos: 'Tempo de trabalho na receita (min)' },
      desc: 'Bolos, doces e encomendas' },
    hamburgueria: { insumos: 'Insumos', insumo: 'insumo', rende: 'porções', itens: 'Cardápio', item: 'lanche', ficha: 'Ficha técnica',
      campos: ['emb', 'embEntrega', 'precoHoje'], rotulos: { emb: 'Embalagem no balcão (R$)' }, desc: 'Lanches, balcão e delivery' },
    barbearia: { insumos: 'Insumos', insumo: 'insumo', rende: 'usos', itens: 'Serviços', item: 'serviço', ficha: 'O que o serviço gasta',
      campos: ['minutos', 'comissaoProf', 'precoHoje'], rotulos: { minutos: 'Duração (min)', comissaoProf: 'Comissão do barbeiro (%)' },
      desc: 'Preço pela hora da cadeira' },
    beleza: { insumos: 'Materiais', insumo: 'material', rende: 'atendimentos', itens: 'Serviços', item: 'serviço', ficha: 'O que o serviço usa',
      campos: ['categoria', 'minutos', 'precoHoje'], rotulos: { minutos: 'Duração (min)' }, desc: 'Unhas, cílios, estética' },
    vendas_online: { semInsumos: true, itens: 'Produtos', item: 'produto', campos: ['custoDireto', 'emb', 'outros', 'margem', 'precoHoje'],
      rotulos: { outros: 'Frete, anúncio e outros por venda (R$)', margem: 'Margem desejada (%)' }, desc: 'Shopee, Mercado Livre e outros' },
    outro: { insumos: 'Insumos', insumo: 'insumo', rende: 'usos', itens: 'Produtos e serviços', item: 'item', ficha: 'O que entra',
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
  function modelo(id) { return clone(id === 'outro' ? OUTRO : MG_SEGMENTOS.filter(function (s) { return s.id === id; })[0]); }
  function seg() { return estado.dados[estado.atual]; }
  function termos() { return TERMOS[estado.atual] || TERMOS.outro; }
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
    $('#topo-seg').textContent = s ? s.nome : '';
    pintarFaixa();
    if (!s) { telaInicio(); $('#abas').innerHTML = ''; return; }
    var t = termos();
    var abas = [['precos', 'Preços']];
    if (!t.semInsumos) abas.push(['insumos', t.insumos]);
    abas.push(['canais', 'Canais'], ['ajustes', 'Ajustes']);
    if (t.semInsumos && aba === 'insumos') aba = 'precos';
    $('#abas').innerHTML = abas.map(function (a) {
      return '<button data-aba="' + a[0] + '" class="' + (a[0] === aba ? 'on' : '') + '">' + a[1] + '</button>';
    }).join('');
    ({ precos: telaPrecos, insumos: telaInsumos, canais: telaCanais, ajustes: telaAjustes })[aba]();
    if (travado()) $$('#tela input, #tela select').forEach(function (el) { el.disabled = true; });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-aba]');
    if (b) { aba = b.getAttribute('data-aba'); pintar(); window.scrollTo(0, 0); }
  });

  // ---------- início ----------
  function telaInicio() {
    var ids = MG_SEGMENTOS.map(function (s) { return s.id; }).concat(['outro']);
    $('#tela').innerHTML =
      '<h1>Qual é o seu negócio?</h1>' +
      '<p class="sub">O app já abre com números de exemplo do seu ramo. Troque pelos seus e o preço se refaz na hora.</p>' +
      '<div class="negocios">' + ids.map(function (id) {
        var s = id === 'outro' ? OUTRO : MG_SEGMENTOS.filter(function (x) { return x.id === id; })[0];
        var tem = estado.dados[id] ? ' (seus dados)' : '';
        return '<button class="negocio" data-neg="' + id + '" style="--cor:' + s.cor[1] + '"><b>' + esc(s.nome) + '</b><span>' +
          esc(TERMOS[id].desc + tem) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="aviso">Números de exemplo: faça a conta com os seus.</p>' +
      '<p class="sub centro">Você entrou como ' + esc(conta.email) + '. <button class="link" data-sair>Sair</button></p>';
    $$('[data-neg]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-neg');
        if (!estado.dados[id]) {
          if (travado()) { recado(fraseTrava()); return; }
          estado.dados[id] = modelo(id);
        }
        estado.atual = id; aba = 'precos'; gravar(); pintar();
      };
    });
  }

  // ---------- preços ----------
  function telaPrecos() {
    var s = seg(), t = termos();
    var html = '<h1>' + esc(t.itens) + '</h1><p class="sub">Preço sugerido em cada canal, já com taxas e a sua margem, arredondado para ,90. Toque para editar.</p>';
    if (!s.itens.length) html += '<div class="card vazio">Nenhum ' + esc(t.item) + ' ainda.</div>';
    s.itens.forEach(function (it, i) {
      var c = M.custos(s, it);
      var linhas = '', escondidos = 0, primeiro = null;
      s.canais.forEach(function (cn) {
        var r = M.preco(s, it, cn);
        if (r.viavel && r.foraDaFaixa) { escondidos++; return; }
        if (!primeiro) primeiro = r;
        linhas += '<tr><td>' + esc(cn.nome) + '</td>' + (r.viavel
          ? '<td class="p">' + brl(r.preco) + '<span class="l">sobra ' + brl(r.lucro) + '</span><span class="m">mínimo ' + brl(r.minimo) + '</span></td>'
          : '<td class="inviavel">taxas e margem passam de 100%</td>') + '</tr>';
      });
      var hoje = avisoHoje(s, it);
      var hora = '';
      if (primeiro && primeiro.precoHora != null) {
        hora = '<div class="hora">Cada hora de agenda neste ' + esc(t.item) + ': preço de ' + brl(primeiro.precoHora) + ', sobra ' + brl(primeiro.sobraHora) + '</div>';
      }
      html += '<div class="card toque" data-item="' + i + '"><div class="item-top"><b>' + esc(it.nome) + '</b><small>custo ' +
        brl(c.base) + (it.porVenda > 1 ? ' por venda' : '') + '</small></div><table class="precos">' + linhas + '</table>' +
        (escondidos ? '<div class="escondidos">' + escondidos + ' canais com faixa de preço que não serve a este ' + esc(t.item) + ' ficaram de fora.</div>' : '') +
        hora + hoje + '</div>';
    });
    html += '<button class="btn-cheio btn-linha" id="novo-item">Adicionar ' + esc(t.item) + '</button>';
    $('#tela').innerHTML = html;
    $$('[data-item]').forEach(function (el) { el.onclick = function () { folhaItem(+el.getAttribute('data-item')); }; });
    $('#novo-item').onclick = function () { folhaItem(-1); };
  }

  // "Você cobra R$ X; o certo é R$ Y", no canal em que ela cobra esse preço.
  function avisoHoje(s, it) {
    if (it.precoHoje == null || it.precoHoje === '') return '';
    var ci = Math.min(+it.canalHoje || 0, s.canais.length - 1);
    var cn = s.canais[ci], r = M.preco(s, it, cn);
    if (!r.viavel) return '';
    var cls = r.alertaHoje === 'abaixo do custo' ? 'mal' : (r.alertaHoje === 'ok' ? '' : 'meio');
    var txt = r.alertaHoje === 'ok' ? 'está no preço certo ou acima' : (r.alertaHoje === 'abaixo do custo' ? 'abaixo do custo: cada venda dá prejuízo' : 'abaixo do sugerido');
    return '<div class="hoje ' + cls + '">Você cobra ' + brl(it.precoHoje) + (s.canais.length > 1 ? ' (' + esc(cn.nome) + ')' : '') +
      '; o certo é ' + brl(r.preco) + '. ' + txt.charAt(0).toUpperCase() + txt.slice(1) + '. Sobra hoje: ' + brl(r.sobraHoje) + ' por venda.</div>';
  }

  function campoTexto(id, rot, val, dica) {
    return '<label for="' + id + '">' + esc(rot) + (dica ? ' <small>' + esc(dica) + '</small>' : '') + '</label>' +
      '<input type="text" id="' + id + '" value="' + esc(val) + '" inputmode="' + (/^(f_nome|f_cat|f_compra|f_obs)/.test(id) ? 'text' : 'decimal') + '">';
  }

  function folhaItem(idx) {
    var s = seg(), t = termos();
    var it = idx >= 0 ? clone(s.itens[idx]) : { nome: '', rende: 1, porVenda: 1, minutos: 0, emb: 0, embEntrega: 0, custoDireto: 0, outros: 0, comissaoProf: 0, margem: null, precoHoje: null, ficha: [] };
    var html = '<div class="folha-topo"><h2>' + (idx >= 0 ? 'Editar ' : 'Novo ') + esc(t.item) + '</h2><button class="btn-mini" data-fechar>Fechar</button></div>' +
      campoTexto('f_nome', 'Nome', it.nome);
    t.campos.forEach(function (c) {
      if (c === 'categoria') { html += campoTexto('f_cat', rotulo(c), it.categoria || ''); return; }
      var v = PCT[c] ? (it[c] == null ? '' : pfmt(it[c])) : (c === 'precoHoje' && it[c] == null ? '' : nfmt(it[c]));
      var dica = c === 'margem' ? 'vazio = a margem do canal' : (c === 'precoHoje' ? 'opcional' : '');
      html += campoTexto('f_' + c, rotulo(c), v, dica);
      if (c === 'precoHoje' && s.canais.length > 1) {
        html += '<label for="f_canalHoje">Esse preço é cobrado em</label><select id="f_canalHoje">' + s.canais.map(function (cn, ci) {
          return '<option value="' + ci + '"' + ((+it.canalHoje || 0) === ci ? ' selected' : '') + '>' + esc(cn.nome) + '</option>';
        }).join('') + '</select>';
      }
    });
    if (!t.semInsumos) {
      html += '<div class="ficha-topo"><h2>' + esc(t.ficha) + '</h2><span><button class="btn-mini" data-escala="2">Receita x2</button> ' +
        '<button class="btn-mini" data-escala="0.5">Pela metade</button></span></div><p class="sub" id="nota-escala" hidden></p>' +
        '<div id="ficha"></div><button class="btn-mini" id="add-linha" style="margin-top:8px">Adicionar ' + esc(t.insumo) + '</button>';
    }
    html += '<h2>A conta</h2><div class="resumo" id="prev"></div><div class="folha-acoes">' +
      (idx >= 0 ? '<button class="btn-perigo" id="excluir">Excluir</button><button id="duplicar">Duplicar</button>' : '') +
      '<button class="btn-cheio" id="salvar">Salvar</button></div>';
    abrirFolha(html);

    function lerForm() {
      it.nome = $('#f_nome').value.trim();
      t.campos.forEach(function (c) {
        if (c === 'categoria') { it.categoria = $('#f_cat').value.trim(); return; }
        var raw = $('#f_' + c).value.trim();
        if ((c === 'margem' || c === 'precoHoje') && raw === '') { it[c] = null; return; }
        it[c] = PCT[c] ? num(raw) / 100 : num(raw);
      });
      if ($('#f_canalHoje')) it.canalHoje = +$('#f_canalHoje').value;
      $$('.ficha-linha').forEach(function (l, i) {
        it.ficha[i].insumo = $('select', l).value;
        it.ficha[i].qtd = num($('input', l).value);
      });
    }
    function pintarFicha() {
      if (t.semInsumos) return;
      var porId = {}; s.insumos.forEach(function (x) { porId[x.id] = x; });
      $('#ficha').innerHTML = it.ficha.length ? it.ficha.map(function (l, i) {
        var opts = s.insumos.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === l.insumo ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('');
        var cu = porId[l.insumo] ? M.custoUso(porId[l.insumo]) * l.qtd : 0;
        return '<div class="ficha-linha" data-l="' + i + '"><select>' + opts + '</select><input type="text" inputmode="decimal" value="' + nfmt(l.qtd) +
          '" aria-label="Quantidade"><button class="x" data-tira="' + i + '" aria-label="Tirar">x</button><div class="ficha-custo">' +
          nfmt(l.qtd) + ' x ' + brl(porId[l.insumo] ? M.custoUso(porId[l.insumo]) : 0) + ' = ' + brl(cu) + '</div></div>';
      }).join('') : '<p class="sub">Nenhum ' + esc(t.insumo) + ' ainda. Cadastre na aba ' + esc(t.insumos) + ' e adicione aqui.</p>';
    }
    function previa() {
      lerForm();
      var porId = {}; s.insumos.forEach(function (x) { porId[x.id] = x; });
      $$('.ficha-linha').forEach(function (l, i) {
        var x = porId[it.ficha[i].insumo], cu = x ? M.custoUso(x) : 0;
        $('.ficha-custo', l).textContent = nfmt(it.ficha[i].qtd) + ' x ' + brl(cu) + ' = ' + brl(cu * it.ficha[i].qtd);
      });
      var c = M.custos(s, it), vh = M.valorHora(s);
      var conta = (t.semInsumos ? '' : esc(t.ficha) + ': <b>' + brl(c.ficha) + '</b><br>') +
        (+it.custoDireto ? 'Custo do produto: <b>' + brl(it.custoDireto) + '</b><br>' : '') +
        (c.maoDeObra ? 'Tempo de trabalho: <b>' + brl(c.maoDeObra) + '</b> (' + nfmt(it.minutos) + ' min a ' + brl(vh) + ' a hora)<br>' : '') +
        (+it.rende > 1 ? 'Dividido pelo rendimento (' + nfmt(it.rende) + '): <b>' + brl(c.unidade) + '</b> a unidade<br>' : '') +
        (+it.porVenda > 1 ? 'Vezes ' + nfmt(it.porVenda) + ' unidades por venda<br>' : '') +
        'Custo ' + (+it.porVenda > 1 ? 'por venda' : 'do ' + esc(t.item)) + ': <b>' + brl(c.base) + '</b>';
      var canais = s.canais.map(function (cn) {
        var r = M.preco(s, it, cn);
        if (r.viavel && r.foraDaFaixa) return null;
        if (!r.viavel) return '<div class="conta-canal"><b>' + esc(cn.nome) + '</b><br>taxas e margem passam de 100%</div>';
        var extra = r.partes.emb + r.partes.outros + r.partes.taxaFixa;
        return '<div class="conta-canal"><b>' + esc(cn.nome) + '</b><br>' +
          (extra ? 'Com embalagem, outros e taxa fixa: ' + brl(r.custoVenda) + '<br>' : '') +
          'Taxas ' + pfmt(r.taxas) + '% e margem ' + pfmt(r.margem) + '%<br>' +
          'Mínimo sem prejuízo: <b>' + brl(r.minimo) + '</b>. Sugerido: <b>' + brl(r.preco) + '</b>. Sobra: <b>' + brl(r.lucro) + '</b>' +
          (r.precoHora != null ? '<br>Por hora de agenda: preço ' + brl(r.precoHora) + ', sobra ' + brl(r.sobraHora) : '') + '</div>';
      }).filter(Boolean).slice(0, 8).join('');
      $('#prev').innerHTML = conta + (canais || '<div class="conta-canal">Sem canal viável.</div>') + avisoHoje(s, it);
    }
    pintarFicha(); previa();
    var folha = $('#folha');
    folha.oninput = function () { previa(); };
    folha.onchange = function (e) { previa(); if (e.target.tagName === 'SELECT') { pintarFicha(); previa(); } };
    folha.onclick = function (e) {
      if (e.target.closest('[data-fechar]') || e.target === folha) return fecharFolha();
      var tira = e.target.closest('[data-tira]');
      if (tira) { lerForm(); it.ficha.splice(+tira.getAttribute('data-tira'), 1); pintarFicha(); previa(); return; }
      if (e.target.id === 'add-linha') {
        if (!s.insumos.length) return;
        lerForm(); it.ficha.push({ insumo: s.insumos[0].id, qtd: 1 }); pintarFicha(); previa(); return;
      }
      var esc_ = e.target.closest('[data-escala]');
      if (esc_) {
        lerForm();
        var f = +esc_.getAttribute('data-escala');
        it.ficha.forEach(function (l) { l.qtd = Math.round(l.qtd * f * 10000) / 10000; });
        if (+it.rende > 1) { it.rende = Math.round(it.rende * f * 100) / 100; if ($('#f_rende')) $('#f_rende').value = nfmt(it.rende); }
        var nota = $('#nota-escala'); nota.hidden = false;
        nota.textContent = (f > 1 ? 'Receita dobrada' : 'Receita pela metade') + '. Confira o tempo de trabalho' + (+it.rende > 1 ? ' e o rendimento.' : '.');
        pintarFicha(); previa(); return;
      }
      if (e.target.id === 'duplicar') {
        lerForm();
        if (erroFolha(V.item(it) || cabe(-1, s.itens, 500))) return;
        var copia = clone(it); copia.nome = it.nome + ' (cópia)';
        s.itens.splice(idx + 1, 0, copia); gravar(); fecharFolha(); pintar(); folhaItem(idx + 1); return;
      }
      if (e.target.id === 'excluir') {
        if (!e.target.classList.contains('armado')) { e.target.classList.add('armado'); e.target.textContent = 'Toque de novo para excluir'; return; }
        s.itens.splice(idx, 1); gravar(); fecharFolha(); pintar(); return;
      }
      if (e.target.id === 'salvar') {
        lerForm();
        if (!it.nome) { $('#f_nome').focus(); return erroFolha('Falta o nome.'); }
        if (erroFolha(V.item(it) || cabe(idx, s.itens, 500))) return;
        if (idx >= 0) s.itens[idx] = it; else s.itens.push(it);
        gravar(); fecharFolha(); pintar();
      }
    };
  }

  // ---------- insumos ----------
  function telaInsumos() {
    var s = seg(), t = termos();
    var html = '<h1>' + esc(t.insumos) + '</h1><p class="sub">Como você compra, quanto paga e quantos ' + esc(t.rende) +
      ' rende. Mudou o preço aqui, todos os preços se refazem.</p>';
    if (!s.insumos.length) html += '<div class="card vazio">Nenhum ' + esc(t.insumo) + ' ainda.</div>';
    s.insumos.forEach(function (x, i) {
      html += '<div class="card toque linha-lista" data-ins="' + i + '"><div class="d"><b>' + esc(x.nome) + '</b><span>' + esc(x.compra) + ' por ' +
        brl(x.preco) + ', rende ' + nfmt(x.rende) + '</span></div><div class="v">' + brl(M.custoUso(x)) + '</div></div>';
    });
    html += '<button class="btn-cheio btn-linha" id="novo-ins">Adicionar ' + esc(t.insumo) + '</button>';
    $('#tela').innerHTML = html;
    $$('[data-ins]').forEach(function (el) { el.onclick = function () { folhaInsumo(+el.getAttribute('data-ins')); }; });
    $('#novo-ins').onclick = function () { folhaInsumo(-1); };
  }

  function folhaInsumo(idx) {
    var s = seg(), t = termos();
    var x = idx >= 0 ? clone(s.insumos[idx]) : { id: 'i' + Date.now(), nome: '', compra: '', preco: 0, rende: 1 };
    var usos = s.itens.filter(function (it) { return (it.ficha || []).some(function (l) { return l.insumo === x.id; }); }).length;
    abrirFolha('<div class="folha-topo"><h2>' + (idx >= 0 ? 'Editar ' : 'Novo ') + esc(t.insumo) + '</h2><button class="btn-mini" data-fechar>Fechar</button></div>' +
      campoTexto('f_nome', 'Nome', x.nome) + campoTexto('f_compra', 'Como você compra', x.compra, 'ex.: pacote 1 kg') +
      '<div class="grid2">' + campoTexto('f_preco', 'Preço pago (R$)', nfmt(x.preco)) + campoTexto('f_rende', 'Rende (' + t.rende + ')', nfmt(x.rende)) + '</div>' +
      '<div class="resumo" id="prev"></div>' +
      (usos ? '<p class="sub" style="margin-top:10px">Entra em ' + usos + ' ' + esc(usos > 1 ? plural(t.item) : t.item) + '.</p>' : '') +
      '<div class="folha-acoes">' + (idx >= 0 ? '<button class="btn-perigo" id="excluir">Excluir</button>' : '') + '<button class="btn-cheio" id="salvar">Salvar</button></div>');
    function lerForm() { x.nome = $('#f_nome').value.trim(); x.compra = $('#f_compra').value.trim(); x.preco = num($('#f_preco').value); x.rende = num($('#f_rende').value); }
    function previa() { lerForm(); $('#prev').innerHTML = 'Custo por ' + esc(t.rende.replace(/s$/, '').replace(/õe$/, 'ão')) + ': <b>' + brl(M.custoUso(x)) + '</b>'; }
    previa();
    var folha = $('#folha');
    folha.oninput = previa; folha.onchange = null;
    folha.onclick = function (e) {
      if (e.target.closest('[data-fechar]') || e.target === folha) return fecharFolha();
      if (e.target.id === 'excluir') {
        if (!e.target.classList.contains('armado')) {
          e.target.classList.add('armado');
          e.target.textContent = usos ? 'Sai de ' + usos + ' fichas. Toque de novo' : 'Toque de novo para excluir'; return;
        }
        s.insumos.splice(idx, 1);
        s.itens.forEach(function (it) { it.ficha = (it.ficha || []).filter(function (l) { return l.insumo !== x.id; }); });
        gravar(); fecharFolha(); pintar(); return;
      }
      if (e.target.id === 'salvar') {
        lerForm(); if (!x.nome) { $('#f_nome').focus(); return erroFolha('Falta o nome.'); }
        if (erroFolha(V.insumo(x) || cabe(idx, s.insumos, 500))) return;
        var afetados = s.itens.filter(function (it) { return (it.ficha || []).some(function (l) { return l.insumo === x.id; }); });
        var antes = afetados.map(function (it) { return s.canais.map(function (cn) { return M.preco(s, it, cn); }); });
        if (idx >= 0) s.insumos[idx] = x; else s.insumos.push(x);
        gravar(); fecharFolha(); pintar();
        if (afetados.length) folhaMudou(s, afetados, antes, x);
      }
    };
  }

  // Depois de salvar um insumo: o que mudou, com o preço velho riscado e o novo.
  function folhaMudou(s, afetados, antes, x) {
    var t = termos(), mudou = false;
    var html = '<div class="folha-topo"><h2>O que mudou</h2><button class="btn-mini" data-fechar>Fechar</button></div>' +
      '<p class="sub">' + esc(x.nome) + ' entra em ' + afetados.length + ' ' + esc(afetados.length > 1 ? plural(t.item) : t.item) + '.</p>';
    afetados.forEach(function (it, i) {
      var linhas = '';
      s.canais.forEach(function (cn, ci) {
        var a = antes[i][ci], d = M.preco(s, it, cn);
        if (!a.viavel || !d.viavel || (d.foraDaFaixa && a.foraDaFaixa)) return;
        var igual = Math.abs(a.preco - d.preco) < 0.005;
        if (!igual) mudou = true;
        linhas += '<tr><td>' + esc(cn.nome) + '</td><td class="p">' + (igual ? brl(d.preco) + '<span class="l">não mudou</span>'
          : '<span class="riscado">' + brl(a.preco) + '</span> ' + brl(d.preco)) + '</td></tr>';
      });
      html += '<div class="card"><b>' + esc(it.nome) + '</b><table class="precos">' + linhas + '</table>' + avisoHoje(s, it) + '</div>';
    });
    if (!mudou) html += '<p class="sub">Com o arredondamento para ,90, nenhum preço mudou.</p>';
    html += '<div class="folha-acoes"><button class="btn-cheio" data-fechar>Entendi</button></div>';
    abrirFolha(html);
    var folha = $('#folha');
    folha.oninput = null; folha.onchange = null;
    folha.onclick = function (e) { if (e.target.closest('[data-fechar]') || e.target === folha) fecharFolha(); };
  }

  // ---------- canais ----------
  function telaCanais() {
    var s = seg();
    var html = '<h1>Canais</h1><p class="sub">Onde você vende: comissão, taxa de pagamento e a margem que quer sobrar depois de tudo.</p>';
    s.canais.forEach(function (c, i) {
      html += '<div class="card toque linha-lista" data-can="' + i + '"><div class="d"><b>' + esc(c.nome) + '</b><span>comissão ' + pfmt(c.comissao) +
        '%, pagamento ' + pfmt(c.pagamento) + '%' + (c.taxaFixa ? ', ' + brl(c.taxaFixa) + ' por venda' : '') + '</span>' +
        (c.conferido ? '<span class="conf">Taxa: ' + (/^\d/.test(c.conferido) ? 'conferida em ' : '') + esc(c.conferido) + '</span>' : '') +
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
      '<div class="grid2">' + campoTexto('f_fixa', 'Taxa fixa por venda (R$)', nfmt(c.taxaFixa)) + campoTexto('f_marg', 'Margem-alvo (%)', pfmt(c.margem)) + '</div>' +
      (temFaixa ? '<div class="grid2">' + campoTexto('f_min', 'Faixa: preço mínimo', nfmt(c.faixaMin)) + campoTexto('f_max', 'Faixa: preço máximo', nfmt(c.faixaMax)) + '</div>' : '') +
      (temEntrega ? '<label class="check"><input type="checkbox" id="f_ent"' + (c.entrega ? ' checked' : '') + '> Usa a embalagem de entrega</label>' : '') +
      campoTexto('f_obs', 'Observação', c.obs) +
      '<label for="f_conf">Taxa conferida em</label><input type="text" id="f_conf" value="' + esc(c.conferido || '') + '">' +
      '<label for="f_fonte">Página oficial da taxa</label><input type="text" id="f_fonte" value="' + esc(c.fonte || '') + '" placeholder="https://...">' +
      (c.fonte ? '<p class="sub" style="margin-top:6px"><a href="' + esc(c.fonte) + '" target="_blank" rel="noopener">Abrir a página oficial</a></p>' : '') +
      '<p class="sub" style="margin-top:6px">Mudou a comissão, o pagamento ou a taxa fixa? A data passa a ser a de hoje.</p>' +
      '<div class="folha-acoes">' + (idx >= 0 ? '<button class="btn-perigo" id="excluir">Excluir</button>' : '') + '<button class="btn-cheio" id="salvar">Salvar</button></div>');
    var folha = $('#folha');
    folha.oninput = null; folha.onchange = null;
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
        gravar(); fecharFolha(); pintar();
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
    if (cfg.horaModo === 'manual') html += campoAj('config.valorHora', 'Valor da sua hora (R$)', nfmt(cfg.valorHora), 'num');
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
    html += '</div><div class="card"><h2 style="margin-top:0">Negócio</h2><p class="sub">Você está em ' + esc(s.nome) + '. Os dados de cada negócio ficam guardados.</p>' +
      '<button class="btn-linha" id="trocar">Trocar de negócio</button>' +
      '<button class="btn-linha btn-perigo" id="recomecar" style="margin-top:8px">Voltar aos números de exemplo</button></div>' +
      '<div class="card"><h2 style="margin-top:0">Sua conta</h2><p class="sub">' + esc(conta.email) + '<br>' + esc(fraseConta()) + '</p>' +
      '<button class="btn-linha" data-sair>Sair deste aparelho</button></div>';
    $('#tela').innerHTML = html;
  }
  function campoAj(path, rot, val, tipo, dica) {
    return '<label>' + esc(rot) + (dica ? ' <small>' + esc(dica) + '</small>' : '') + '</label><input type="text" inputmode="decimal" data-aj="' + path + '" data-tipo="' + tipo + '" value="' + esc(val) + '">';
  }
  function poe(obj, path, v) { var p = path.split('.'); for (var i = 0; i < p.length - 1; i++) obj = obj[p[i]]; obj[p[p.length - 1]] = v; }
  document.addEventListener('change', function (e) {
    if (!seg() || aba !== 'ajustes') return;
    var el = e.target, s = seg();
    if (el.id === 'aj_modo') { s.config.horaModo = el.value; gravar(); pintar(); return; }
    var path = el.getAttribute('data-aj'); if (!path) return;
    var tipo = el.getAttribute('data-tipo');
    var teste = clone(s), v = tipo === 'txt' ? el.value : (tipo === 'pct' ? num(el.value) / 100 : num(el.value));
    poe(teste, path, v);
    var erro = V.ajustes(teste);
    if (erro) { recado(erro); pintar(); return; }
    poe(s, path, v);
    gravar(); pintar();
  });
  document.addEventListener('click', function (e) {
    if (!seg() || aba !== 'ajustes' || e.target.closest('#folha')) return;
    var s = seg(), el = e.target;
    if ((el.id === 'add-fixo' && s.custosFixos.length >= 100) || (el.id === 'add-eq' && s.equipamentos.length >= 100)) { recado('Chegou ao limite de 100 nesta lista.'); return; }
    if (el.id === 'add-fixo') { s.custosFixos.push({ nome: 'Novo custo', valor: 0 }); gravar(); pintar(); }
    else if (el.id === 'add-eq') { s.equipamentos.push({ nome: 'Equipamento', valor: 0, meses: 36 }); gravar(); pintar(); }
    else if (el.hasAttribute('data-tirafixo')) { s.custosFixos.splice(+el.getAttribute('data-tirafixo'), 1); gravar(); pintar(); }
    else if (el.hasAttribute('data-tiraeq')) { s.equipamentos.splice(+el.getAttribute('data-tiraeq'), 1); gravar(); pintar(); }
    else if (el.id === 'trocar') { estado.atual = null; gravar(); pintar(); }
    else if (el.id === 'recomecar') {
      if (!el.classList.contains('armado')) { el.classList.add('armado'); el.textContent = 'Apaga o que você digitou. Toque de novo'; return; }
      estado.dados[estado.atual] = modelo(estado.atual); gravar(); aba = 'precos'; pintar();
    }
  });

  // ---------- folha ----------
  function abrirFolha(html) { var f = $('#folha'); f.innerHTML = '<div class="folha-in">' + html + '</div>'; f.hidden = false; document.body.style.overflow = 'hidden'; }
  function fecharFolha() { var f = $('#folha'); f.hidden = true; f.innerHTML = ''; f.onclick = f.oninput = f.onchange = null; document.body.style.overflow = ''; setTimeout(depoisDaFolha, 0); }
  function erroFolha(frase) {
    if (!frase) return false;
    var el = $('#erro-folha'), acoes = $('#folha .folha-acoes');
    if (!el) { el = document.createElement('p'); el.id = 'erro-folha'; el.className = 'erro'; el.setAttribute('role', 'alert'); acoes.parentNode.insertBefore(el, acoes); }
    el.textContent = frase; el.scrollIntoView({ block: 'center' });
    return true;
  }
  function cabe(idx, lista, max) { return idx < 0 && lista.length >= max ? 'Chegou ao limite de ' + max + ' nesta lista.' : ''; }
  var relogioRecado;
  function recado(frase) {
    var el = $('#recado'); el.textContent = frase; el.hidden = false;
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
  function dia(d) { return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); }
  function hora(d) { return new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function fraseTeste(fim) {
    fim = new Date(fim);
    var dias = Math.ceil((fim - new Date()) / 86400000);
    if (dias > 1) return 'Teste grátis: faltam ' + dias + ' dias.';
    return 'Teste grátis: termina ' + (fim.toDateString() === new Date().toDateString() ? 'hoje' : 'amanhã') + ' às ' + hora(fim) + '.';
  }
  function fraseTrava() {
    var a = estado.situacao || {};
    return (a.pago_ate ? 'O seu acesso venceu em ' + dia(a.pago_ate + 'T12:00:00') + '.' : 'Os seus 7 dias grátis terminaram.') +
      ' Os seus números continuam guardados e você pode ver tudo, mas não dá para mudar.';
  }
  function fraseConta() {
    var a = estado.situacao;
    if (!a) return '';
    if (travado()) return fraseTrava();
    if (a.pago_ate && new Date(a.pago_ate + 'T23:59:59') >= new Date()) return 'Acesso pago até ' + dia(a.pago_ate + 'T12:00:00') + '.';
    return a.teste_fim ? fraseTeste(a.teste_fim) : '';
  }
  function pintarFaixa() {
    var f = $('#faixa'), a = estado.situacao;
    var pago = a && a.pago_ate && !travado() && new Date(a.pago_ate + 'T23:59:59') >= new Date();
    if (!conta || !a || pago) { f.hidden = true; return; }
    f.className = 'faixa' + (travado() ? ' presa' : ''); f.textContent = fraseConta(); f.hidden = false;
  }
  // Travado: dá para abrir e ver tudo. O que muda alguma coisa para aqui, antes de chegar aos botões.
  var MUDA = '#salvar,#excluir,#duplicar,#novo-item,#novo-ins,#novo-can,#add-linha,#add-fixo,#add-eq,[data-tira],[data-escala],[data-tirafixo],[data-tiraeq],#recomecar';
  document.addEventListener('click', function (e) {
    if (travado() && e.target.closest(MUDA)) { e.stopImmediatePropagation(); e.preventDefault(); recado(fraseTrava()); }
  }, true);

  // ---------- nuvem ----------
  var relogioEnvio = null, enviando = false, deNovo = false, conflito = null, espera = 0;
  function sinal(txt) { $('#topo-sinc').textContent = txt; }
  function temSujo() { return Object.keys(estado.sujo).length > 0; }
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
    return !$('#folha').hidden || (el && /^(INPUT|SELECT)$/.test(el.tagName) && $('#tela').contains(el));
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
  function pintarSinal() { sinal(!conta || !estado.carregado ? '' : (temSujo() ? (travado() ? '' : 'Salvando...') : 'Salvo')); }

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
    if (!conflito || !$('#folha').hidden) return;
    var k = conflito.segmento, nome = (estado.dados[k] || conflito.dados).nome;
    abrirFolha('<h2>Qual versão fica?</h2><p class="sub">Os seus números de ' + esc(nome) + ' foram mudados em outro aparelho em ' + dia(conflito.atualizado_em) +
      ' às ' + hora(conflito.atualizado_em) + ', e este aparelho tem mudanças que ainda não tinham subido. A que não ficar será apagada.</p>' +
      '<button class="btn-cheio btn-linha" data-fica="nuvem">Ficar com a do outro aparelho</button>' +
      '<button class="btn-linha" data-fica="aqui" style="margin-top:8px">Ficar com a deste aparelho</button>');
    $('#folha').onclick = function (e) {
      var b = e.target.closest('[data-fica]'); if (!b) return;
      if (b.getAttribute('data-fica') === 'nuvem') aceitar(conflito);
      else { estado.base[k] = conflito.atualizado_em; delete estado.enviando[k]; }
      conflito = null; guardarLocal(); fecharFolha(); pintar(); agendarEnvio(100);
    };
  }
  function depoisDaFolha() { if (conflito) perguntarConflito(); }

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
      estado.carregado = true; guardarLocal(); pintar(); pintarSinal();
      if (conflito) perguntarConflito();
      if (temSujo()) agendarEnvio(100);
    });
  }

  // ---------- entrar e sair ----------
  function abrirConta(sessao) {
    conta = { id: sessao.id, email: sessao.email };
    estado = lerLocal() || novoEstado(); lembrar();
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
    $('#topo-seg').textContent = ''; $('#abas').innerHTML = ''; $('#faixa').hidden = true; sinal('');
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sair]'); if (!b || !conta) return;
    if (temSujo() && !travado() && !b.classList.contains('armado')) {
      b.classList.add('armado'); agendarEnvio(0);
      b.textContent = 'Há mudanças que ainda não subiram. Toque de novo para sair e perder'; return;
    }
    localStorage.removeItem(chave()); fecharConta(); N.sair(); telaEmail();
  });
  function fecharConta() {
    clearTimeout(relogioEnvio); conta = null; conflito = null; deNovo = false; estado = novoEstado(); memo = {}; aba = 'precos';
    if (!$('#folha').hidden) fecharFolha();
  }
  N.quandoCair(function () {
    var email = conta ? conta.email : '';
    fecharConta(); telaEmail(email, 'Por segurança, entre de novo. Os seus números continuam guardados.');
  });

  // O e-mail que está esperando o código fica anotado: no celular, ir ao aplicativo de e-mail pode recarregar esta página.
  var ESPERA = 'mg_login_espera';
  function pendente() {
    try { var p = JSON.parse(localStorage.getItem(ESPERA)); return p && Date.now() - p.quando < 3600000 ? p : null; } catch (e) { return null; }
  }

  function telaEmail(email, frase) {
    moldura();
    $('#tela').innerHTML = '<h1>Entre com o seu e-mail</h1>' +
      '<p class="sub">A gente manda um código para ele. Não precisa criar senha.</p>' +
      '<form id="f-email" class="card" novalidate><label for="l_email" style="margin-top:0">Seu e-mail</label>' +
      '<input type="email" id="l_email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="254" value="' + esc(email || '') + '">' +
      '<p class="erro" id="l_erro" role="alert"' + (frase ? '' : ' hidden') + '>' + esc(frase || '') + '</p>' +
      '<button class="btn-cheio btn-linha" id="l_vai" style="margin-top:14px">Receber o código</button></form>' +
      '<p class="sub centro">No primeiro acesso você ganha 7 dias grátis, sem cartão. O e-mail serve para você entrar e achar os seus números em qualquer aparelho.</p>';
    $('#f-email').onsubmit = function (e) {
      e.preventDefault();
      var v = $('#l_email').value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { erroLogin('Confira o e-mail: parece que falta alguma coisa nele.'); $('#l_email').focus(); return; }
      ocupado('Mandando...');
      N.pedirCodigo(v).then(function () {
        localStorage.setItem(ESPERA, JSON.stringify({ email: v, quando: Date.now() })); telaCodigo(v);
      }).catch(function (x) { livre('Receber o código'); erroLogin(fraseErro(x)); });
    };
  }

  function telaCodigo(email) {
    moldura();
    var D = MG_CONFIG.digitos;
    $('#tela').innerHTML = '<h1>Digite o código</h1>' +
      '<p class="sub">Mandamos um código de ' + D + ' números para <b>' + esc(email) + '</b>. Vale por 1 hora. Se não chegar em 1 minuto, olhe o spam.</p>' +
      '<form id="f-codigo" class="card" novalidate><label for="l_codigo" style="margin-top:0">Código</label>' +
      '<input type="text" id="l_codigo" class="codigo" name="codigo" autocomplete="one-time-code" inputmode="numeric" maxlength="' + (D + 6) + '">' +
      '<p class="erro" id="l_erro" role="alert" hidden></p>' +
      '<button class="btn-cheio btn-linha" id="l_vai" style="margin-top:14px">Entrar</button></form>' +
      '<button class="btn-linha" id="l_outro"></button><button class="btn-linha" id="l_troca" style="margin-top:8px">Usar outro e-mail</button>';
    var campo = $('#l_codigo'), indo = false;
    function entrar() {
      var c = campo.value.replace(/\D/g, '');
      if (indo) return;
      if (c.length !== D) { erroLogin('O código tem ' + D + ' números.'); return; }
      indo = true; ocupado('Entrando...');
      N.entrar(email, c).then(function (s) { localStorage.removeItem(ESPERA); abrirConta(s); })
        .catch(function (x) { indo = false; livre('Entrar'); erroLogin(fraseErro(x)); campo.select(); });
    }
    $('#f-codigo').onsubmit = function (e) { e.preventDefault(); entrar(); };
    campo.oninput = function () { $('#l_erro').hidden = true; if (campo.value.replace(/\D/g, '').length === D) entrar(); };
    $('#l_troca').onclick = function () { localStorage.removeItem(ESPERA); telaEmail(email); };
    var outro = $('#l_outro');
    function contar() {
      if (!document.body.contains(outro)) return;
      var p = pendente(), falta = p ? Math.ceil(MG_CONFIG.reenviar - (Date.now() - p.quando) / 1000) : 0;
      outro.disabled = falta > 0; outro.textContent = falta > 0 ? 'Mandar outro código em ' + falta + ' s' : 'Mandar outro código';
      if (falta > 0) setTimeout(contar, 1000);
    }
    outro.onclick = function () {
      outro.disabled = true; outro.textContent = 'Mandando...';
      N.pedirCodigo(email).then(function () {
        localStorage.setItem(ESPERA, JSON.stringify({ email: email, quando: Date.now() })); contar(); recado('Mandamos outro código. Vale só o último.');
      }).catch(function (x) { contar(); erroLogin(fraseErro(x)); });
    };
    contar(); campo.focus();
  }
  function erroLogin(f) { var el = $('#l_erro'); if (el) { el.textContent = f; el.hidden = false; } }
  function fraseErro(x) { return x && x.frase ? x.frase : 'Sem internet. Confira a conexão e tente de novo.'; }
  function ocupado(t) { var b = $('#l_vai'); b.disabled = true; b.textContent = t; $('#l_erro').hidden = true; }
  function livre(t) { var b = $('#l_vai'); if (b) { b.disabled = false; b.textContent = t; } }

  // ---------- começo e volta ao app ----------
  function voltar() { if (conta && estado.carregado && document.visibilityState === 'visible') atualizar().catch(function () {}); }
  document.addEventListener('visibilitychange', voltar);
  window.addEventListener('online', function () { if (conta) { espera = 0; agendarEnvio(0); voltar(); } });
  window.addEventListener('storage', function (e) {
    if (e.key === 'mg_sessao') { if (!e.newValue && conta) { fecharConta(); telaEmail(); } return; }
    if (conta && e.key === chave() && e.newValue && !temSujo() && !mexendo()) { estado = lerLocal() || estado; lembrar(); pintar(); }
  });

  var inicio = N.sessao(), aguarda = pendente();
  if (inicio) abrirConta(inicio); else if (aguarda) telaCodigo(aguarda.email); else telaEmail();
})();
