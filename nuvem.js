// Conversa com o Supabase: login por código e por senha, sessão, leitura e gravação. Sem biblioteca de fora.
// Erro de internet vira { rede: true }; o resto volta em { ok, status, dados } para quem chamou decidir.
var MGNuvem = (function () {
  'use strict';
  var U = MG_CONFIG.url, K = MG_CONFIG.chave, CHAVE = 'mg_sessao';
  var aoCair = function () {};
  var renovando = null;

  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { return null; } }
  function guardar(s) { if (s) localStorage.setItem(CHAVE, JSON.stringify(s)); else localStorage.removeItem(CHAVE); }

  function http(metodo, caminho, corpo, token, extra, espera, saindo) {
    var h = { apikey: K, 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    for (var k in (extra || {})) h[k] = extra[k];
    var corte = new AbortController(), relogio = setTimeout(function () { corte.abort(); }, espera || 20000);
    return fetch(U + caminho, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: corte.signal, cache: 'no-store', keepalive: !!saindo })
      .then(function (r) {
        return r.text().then(function (t) {
          var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
          return { ok: r.ok, status: r.status, dados: d };
        });
      }).catch(function () { throw { rede: true }; })
      .finally(function () { clearTimeout(relogio); });
  }

  function guardarSessao(d) {
    var s = { token: d.access_token, renova: d.refresh_token, vence: Date.now() + (d.expires_in || 3600) * 1000,
              id: d.user.id, email: d.user.email, senha: !!(d.user.user_metadata || {}).senha };   // senha: esta conta já criou a dela
    guardar(s); return s;
  }

  // Renova o acesso uma vez só, mesmo com duas abas abertas: a segunda usa o que a primeira guardou.
  function renovar(tokenVelho) {
    if (renovando) return renovando;
    function troca() {
      var s = ler();
      if (!s) return Promise.reject({ caiu: true });
      if (s.token !== tokenVelho && s.vence - Date.now() > 60000) return Promise.resolve(s);
      return http('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: s.renova }).then(function (r) {
        if (r.ok && r.dados && r.dados.access_token) return guardarSessao(r.dados);
        if (r.status === 429 || r.status >= 500) throw { rede: true };
        guardar(null); aoCair(); throw { caiu: true };
      });
    }
    renovando = (navigator.locks ? navigator.locks.request('mg_sessao', troca) : troca());
    renovando = Promise.resolve(renovando).finally(function () { renovando = null; });
    return renovando;
  }

  function pedir(metodo, caminho, corpo, extra, espera) {
    var s = ler();
    if (!s) return Promise.reject({ caiu: true });
    return (s.vence - Date.now() > 60000 ? Promise.resolve(s) : renovar(s.token)).then(function (v) {
      return http(metodo, caminho, corpo, v.token, extra, espera).then(function (r) {
        if (r.status !== 401) return r;
        return renovar(v.token).then(function (n) { return http(metodo, caminho, corpo, n.token, extra, espera); });
      });
    });
  }

  function erroLogin(r) {
    var d = r.dados || {}, cod = d.error_code || d.code || '', m = String(d.msg || d.message || '');
    var seg = /after (\d+) second/.exec(m);
    if (seg) return 'Já mandamos um código agora há pouco. Espere ' + seg[1] + ' segundos e peça de novo.';
    if (r.status === 429 && cod === 'over_email_send_rate_limit') return 'Muitos pedidos de código agora. Espere alguns minutos e tente de novo.';
    if (r.status === 429) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
    if (cod === 'captcha_failed') return 'Não deu para confirmar que você não é um robô. Espere a caixinha carregar e tente de novo.';
    if (cod === 'invalid_credentials') return 'E-mail ou senha errados. Ainda não criou a senha ou esqueceu? Toque em "Esqueci ou não tenho senha".';
    if (cod === 'otp_disabled') return 'Esse e-mail ainda não tem conta. Confira se digitou certo ou toque em "Primeira vez".';
    if (cod === 'weak_password') return 'Essa senha é fácil de descobrir. Escolha outra.';
    if (cod === 'reauthentication_needed' || cod === 'current_password_required') return 'Por segurança, saia da conta e toque em "Esqueci ou não tenho senha" para criar outra.';
    if (cod === 'otp_expired') return 'Código errado ou vencido. Confira o último e-mail que chegou ou peça outro.';
    if (cod === 'email_address_invalid' || cod === 'validation_failed') return 'Confira o e-mail: parece que falta alguma coisa nele.';
    return 'Não deu certo agora. Tente de novo em alguns minutos.';
  }

  return {
    sessao: ler,
    quandoCair: function (f) { aoCair = f; },
    // soQuemTem: quem esqueceu a senha digitou um e-mail; se ele não tiver conta, avisa em vez de criar uma nova.
    pedirCodigo: function (email, prova, soQuemTem) {
      var corpo = { email: email, create_user: !soQuemTem };
      if (prova) corpo.gotrue_meta_security = { captcha_token: prova };
      return http('POST', '/auth/v1/otp', corpo).then(function (r) { if (!r.ok) throw { frase: erroLogin(r) }; });
    },
    entrar: function (email, codigo) {
      return http('POST', '/auth/v1/verify', { type: 'email', email: email, token: codigo }).then(function (r) {
        if (!r.ok || !r.dados || !r.dados.access_token) throw { frase: erroLogin(r) };
        return guardarSessao(r.dados);
      });
    },
    entrarComSenha: function (email, senha, prova) {
      var corpo = { email: email, password: senha };
      if (prova) corpo.gotrue_meta_security = { captcha_token: prova };
      return http('POST', '/auth/v1/token?grant_type=password', corpo).then(function (r) {
        if (!r.ok || !r.dados || !r.dados.access_token) throw { frase: erroLogin(r) };
        return guardarSessao(r.dados);
      });
    },
    // Cria ou troca a senha de quem já está dentro. O servidor tira a conta dos outros aparelhos, e lá a pessoa entra com a senha nova.
    criarSenha: function (senha) {
      return pedir('PUT', '/auth/v1/user', { password: senha, data: { senha: true } }).then(function (r) {
        if (!r.ok && (r.dados || {}).error_code !== 'same_password') throw { frase: erroLogin(r) };
        var s = ler(); if (s) { s.senha = true; guardar(s); }
        return s;
      });
    },
    sair: function () {
      var s = ler(); guardar(null);
      return s ? http('POST', '/auth/v1/logout?scope=local', {}, s.token).catch(function () {}) : Promise.resolve();
    },
    // Apaga login, perfil e negócios no servidor. Volta false se o e-mail digitado não for o da conta.
    apagarConta: function (email) {
      return pedir('POST', '/rest/v1/rpc/apagar_minha_conta', { confirma: email }).then(function (r) {
        if (!r.ok) throw { resposta: r };
        if (r.dados === true) guardar(null);
        return r.dados === true;
      });
    },
    situacao: function () {
      return pedir('POST', '/rest/v1/rpc/minha_situacao', {}).then(function (r) {
        if (!r.ok) throw { resposta: r };
        return (r.dados && r.dados[0]) || { teste_fim: null, pago_ate: null, tem_acesso: false };
      });
    },
    baixar: function (segmento) {
      return pedir('GET', '/rest/v1/negocios?select=segmento,dados,atualizado_em' + (segmento ? '&segmento=eq.' + segmento : '')).then(function (r) {
        if (!r.ok) throw { resposta: r };
        return r.dados || [];
      });
    },
    // base = o atualizado_em que este aparelho conhece. Se outro aparelho gravou depois, volta 0 linha em vez de passar por cima.
    gravar: function (segmento, dados, base) {
      var quer = { Prefer: 'return=representation' };
      return base
        ? pedir('PATCH', '/rest/v1/negocios?select=atualizado_em&segmento=eq.' + segmento + '&atualizado_em=eq.' + encodeURIComponent(base), { dados: dados }, quer)
        : pedir('POST', '/rest/v1/negocios?select=atualizado_em', { segmento: segmento, dados: dados }, quer);
    },
    // Clientes e pedidos. O servidor devolve até 1.000 linhas por vez: aqui vem tudo, página por página.
    lerLinhas: function (tabela, filtro) {
      function pagina(k, junto) {
        return pedir('GET', '/rest/v1/' + tabela + '?' + filtro + '&limit=1000&offset=' + k * 1000).then(function (r) {
          if (!r.ok) throw { resposta: r };
          junto = junto.concat(r.dados || []);
          return (r.dados || []).length === 1000 && k < 30 ? pagina(k + 1, junto) : junto;
        });
      }
      return pagina(0, []);
    },
    porLinha: function (tabela, linha, base) {
      var quer = { Prefer: 'return=representation' }, c = '/rest/v1/' + tabela + '?select=atualizado_em';
      if (!base) return pedir('POST', c, linha, quer);
      var corpo = {}; for (var k in linha) if (k !== 'id') corpo[k] = linha[k];
      return pedir('PATCH', c + '&id=eq.' + linha.id + '&atualizado_em=eq.' + encodeURIComponent(base), corpo, quer);
    },
    // Assistente: manda a mensagem e as listas e recebe o que mudar. Nada é salvo aqui.
    conversar: function (corpo) {
      return pedir('POST', '/functions/v1/conversar', corpo, null, 60000).then(function (r) {
        if (!r.ok || !r.dados || !r.dados.resposta) throw { motivo: (r.dados && r.dados.motivo) || 'falhou' };
        return r.dados;
      });
    },
    // Pedido por foto: manda a imagem ou o texto e recebe o rascunho. Quem lê é a IA, no servidor.
    lerPedido: function (corpo) {
      return pedir('POST', '/functions/v1/ler-pedido', corpo, null, 90000).then(function (r) {
        if (!r.ok || !r.dados || !r.dados.leitura) throw { motivo: (r.dados && r.dados.motivo) || 'falhou' };
        return r.dados;
      });
    },
    // Contagem de uso: nunca renova o acesso nem derruba ninguém. Se o acesso venceu, o lote espera a próxima vez.
    somarUso: function (lote, saindo) {
      var s = ler();
      if (!s || s.vence - Date.now() < 30000) return Promise.reject({ rede: true });
      return http('POST', '/rest/v1/rpc/somar_uso', lote, s.token, null, 20000, saindo).then(function (r) {
        if (!r.ok) throw { rede: r.status === 401 || r.status === 429 || r.status >= 500 };
        return r.dados;
      });
    },
    medirUso: function (quer) {
      return pedir('POST', '/rest/v1/rpc/medir_uso', { p_quer: quer }).then(function (r) { if (!r.ok) throw { resposta: r }; });
    },
    tirarLinha: function (tabela, id) { return pedir('DELETE', '/rest/v1/' + tabela + '?select=id&id=eq.' + id, undefined, { Prefer: 'return=representation' }); }
  };
})();
