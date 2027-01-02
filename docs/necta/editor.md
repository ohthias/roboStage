# O que muda no editor do NECTA

O editor fica em outro repositório. O site já lê os campos abaixo e, enquanto a coluna não existe, mostra o calendário (seção Eventos de `/news`) vazio com um aviso.

1. Rodar `proposta-eventos.sql` no Supabase do NECTA.
2. No formulário, quando o tipo for **Evento**, mostrar:

| Campo | Coluna | Como preencher |
|---|---|---|
| Início (obrigatório) | `event_start` | Data. Sem ela, a publicação aparece só como publicação, fora do calendário |
| Hora de início e de fim | `event_start_time`, `event_end_time` | `HH:MM`, horário de Brasília. Vazio = horário a confirmar |
| Fim | `event_end` | Vazio = mesmo dia |
| Dia inteiro | `event_all_day` | Marcado, ignora as horas |
| Liga | `event_league` | FLL, FTC, FRC, OBR, WRO, Outra |
| Modalidade e etapa | `event_modality`, `event_stage` | Texto curto, como "Resgate" e "Regional" |
| Tipo | `event_type` | torneio, etapa, seletiva, festival, inscricao, prazo, outro |
| Formato | `event_format` | presencial, online, hibrido |
| Cidade, UF e local | `event_city`, `event_uf`, `event_venue` | UF com duas letras maiúsculas |
| Link oficial | `event_url` | Começa com `https://` |
| Prazo de inscrição | `event_registration_deadline` | Data |
| Situação | `event_status` | confirmado, a_confirmar, adiado, cancelado. Vazio aparece como "a confirmar" |

3. Ao salvar, continuar chamando `POST /api/revalidate/news` (como hoje). É essa chamada que atualiza a página e avisa quem adicionou o evento.
4. Para adiar ou cancelar, **editar a mesma publicação**. Apagar e criar outra, ou mudar o slug, perde o vínculo com o calendário das pessoas.
5. O usuário do editor precisa de permissão de escrita nas colunas novas, se houver regra por coluna.
