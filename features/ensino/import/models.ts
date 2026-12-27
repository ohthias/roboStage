/** Modelos para baixar. O mesmo texto do .md, salvo como PDF, também é lido. */
export const QUESTIONS_MD = `# Minhas questões

Tema: Robótica

1. Qual sensor mede a distância até um obstáculo?
a) Sensor de cor
b) Sensor ultrassônico
c) Giroscópio
d) Sensor de toque
Resposta: B
Dificuldade: fácil
Explicação: Ele emite um som e mede o tempo do eco.

2. O que este programa faz?

\`\`\`
repita 4 vezes
  ande 20 cm
  vire 90 graus
\`\`\`

a) Anda em linha reta
b) Desenha um círculo
*c) Desenha um quadrado
d) Fica parado
Tema: Programação

3. Um robô anda 30 cm em 2 segundos. Qual é a velocidade?
- [ ] 10 cm/s
- [x] 15 cm/s
- [ ] 60 cm/s
Tema: Matemática
`;

export const ACTIVITIES_MD = `# Seguir a primeira linha

Desafio: Primeira pista

## Objetivo

Fazer o robô percorrer a pista sem perder a linha.

## O que fazer

1. Abra o desafio e rode o programa pronto.
2. Mude a velocidade e rode de novo.
3. Anote o que aconteceu em cada teste.

## Para pensar

- O que muda quando o robô anda mais rápido?

# Subir a rampa

Desafio: Subida e cruzamentos

## Objetivo

Passar pela rampa e virar na marcação verde.
`;

const QUESTION_HEAD = ["Enunciado", "A", "B", "C", "D", "E", "Correta", "Tema", "Dificuldade", "Explicação", "Código"];
const ACTIVITY_HEAD = ["Título", "Desafio", "Objetivo", "Duração", "Instruções", "Para pensar"];

export async function modelXlsx(what: "questions" | "activities"): Promise<Uint8Array> {
  const { writeXlsx } = await import("./xlsx");
  return writeXlsx([
    what === "questions"
      ? {
          name: "Questões",
          widths: [50, 22, 22, 22, 22, 22, 10, 16, 12, 40, 30],
          rows: [
            QUESTION_HEAD,
            ["Qual sensor mede a distância até um obstáculo?", "Sensor de cor", "Sensor ultrassônico", "Giroscópio", "Sensor de toque", "", "B", "Robótica", "Fácil", "Ele emite um som e mede o tempo do eco.", ""],
            ["O que este programa faz?", "Anda em linha reta", "Desenha um círculo", "Desenha um quadrado", "", "", "C", "Programação", "Médio", "", "repita 4 vezes\n  ande 20 cm\n  vire 90 graus"],
          ],
        }
      : {
          name: "Atividades",
          widths: [30, 24, 40, 14, 50, 40],
          rows: [
            ACTIVITY_HEAD,
            ["Seguir a primeira linha", "Primeira pista", "Fazer o robô percorrer a pista sem perder a linha.", "50 minutos", "Abra o desafio e rode o programa pronto.\nMude a velocidade e rode de novo.\nAnote o que aconteceu.", "O que muda quando o robô anda mais rápido?"],
            ["Subir a rampa", "Subida e cruzamentos", "Passar pela rampa e virar na marcação verde.", "50 minutos", "Rode o programa pronto.\nDescubra onde o robô perde a linha.", ""],
          ],
        },
  ]);
}
