// Endereço e chave PÚBLICA do projeto no Supabase. Esta chave pode aparecer no navegador: quem protege os dados é a RLS.
// A chave secreta (sb_secret_... ou service_role) nunca entra aqui nem em nenhum arquivo do app.
var MG_CONFIG = {
  url: 'https://ogopegytcdidhlfaottz.supabase.co',
  chave: 'sb_publishable_OdxNE7RO6tdDJPq3m0MqrA_bGyM-zAo',
  digitos: 8,        // tamanho do código que chega por e-mail (o mesmo do painel do Supabase)
  reenviar: 60,      // segundos entre um código e outro
  robo: ''           // chave do site no Cloudflare Turnstile (pública). Vazia = proteção contra robô desligada
};
