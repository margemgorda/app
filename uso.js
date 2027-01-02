// Contagem de uso, para saber o que melhorar: quais telas abrem, quanto tempo ficam na frente, em que botão tocam e onde dá erro.
// Só saem daqui etiquetas fixas, escritas neste programa, e números. Nome, preço, texto digitado e código de pedido nunca entram.
var MGUso = (function () {
  'use strict';
  var PARADO = 60000, INTERVALO = 60000, MAX = 120;      // sem mexer por 1 minuto, o tempo para de contar; manda de minuto em minuto
  var NAVEGADOR = typeof document !== 'undefined';
  var VERSAO = NAVEGADOR && document.currentScript ? (/[?&]v=(\d+)/.exec(document.currentScript.src) || [])[1] || '0' : '0';
  var N = null, dono = null, caixa = null, indo = null, mandando = false, antes = '', mexeu = 0, visto = 0, ultima = 0, sabe = false, perguntou = 0, trocas = 0;

  // A frase que a pessoa leu vira um código daqui. O código nunca sai da frase, porque ela pode ter o nome de um produto.
  var AVISOS = [
    [/^Falta o nome/, 'falta_nome'], [/^Falta quanto você pag/, 'falta_preco_de_compra'], [/^Falta quantos você comprou/, 'falta_quantos_comprou'], [/^O dia da compra ainda/, 'dia_no_futuro'], [/^A senha |^Essa senha /, 'senha_fraca'], [/^Falta quanto vem/, 'falta_quanto_vem'],
    [/^Falta dizer o que vai nele/, 'receita_vazia'], [/^Falta quanto dá no total/, 'falta_total_da_receita'], [/^Escreva quantas unidades a receita faz/, 'falta_rendimento'],
    [/^Diga quanto vai de/, 'falta_quantidade'], [/^Você trocou a medida/, 'trocou_a_medida'], [/^Já existe/, 'nome_repetido'], [/^Chegou ao limite|^Cabem até/, 'limite'],
    [/^Falta o dia/, 'falta_dia'], [/^Falta a hora/, 'falta_hora'], [/precisa ser depois do começo/, 'fim_antes_do_comeco'], [/quantidade zero|^Diga a quantidade|^A quantidade precisa/, 'quantidade_zero'], [/^O desconto é maior/, 'desconto_maior'],
    [/^O valor recebido é maior|^É mais do que falta receber/, 'recebeu_a_mais'], [/^Digite o valor recebido/, 'falta_valor_recebido'], [/^Confira o WhatsApp/, 'whatsapp_errado'],
    [/precisa(m)? ser maior(es)? que zero/, 'zero_nao_pode'], [/não pode ser negativo/, 'valor_fora_do_limite'], [/ vai? de |vão de /, 'fora_da_faixa'], [/^A página da taxa/, 'pagina_sem_https'],
    [/^Os dados passaram do tamanho/, 'dados_grandes'], [/^O e-mail não é igual/, 'email_diferente'], [/^Sem internet/, 'sem_internet'], [/^Não deu para/, 'nao_deu'],
    [/^Este aparelho está sem espaço/, 'aparelho_cheio'], [/^Um número não foi aceito/, 'numero_recusado'], [/^O seu teste grátis terminou|^O seu acesso venceu/, 'acesso_terminou']
  ];
  function codigo(frase) { for (var i = 0; i < AVISOS.length; i++) if (AVISOS[i][0].test(frase)) return AVISOS[i][1]; return ''; }

  // O nome do botão é o nome do atributo dele no programa. O valor só entra nos que têm lista fixa (aba, filtro, situação).
  var COM_VALOR = { aba: 1, vista: 1, filtro: 1, neg: 1, situ: 1, modo: 1, sub: 1, conta: 1, agv: 1, clv: 1, resp: 1 }, FORA = { fechar: 1, segue: 1, mais: 1, menos: 1, muda: 1, c: 1, i: 1, q: 1 };
  function botao(atributos, id, zap) {
    for (var i = 0; i < atributos.length; i++) {
      var a = atributos[i]; if (a.name.indexOf('data-') !== 0) continue;
      var n = a.name.slice(5); if (FORA[n]) { if (n === 'muda' || n.length === 1) continue; return ''; }
      return n.replace(/-/g, '_') + (COM_VALOR[n] && /^[a-z_]{1,20}$/.test(a.value) ? '_' + a.value : '');
    }
    return zap ? 'whatsapp' : (/^[a-z][a-z_-]{1,20}$/.test(id || '') ? id.replace(/-/g, '_') : '');
  }

  function hoje() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function chave(oque) { return 'mg_uso_' + (oque || '') + dono; }
  function desligado() { try { return localStorage.getItem(chave('off_')) === '1'; } catch (e) { return false; } }
  function marcaDesligado(sim) { try { if (sim) localStorage.setItem(chave('off_'), '1'); else localStorage.removeItem(chave('off_')); } catch (e) {} }
  function conta() { return dono && !desligado(); }
  // Quem liga e desliga é a conta, não o aparelho: ao abrir, pergunta ao servidor como está (um lote vazio) e acerta a caixinha de Ajustes.
  function acerta(medir) {
    var cx = document.getElementById('aj_uso');
    marcaDesligado(!medir); if (!medir) caixa = null;
    if (cx && !cx.disabled) cx.checked = medir;
  }
  function pergunta() {
    if (indo) { sabe = true; return; }                       // tem lote esperando: a resposta dele já diz
    var de = dono, v = trocas; perguntou = Date.now();
    N.somarUso({ p_lote: crypto.randomUUID(), p_dia: hoje(), p_itens: [] }).then(function (medir) {
      if (dono !== de) return;
      sabe = true; if (v === trocas) acerta(medir !== false);
    }, function (e) { if (dono === de && !(e && e.rede)) sabe = true; });
  }
  function mais(oque, n, ms) {
    if (!conta()) return;
    if (caixa && caixa.dia !== hoje() && !indo) manda();   // virou o dia: o de ontem vai separado
    caixa = caixa || { dia: hoje(), c: {} };
    var x = caixa.c[oque];
    if (!x) { if (Object.keys(caixa.c).length >= MAX) return; x = caixa.c[oque] = [0, 0]; }
    x[0] += n; x[1] += ms || 0;
  }
  function guarda() {
    if (!dono) return;
    try { if (caixa || indo) localStorage.setItem(chave(), JSON.stringify({ caixa: caixa, indo: indo })); else localStorage.removeItem(chave()); } catch (e) {}
  }

  // A tela da frente: a última camada aberta, com o passo em que ela está; senão a folha; senão a aba.
  function onde() {
    var l = document.querySelectorAll('.camada'), f = document.getElementById('folha'), d = l.length ? l[l.length - 1] : (f && !f.hidden ? f : null);
    if (!d) return document.getElementById('tela').getAttribute('data-uso') || '';
    return daCamada(d);
  }
  function daCamada(d) { var p = d.querySelector('[data-passo]'); return (d.getAttribute('data-uso') || 'outra') + (p ? '.' + p.getAttribute('data-passo') : ''); }
  function bate() {
    var t = Date.now(), d = Math.min(t - visto, 2000), aqui; visto = t;
    if (dono && !sabe && t - perguntou > 15000) pergunta();
    if (!conta()) return;
    aqui = onde();
    if (aqui !== antes) { antes = aqui; if (aqui) mais('tela:' + aqui, 1); }
    if (aqui && document.visibilityState === 'visible' && t - mexeu < PARADO) mais('tela:' + aqui, 0, d);
    if (t - ultima > INTERVALO) manda();
  }

  // Cada lote tem um número: se a resposta se perder e ele for de novo, o servidor não soma duas vezes.
  function manda(saindo) {
    var s = N && N.sessao();
    if (!conta() || mandando || !s || s.id !== dono) return;
    if (!indo) {
      if (!caixa) return;
      indo = { p_lote: crypto.randomUUID(), p_dia: caixa.dia, p_itens: Object.keys(caixa.c).map(function (k) { return { c: k, n: caixa.c[k][0], s: Math.round(caixa.c[k][1] / 1000) }; }) };
      caixa = null;
    }
    mandando = true; ultima = Date.now(); guarda();
    var de = dono, este = indo;
    N.somarUso(este, saindo).then(function (medir) { if (dono === de) { if (indo === este) indo = null; if (medir === false) acerta(false); } },
      function (e) { if (!(e && e.rede) && dono === de && indo === este) indo = null; })          // sem internet, tenta de novo; recusado, joga fora
      .then(function () { mandando = false; if (dono === de) guarda(); });
  }

  function falhou(arquivo, linha) {
    var m = /\/([a-z_]+)\.js/.exec(arquivo || '');
    if (m && +linha > 0) mais('erro:v' + VERSAO + '.' + m[1] + '.' + (+linha), 1);
  }

  if (NAVEGADOR && MG_CONFIG.uso) {
    ['pointerdown', 'keydown', 'input', 'scroll'].forEach(function (n) { window.addEventListener(n, function () { mexeu = Date.now(); }, { capture: true, passive: true }); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button, a'), n = b && botao(b.attributes, b.id, b.classList.contains('zap'));
      if (n) mais('toque:' + n, 1);
      setTimeout(bate, 0);
    }, true);
    window.addEventListener('error', function (e) { falhou(e.filename, e.lineno); });
    window.addEventListener('unhandledrejection', function (e) {
      var r = e.reason, m = r && typeof r.stack === 'string' && /(\/[a-z_]+\.js)[^:\s]*:(\d+)/.exec(r.stack);
      if (m) falhou(m[1], m[2]);
    });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { bate(); guarda(); manda(true); } else visto = Date.now(); });
    window.addEventListener('pagehide', function () { bate(); guarda(); manda(true); });
    setInterval(bate, 1000);
  }

  return {
    abrir: function (id, nuvem) {
      if (!MG_CONFIG.uso) return;
      N = nuvem; dono = id; sabe = false; perguntou = 0; caixa = indo = null; antes = ''; visto = mexeu = Date.now(); ultima = visto - INTERVALO + 15000;   // o primeiro lote sai em 15 segundos
      try { var g = JSON.parse(localStorage.getItem(chave())); if (g) { caixa = g.caixa; indo = g.indo; } localStorage.removeItem(chave()); } catch (e) {}
    },
    // Saiu ou apagou a conta: manda o que falta e não deixa nada no aparelho.
    fechar: function () { if (!dono) return; bate(); manda(true); try { localStorage.removeItem(chave()); localStorage.removeItem(chave('off_')); } catch (e) {} dono = caixa = indo = null; antes = ''; mandando = false; },
    mais: function (oque) { mais(oque, 1); },
    fez: function (nome, d) { if (d) d._fez = true; mais('fez:' + nome, 1); },
    // Fechou um cadastro novo sem salvar: conta em que passo a pessoa parou.
    fechou: function (d) { if (!conta() || !/_nov[oa]$/.test(d.getAttribute('data-uso') || '') || d._fez) return; mais('saiu:' + daCamada(d), 1); },
    aviso: function (frase, soConhecido) { if (!conta()) return; var c = codigo(frase); if (c || !soConhecido) mais('aviso:' + (c || 'outro') + '.' + onde().split('.')[0], 1); },
    ligado: function () { return !!MG_CONFIG.uso && !desligado(); },
    ligar: function (sim) { trocas++; return N.medirUso(sim).then(function () { sabe = true; if (!sim) { caixa = indo = null; guarda(); } marcaDesligado(!sim); }); },
    codigo: codigo, botao: botao, agora: function () { bate(); manda(); }
  };
})();
if (typeof module !== 'undefined') module.exports = MGUso;
