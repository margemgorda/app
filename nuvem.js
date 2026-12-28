// Conversa com o Supabase: login por código, sessão, leitura e gravação. Sem biblioteca de fora.
// Erro de internet vira { rede: true }; o resto volta em { ok, status, dados } para quem chamou decidir.
var MGNuvem = (function () {
  'use strict';
  var U = MG_CONFIG.url, K = MG_CONFIG.chave, CHAVE = 'mg_sessao';
  var aoCair = function () {};
  var renovando = null;

  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { return null; } }
  function guardar(s) { if (s) localStorage.setItem(CHAVE, JSON.stringify(s)); else localStorage.removeItem(CHAVE); }

  function http(metodo, caminho, corpo, token, extra) {
    var h = { apikey: K, 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    for (var k in (extra || {})) h[k] = extra[k];
    var corte = new AbortController(), relogio = setTimeout(function () { corte.abort(); }, 20000);
    return fetch(U + caminho, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: corte.signal, cache: 'no-store' })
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
              id: d.user.id, email: d.user.email };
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

  function pedir(metodo, caminho, corpo, extra) {
    var s = ler();
    if (!s) return Promise.reject({ caiu: true });
    return (s.vence - Date.now() > 60000 ? Promise.resolve(s) : renovar(s.token)).then(function (v) {
      return http(metodo, caminho, corpo, v.token, extra).then(function (r) {
        if (r.status !== 401) return r;
        return renovar(v.token).then(function (n) { return http(metodo, caminho, corpo, n.token, extra); });
      });
    });
  }

  function erroLogin(r) {
    var d = r.dados || {}, cod = d.error_code || d.code || '', m = String(d.msg || d.message || '');
    var seg = /after (\d+) second/.exec(m);
    if (seg) return 'Já mandamos um código agora há pouco. Espere ' + seg[1] + ' segundos e peça de novo.';
    if (r.status === 429 && cod === 'over_email_send_rate_limit') return 'Muitos pedidos de código agora. Espere alguns minutos e tente de novo.';
    if (r.status === 429) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
    if (cod === 'otp_expired') return 'Código errado ou vencido. Confira o último e-mail que chegou ou peça outro.';
    if (cod === 'email_address_invalid' || cod === 'validation_failed') return 'Confira o e-mail: parece que falta alguma coisa nele.';
    return 'Não deu certo agora. Tente de novo em alguns minutos.';
  }

  return {
    sessao: ler,
    quandoCair: function (f) { aoCair = f; },
    pedirCodigo: function (email) {
      return http('POST', '/auth/v1/otp', { email: email, create_user: true }).then(function (r) { if (!r.ok) throw { frase: erroLogin(r) }; });
    },
    entrar: function (email, codigo) {
      return http('POST', '/auth/v1/verify', { type: 'email', email: email, token: codigo }).then(function (r) {
        if (!r.ok || !r.dados || !r.dados.access_token) throw { frase: erroLogin(r) };
        return guardarSessao(r.dados);
      });
    },
    sair: function () {
      var s = ler(); guardar(null);
      return s ? http('POST', '/auth/v1/logout?scope=local', {}, s.token).catch(function () {}) : Promise.resolve();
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
    }
  };
})();
