# Registro das operações de tratamento

| Operação | Dados | Titulares | Base legal | Onde | Prazo |
|---|---|---|---|---|---|
| Conta e login | Nome, e-mail, foto, sessões | Usuários | Art. 7º, V | Clerk, `users` (Neon) | Até a exclusão |
| Faixa de idade | `users.age_band` | Usuários | Arts. 7º, II e 14 | Neon | Até a exclusão |
| Aceite dos Termos | `users.legal_version`, `legal_accepted_at` | Usuários | Art. 7º, VI | Neon | Até a exclusão |
| Espaço pessoal e de equipe | Páginas, testes, quadros, agenda, diário | Usuários e membros | Art. 7º, V | Neon | Pessoal: até a exclusão. Equipe: enquanto ela existir |
| Arquivos | Fotos do robô, projetos, acervo, capas | Usuários; terceiros em fotos | Art. 7º, V | Cloudflare R2 | Junto com o item |
| Convites de equipe | E-mail do convidado, cargo | Convidados | Art. 7º, IX | Clerk | Até aceitar ou cancelar |
| Relatos do Faz Parte | Texto, nome público, imagem | Autores, parte menor de idade | Arts. 11, I e 14 | Neon, R2 | Até a remoção |
| Reflexões privadas | Texto e sentimentos | Usuários | Art. 11, I | Neon | Até a pessoa apagar |
| Autorização do responsável | Nome e e-mail | Responsáveis | Art. 14, § 1º | Neon, Resend | Sem resposta: 14 dias. Recusada: 30 dias. Autorizada: com o relato |
| E-mails de novidades | E-mail | Maiores de 18 que ligaram | Art. 7º, I | Neon, Resend | Até desligar |
| Limite de uso | Hash do IP com sal; hash do id | Visitantes e usuários | Art. 7º, IX | Neon | Até 2 dias |
| Proteção e entrega do site | IP, cabeçalhos e conteúdo de cada acesso, em trânsito | Visitantes e usuários | Art. 7º, IX | Cloudflare (proxy) | Prazo da Cloudflare (conferir no painel e no contrato) |
| Estatísticas | Página, país, aparelho | Visitantes | Art. 7º, IX | Vercel | Prazo da Vercel (conferir) |

Fora deste registro: ShowLive, NECTA e `robostage-admin`.
