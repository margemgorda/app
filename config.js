// Endereço e chave PÚBLICA do projeto no Supabase. Esta chave pode aparecer no navegador: quem protege os dados é a RLS.
// A chave secreta (sb_secret_... ou service_role) nunca entra aqui nem em nenhum arquivo do app.
var MG_CONFIG = {
  url: 'https://ogopegytcdidhlfaottz.supabase.co',
  chave: 'sb_publishable_OdxNE7RO6tdDJPq3m0MqrA_bGyM-zAo',
  digitos: 8,        // tamanho do código que chega por e-mail (o mesmo do painel do Supabase)
  reenviar: 60,      // segundos entre um código e outro
  preco: 'R$ 29,90', // por mês, depois do teste
  assinar: '',       // link do pagamento na Kiwify. Vazio = a pessoa fala com a gente no direct ou por e-mail
  direct: 'https://ig.me/m/margemgorda',
  email: 'contato.margemgorda@gmail.com',
  foto: true,       // pedido por foto. Só ligar depois de publicar o servidor (supabase/functions/ler-pedido) e pôr a chave da IA
  conversa: true,   // assistente (telas_conversa.js). Só ligar depois de publicar supabase/functions/conversar e a migration das conversas
  uso: true,        // contagem de uso (uso.js). Só ligar depois da migration 20261229143000_uso
  robo: '0x4AAAAAAHGKXAyya69I4EKx'           // chave do site no Cloudflare Turnstile (pública). Vazia = proteção contra robô desligada
};
