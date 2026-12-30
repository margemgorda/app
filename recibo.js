// O pedido em imagem, para mandar ao cliente. Desenha no próprio aparelho: a imagem só sai daqui quando a pessoa manda.
// Só desenha o que recebe pronto (telas_pedidos.js): nome da loja, itens, dia, total e quanto falta. Custo e sobra nunca vêm para cá.
var MGRecibo = (function () {
  'use strict';
  var LARGURA = 1080, LADO = 84, DENTRO = LARGURA - LADO * 2, FONTE = '-apple-system,"Segoe UI",Roboto,sans-serif';
  var TEXTO = '#1F2328', SUAVE = '#6B6F76', LINHA = '#E3E1DD', PAPEL = '#FFFFFF', PAGO = ['#DDF1E8', '#075E41'], FALTA = ['#F4F3F1', TEXTO];   // falta em cinza: quem recebe é o cliente, e não é bronca

  // Parte o texto nas linhas que cabem. Palavra maior que a linha é cortada, para nunca passar da borda.
  function quebrar(medir, texto, largura) {
    var linhas = [], atual = '';
    String(texto).trim().split(/\s+/).forEach(function (p) {
      if (!atual || medir(atual + ' ' + p) <= largura) atual = atual ? atual + ' ' + p : p; else { linhas.push(atual); atual = p; }
      while (medir(atual) > largura && Array.from(atual).length > 1) {
        var l = Array.from(atual), n = l.length - 1; while (n > 1 && medir(l.slice(0, n).join('')) > largura) n--;
        linhas.push(l.slice(0, n).join('')); atual = l.slice(n).join('');
      }
    });
    if (atual) linhas.push(atual);
    return linhas;
  }

  // d = { cor: [escuro, destaque], loja, selo, cliente, quando, itens: [[nome, valor]], extras: [[nome, valor]], total, conta: [[nome, valor]], fim: [frase, 'ok' ou 'falta'] }
  function desenhar(d) {
    var tela = document.createElement('canvas'), c = tela.getContext('2d'), passos = [], y = 0;
    function letra(peso, tam) { return peso + ' ' + tam + 'px ' + FONTE; }
    function medir(t) { return c.measureText(t).width; }
    function escreve(t, x, base, fonte, cor, lado) { passos.push(function () { c.font = fonte; c.fillStyle = cor; c.textAlign = lado || 'left'; c.fillText(t, x, base); }); }
    function bloco(t, peso, tam, cor, largura, meio) {
      var f = letra(peso, tam), alt = Math.round(tam * 1.24); c.font = f;
      quebrar(medir, t, largura || DENTRO).forEach(function (l) { escreve(l, meio ? LARGURA / 2 : LADO, y + tam, f, cor, meio ? 'center' : 'left'); y += alt; });
    }
    function par(nome, valor, tam, peso, cor) {
      var fv = letra(700, tam), topo = y; c.font = fv; var lv = medir(valor);
      escreve(valor, LARGURA - LADO, topo + tam, fv, cor || TEXTO, 'right'); bloco(nome, peso, tam, cor || TEXTO, DENTRO - lv - 40);
    }
    function risco() { var a = y; passos.push(function () { c.fillStyle = LINHA; c.fillRect(LADO, a, DENTRO, 3); }); y += 3; }

    if (d.loja) {
      y = 64; bloco(d.loja, 800, d.loja.length > 24 ? 64 : 80, '#FFFFFF', DENTRO, true); y += 56;
      var faixa = y; passos.unshift(function () { c.fillStyle = d.cor[0]; c.fillRect(0, 0, LARGURA, faixa); c.fillStyle = d.cor[1]; c.fillRect(0, faixa, LARGURA, 12); });
      y += 12;
    } else { passos.unshift(function () { c.fillStyle = d.cor[1]; c.fillRect(0, 0, LARGURA, 24); }); y = 24; }
    y += 60; bloco(d.selo, 700, 36, SUAVE); y += 6; bloco(d.cliente, 800, 64, TEXTO); y += 10; bloco(d.quando, 600, 42, TEXTO);
    y += 40; risco();
    d.itens.forEach(function (i) { y += 28; par(i[0], i[1], 42, 500); y += 28; risco(); });
    d.extras.forEach(function (i) { y += 22; par(i[0], i[1], 38, 500, SUAVE); });
    y += 38; par('Total', d.total, 68, 800);
    if (d.conta.length) y += 8;
    d.conta.forEach(function (i) { y += 14; par(i[0], i[1], 40, 500, SUAVE); });
    if (d.fim) {
      y += 34; var alto = 108, cima = y, cor = d.fim[1] === 'ok' ? PAGO : FALTA;
      passos.push(function () {
        var r = 22, e = LADO, f = LARGURA - LADO, b = cima + alto; c.fillStyle = cor[0]; c.beginPath(); c.moveTo(e + r, cima);
        c.arcTo(f, cima, f, b, r); c.arcTo(f, b, e, b, r); c.arcTo(e, b, e, cima, r); c.arcTo(e, cima, f, cima, r); c.fill();
      });
      escreve(d.fim[0], LARGURA / 2, cima + 69, letra(800, 46), cor[1], 'center'); y += alto;
    }
    y += 72;
    // O iPhone entrega em branco uma imagem com mais de uns 16 milhões de pontos: pedido enorme encolhe.
    var k = Math.min(1, 14000 / y); tela.width = Math.round(LARGURA * k); tela.height = Math.round(y * k); c.scale(k, k);
    c.textBaseline = 'alphabetic'; c.fillStyle = PAPEL; c.fillRect(0, 0, LARGURA + 2, y + 2);
    passos.forEach(function (f) { f(); });
    return tela;
  }

  // Arquivo na hora, sem espera: o iPhone só abre o compartilhar no próprio toque.
  function arquivo(tela, nome) {
    var b = atob(tela.toDataURL('image/png').split(',')[1]), v = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) v[i] = b.charCodeAt(i);
    return new File([v], nome, { type: 'image/png' });
  }
  function podeMandar(a) { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [a] })); } catch (e) { return false; } }

  return { quebrar: quebrar, desenhar: desenhar, arquivo: arquivo, podeMandar: podeMandar };
})();
if (typeof module !== 'undefined') module.exports = MGRecibo;
