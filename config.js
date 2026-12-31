// Endereço e chave PÚBLICA do projeto no Supabase. Esta chave pode aparecer no navegador: quem protege os dados é a RLS.
// A chave secreta (sb_secret_... ou service_role) nunca entra aqui nem em nenhum arquivo do app.
var MG_CONFIG = {
  url: 'https://ogopegytcdidhlfaottz.supabase.co',
  chave: 'sb_publishable_OdxNE7RO6tdDJPq3m0MqrA_bGyM-zAo',
  digitos: 8,        // tamanho do código que chega por e-mail (o mesmo do painel do Supabase)
  reenviar: 60,      // segundos entre um código e outro
  preco: 'R$ 19,90 por mês ou R$ 147 por ano', // a frase curta do login; os três planos ficam aqui embaixo
  // link = pagamento do plano na Kiwify. Enquanto faltar o link de algum, a pessoa fala com a gente no direct ou por e-mail
  planos: [
    { nome: 'Anual', preco: 'R$ 147', cada: 'por ano', conta: 'Dá R$ 12,25 por mês. São R$ 91,80 a menos do que 12 meses no mensal.', link: '' },
    { nome: 'Trimestral', preco: 'R$ 49,90', cada: 'a cada 3 meses', conta: 'Dá R$ 16,63 por mês. São R$ 9,80 a menos do que 3 meses no mensal.', link: '' },
    { nome: 'Mensal', preco: 'R$ 19,90', cada: 'por mês', conta: 'A cobrança se repete todo mês, até você cancelar.', link: '' }
  ],
  direct: 'https://ig.me/m/margemgorda',
  email: 'contato.margemgorda@gmail.com',
  foto: true,       // pedido por foto. Só ligar depois de publicar o servidor (supabase/functions/ler-pedido) e pôr a chave da IA
  conversa: true,   // assistente (telas_conversa.js). Só ligar depois de publicar supabase/functions/conversar e a migration das conversas
  uso: true,        // contagem de uso (uso.js). Só ligar depois da migration 20261229143000_uso
  robo: '0x4AAAAAAHGKXAyya69I4EKx'           // chave do site no Cloudflare Turnstile (pública). Vazia = proteção contra robô desligada
};
