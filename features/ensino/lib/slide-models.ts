/**
 * Modelos de slide: um título e um texto no formato de `sheet.ts`. Servem na
 * montagem e no menu "/" do editor. O exemplo já ensina a usar.
 */
import type { Layout } from "./slides";

export type SlideModel = { id: string; title: string; hint: string; layout: Layout; heading: string; sheet: string; keywords: string[] };

export const SLIDE_MODELS: readonly SlideModel[] = [
  { id: "pergunta", title: "Pergunta", hint: "Uma pergunta que ocupa a tela", layout: "pergunta", heading: "Pense nisto", sheet: "O que o robô faz quando perde a linha?", keywords: ["pergunta", "abertura", "provocacao"] },
  { id: "frase", title: "Frase", hint: "A ideia que a turma leva da aula", layout: "frase", heading: "Guarde esta ideia", sheet: "Mude uma coisa por vez. Só assim você sabe o que funcionou.", keywords: ["frase", "ideia", "resumo", "citacao"] },
  { id: "numero", title: "Número", hint: "Um valor em destaque e o que ele quer dizer", layout: "numero", heading: "Em uma volta da roda", sheet: "17,6 cm\nÉ quanto anda um robô com roda de 5,6 cm de diâmetro.", keywords: ["numero", "dado", "medida", "destaque"] },
  { id: "topicos", title: "Tópicos", hint: "Três ou quatro pontos curtos", layout: "lista", heading: "O que vamos ver", sheet: "* Como o sensor mede a luz\n* Por que a borda da linha importa\n* O que ajustar primeiro", keywords: ["topicos", "lista", "agenda", "pauta"] },
  { id: "passos", title: "Passo a passo", hint: "Etapas numeradas, na ordem", layout: "passos", heading: "Como fazer", sheet: "1. Monte a base com duas rodas\n2. Ligue os motores nas portas A e B\n3. Rode o programa de teste\n4. Meça quanto o robô andou", keywords: ["passos", "etapas", "tutorial", "montagem"] },
  { id: "missao", title: "Missão", hint: "O desafio e o que conta como pronto", layout: "lista", heading: "Missão", sheet: "! O robô precisa buscar o bloco e voltar em menos de 30 segundos.\n- Pega o bloco sem derrubar\n- Volta para a base\n- Funciona três vezes seguidas", keywords: ["missao", "desafio", "criterio", "tarefa"] },
  { id: "comparar", title: "Lado a lado", hint: "Duas ideias, antes e depois, prós e contras", layout: "colunas", heading: "Qual escolher?", sheet: ":: Roda grande\nAnda mais por volta.\nErra mais em distâncias curtas.\n:: Roda pequena\nAnda menos por volta.\nPara com mais precisão.", keywords: ["comparar", "colunas", "antes", "depois", "versus"] },
  { id: "estacoes", title: "Estações", hint: "Três grupos trabalhando ao mesmo tempo", layout: "colunas", heading: "Rodízio", sheet: ":: 1. Montar\nReforcem a base do robô.\n:: 2. Programar\nFaçam a curva de 90 graus.\n:: 3. Medir\nAnotem três tentativas.", keywords: ["estacoes", "rodizio", "grupos", "tres"] },
  { id: "quiz", title: "Quiz", hint: "Alternativas e a resposta escondida", layout: "quiz", heading: "O que o sensor lê sobre o preto?", sheet: "a) Mais luz do que sobre o branco\nb) Menos luz do que sobre o branco\nc) A mesma luz\n= Letra B. O preto absorve a luz, então volta menos para o sensor.", keywords: ["quiz", "pergunta", "alternativas", "multipla", "escolha"] },
  { id: "mito", title: "Mito ou verdade", hint: "Uma afirmação para a turma votar", layout: "quiz", heading: "Mito ou verdade?", sheet: "> Robô mais rápido sempre faz mais pontos.\na) Verdade\nb) Mito\n= Mito. Se a velocidade faz o robô errar, ele perde mais tempo repetindo.", keywords: ["mito", "verdade", "votar", "falso"] },
  { id: "tabela", title: "Tabela de testes", hint: "Para preencher com a turma", layout: "tabela", heading: "Nossos testes", sheet: "| Tentativa | O que mudou | Resultado |\n| 1 | Nada | |\n| 2 | Velocidade | |\n| 3 | Força da curva | |", keywords: ["tabela", "testes", "medidas", "registro"] },
  { id: "codigo", title: "Código", hint: "Um trecho e uma pergunta sobre ele", layout: "codigo", heading: "Leia antes de rodar", sheet: "```\nse sensor < 50:\n    virar para a direita\nsenão:\n    virar para a esquerda\n```\nO que acontece se o 50 virar 10?", keywords: ["codigo", "programa", "pseudocodigo", "algoritmo"] },
  { id: "erro", title: "Ache o erro", hint: "Um programa que falha e a correção escondida", layout: "codigo", heading: "Ache o erro", sheet: "```\nrepetir 4 vezes:\n    andar 20 cm\nvirar 90 graus\n```\nEra para o robô fazer um quadrado.\n= A curva está fora da repetição. O robô anda reto quatro vezes e vira só no fim.", keywords: ["erro", "bug", "depurar", "programa"] },
  { id: "palavra", title: "Palavra nova", hint: "O termo, o que é e um exemplo", layout: "texto", heading: "Algoritmo", sheet: "Sequência de passos em ordem, sem deixar dúvida.\n> Uma receita de bolo é um algoritmo. “Asse até ficar bom” não serve: quanto é bom?", keywords: ["palavra", "vocabulario", "conceito", "definicao", "glossario"] },
];
