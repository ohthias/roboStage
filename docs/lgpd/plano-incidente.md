# Plano de resposta a incidentes

Vale para vazamento, acesso indevido, perda ou alteração de dados pessoais.

| Papel | Quem |
|---|---|
| Decide e comunica | A definir (controlador) |
| Contato com titulares e ANPD | A definir (encarregado) |
| Conserto técnico | A definir |

## Nas primeiras horas

1. Anote a hora em que soube e como soube.
2. Contenha: revogue a chave ou sessão afetada, tire a rota do ar, reverta o deploy.
3. Troque as chaves que podem ter vazado: Clerk, Neon, R2, Supabase, Resend, `CRON_SECRET`, `NEWS_REVALIDATE_SECRET`.
4. Guarde os registros (Vercel, Clerk, Neon) antes que expirem. Não apague evidências.

## Avaliar o risco

Quem foi afetado e quantos são? Há menores, relatos do Faz Parte, senhas ou e-mails? Os dados estavam protegidos? Se houver menores ou dados sensíveis, trate como risco relevante.

## Comunicar

Se houver risco ou dano relevante, avise a ANPD e as pessoas afetadas em **3 dias úteis** (Resolução CD/ANPD nº 15/2024; o prazo é em dobro para agentes de pequeno porte, se o enquadramento se confirmar). Na dúvida, use 3 dias.

A mensagem diz: o que aconteceu, quais dados, quais riscos, o que já foi feito, o que a pessoa deve fazer e um contato.

## Depois

Registre tudo e guarde por pelo menos **5 anos**, mesmo que não tenha sido preciso comunicar. Escreva a causa e o que mudou para não repetir.
