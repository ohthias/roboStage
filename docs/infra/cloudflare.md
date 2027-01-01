# Proxy do Cloudflare na frente da Vercel

Só ligue o proxy **depois** do deploy com `lib/security/client-ip.ts` em produção. Sem ele, visitantes diferentes dividem o mesmo limite de uso e recebem erro 429.

Publique junto os textos legais desta branch (Privacidade, Termos e Cookies): eles dizem que o tráfego passa pela Cloudflare, o que só é verdade com o proxy ligado. O `LEGAL_VERSION` novo pede o aceite de todo mundo no próximo acesso ao painel. Se ligar o Bot Fight Mode um dia, inclua o cookie `__cf_bm` na Política de Cookies.

A Vercel não recomenda outro proxy na frente dela, mas aceita: https://vercel.com/docs/security/reverse-proxy

## 1. Com a nuvem cinza (DNS only)

- [ ] Em Vercel → Settings → Domains, `robostage.com.br` e `www` aparecem como válidos e com certificado. Os registros DNS são os que essa tela mostra.
- [ ] Anote qual dos dois redireciona para o outro. Esse redirecionamento fica **só na Vercel**.

## 2. No Cloudflare, antes de ligar

| Onde | Valor | Por quê |
|---|---|---|
| SSL/TLS → Overview | **Full (strict)** | "Flexible" causa redirecionamento sem fim |
| Edge Certificates → Always Use HTTPS | Desligado | A Vercel já redireciona, e precisa da porta 80 em `/.well-known/acme-challenge/` para renovar o certificado |
| Caching → Browser Cache TTL | Respect Existing Headers | Senão arquivos trocados demoram a atualizar |
| Cache Rules / Page Rules | Nenhuma "Cache Everything" e nenhum redirecionamento de www | Página velha depois do deploy; redirecionamento em círculo |
| Security → Bot Fight Mode | Desligado | Pode barrar o webhook do Clerk e a atualização das notícias, e não aceita exceção por regra WAF |
| Rocket Loader | Desligado | Muda a ordem dos scripts do Next |
| Email Address Obfuscation | Desligado | Altera o HTML e o React acusa diferença |
| Web Analytics automático | Desligado | A CSP bloqueia o script |

## 3. Quais registros ligar

| Registro | Nuvem |
|---|---|
| `robostage.com.br` e `www` | **Laranja** |
| `clerk`, `accounts` e os outros que o Clerk pediu (`clkmail`, `clk._domainkey`…) | **Cinza, sempre.** Com proxy, a verificação do Clerk falha |
| E-mail (MX, TXT, DKIM do Resend) | Cinza |
| `showlive`, `necta`, `docs` | Cinza por enquanto: são outros projetos e não foram conferidos |

## 4. Conferir

```bash
curl -sI https://www.robostage.com.br/ | grep -iE "^HTTP|^server|x-vercel-id|cf-cache-status"
```

- [ ] `server: cloudflare` junto com `x-vercel-id`; `cf-cache-status` nunca `HIT` em páginas.
- [ ] Entrar, sair e abrir o painel. Enviar e abrir um arquivo.
- [ ] No painel do Clerk, reenviar um webhook e ver resposta 200.

**A Vercel vai mostrar "Invalid Configuration" ou "Proxy Detected".** É aviso: ela passa a ver os endereços do Cloudflare no DNS. O que importa é o site responder e o certificado estar em dia.

**Certificado:** confira a validade na Vercel de tempos em tempos. Se não renovar, volte à nuvem cinza até ele ser emitido.

**Desfazer:** nuvem cinza em `robostage.com.br` e `www`. O código funciona dos dois jeitos.

## No código

- `lib/security/client-ip.ts`: lê o IP da pessoa em `cf-connecting-ip`, só quando a conexão veio da rede do Cloudflare. Código novo que precise de IP usa `clientIp()`, nunca `x-forwarded-for`.
- `Cloudflare-CDN-Cache-Control: no-store` (`next.config.ts`): páginas e APIs não ficam no cache do Cloudflare. Uma Cache Rule com Edge TTL próprio passa por cima disso.
- `tests/cloudflare-proxy.test.ts` cobre os dois.
