// Proteção contra robô no pedido de código (Cloudflare Turnstile). Sem a chave em config.js, nada carrega e o login segue igual.
var MGRobo = (function () {
  'use strict';
  var pronto = null, prova = '', caixa = null, pede = false, esperando = [];   // pede: a caixinha apareceu e espera o toque da pessoa
  var MARQUE = { frase: 'Marque a caixinha "Confirme que é humano" e toque de novo.' };
  function carregar() {
    if (pronto) return pronto;
    pronto = new Promise(function (vai, falha) {
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true;
      s.onload = function () { window.turnstile ? vai(window.turnstile) : falha(); };
      s.onerror = function () { pronto = null; falha(); };
      document.head.appendChild(s);
    });
    return pronto;
  }
  function pediu() { pede = true; esperando.splice(0).forEach(function (f) { f.desiste(MARQUE); }); }   // quem tocou antes de ela aparecer é avisado na hora
  function chegou(p) { prova = p; pede = false; esperando.splice(0).forEach(function (f) { f(); }); }
  return {
    // Põe a caixinha neste lugar da tela. Quase sempre ela confere sozinha e nem aparece.
    mostrar: function (onde) {
      if (!MG_CONFIG.robo || !onde) return;
      if (caixa !== null && window.turnstile) window.turnstile.remove(caixa);
      prova = ''; caixa = null; pede = false;
      carregar().then(function (t) {
        if (!document.body.contains(onde)) return;
        caixa = t.render(onde, { sitekey: MG_CONFIG.robo, language: 'pt-br', theme: 'light', size: 'flexible', appearance: 'interaction-only', callback: chegou, 'before-interactive-callback': pediu,
          'expired-callback': function () { prova = ''; }, 'error-callback': function () { prova = ''; } });
      }).catch(function () {});
    },
    // Entrega a prova, que vale uma vez só. Se ela ainda não chegou, espera até 15 segundos.
    pegar: function () {
      if (!MG_CONFIG.robo) return Promise.resolve('');
      if (!prova && pede) return Promise.reject(MARQUE);
      return new Promise(function (vai, falha) {
        var relogio = setTimeout(function () { esperando = esperando.filter(function (f) { return f !== entrega; }); falha({ frase: 'Não deu para confirmar que você não é um robô. Confira a internet, recarregue a página e tente de novo.' }); }, 15000);
        function entrega() {
          clearTimeout(relogio); var p = prova; prova = ''; vai(p);
          if (caixa !== null && window.turnstile) window.turnstile.reset(caixa);   // deixa outra pronta para o reenvio
        }
        entrega.desiste = function (x) { clearTimeout(relogio); falha(x); };
        if (prova) entrega(); else esperando.push(entrega);
      });
    }
  };
})();
