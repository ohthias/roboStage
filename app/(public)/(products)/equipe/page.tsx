import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Duvidas, Fecho, Titulo } from "@/features/institutional/components/site/Blocos";
import { Competicoes, type UsoNaLiga } from "@/features/institutional/components/site/Competicoes";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Palco } from "@/features/institutional/components/site/Palco";
import { Passos, type Passo } from "@/features/institutional/components/site/Passos";
import { TelaAnotada, type Ponto } from "@/features/institutional/components/site/TelaAnotada";

export const metadata: Metadata = {
  title: "Equipes",
  description: "Um espaço para a equipe de robótica: treinos com presença, escala de funções por rodada, metas da temporada, tarefas e testes do robô. Com funções prontas para FLL e OBR.",
};

const PARTS: Ponto[] = [
  { x: 40, y: 9, title: "Abas da equipe", text: "Treinos, metas, Kanban, ThinkLab, testes, legado e membros ficam em um lugar só." },
  { x: 45, y: 29, title: "Treino em andamento", text: "Quem chega toca em Entrar na sessão. A presença e os testes do dia caem ali." },
  { x: 8, y: 47, title: "Para você", text: "As tarefas com o seu nome aparecem primeiro, com o prazo." },
  { x: 24, y: 72, title: "Vem por aí", text: "Treinos, ensaios e o próximo torneio, na ordem em que chegam." },
];

const STEPS: Passo[] = [
  { title: "Crie a equipe e convide", text: "Escolha a liga e a temporada. Mande os convites por e-mail já com o cargo de cada pessoa.", tela: "equipe" },
  { title: "Combine a meta", text: "“Três rounds acima de 400 pontos” vira uma meta com critérios e prazo. Todos veem quanto falta.", tela: "metas" },
  { title: "Abra o treino", text: "Confirme quem veio, diga quem faz o quê em cada rodada e publique. Cada pessoa recebe a própria função.", tela: "escala" },
  { title: "Divida o que sobrou", text: "O que apareceu no treino vira cartão, com dono e data. No treino seguinte, comece por ele.", tela: "kanban" },
];

const LEAGUES: UsoNaLiga[] = [
  {
    liga: "fll",
    nome: "FLL",
    title: "Mesa, sala e pit com gente definida",
    usos: [
      { title: "Funções prontas", text: "Piloto, co-piloto, estrategista de mesa, apresentação do projeto, apresentação do robô e pit." },
      { title: "Simulado do dia", text: "Abra uma sessão com três rounds e troque a dupla da mesa entre eles." },
      { title: "Testes com operador", text: "Cada saída registrada no LabTest guarda quem estava na mesa." },
    ],
    tela: "escala",
    base: "azura",
    livre: { label: "Treinar perguntas de juízes sem conta", href: "/fll/recall" },
  },
  {
    liga: "obr-resgate",
    nome: "OBR Resgate",
    title: "Ninguém esquece de calibrar o sensor",
    usos: [
      { title: "Funções prontas", text: "Operador, ajuste de sensores, estratégia de resgate e pit." },
      { title: "Rodadas do treino", text: "Até 12 rodadas por sessão, com a escala de cada uma." },
      { title: "Metas por etapa", text: "Uma para a regional, outra para a estadual, com critérios próprios." },
    ],
    tela: "equipe",
    base: "sol",
    livre: { label: "Pontuar uma rodada sem conta", href: "/obr/score" },
  },
  {
    liga: "obr-artistica",
    nome: "OBR Artística",
    title: "Do roteiro ao último ensaio",
    usos: [
      { title: "Ensaios na agenda", text: "Cada ensaio é uma sessão com presença, notas e o que precisa mudar." },
      { title: "Funções do seu jeito", text: "Crie as suas: som, figurino, quem dá a partida em cada robô." },
      { title: "Tarefas por cena", text: "Um cartão por cena no Kanban, com responsável e prazo." },
    ],
    tela: "metas",
    base: "areia",
    livre: { label: "Abrir a Central da Artística", href: "/obr/artistica" },
  },
  {
    liga: "ftc",
    nome: "FTC",
    title: "Drive team, mecânica e código no mesmo ritmo",
    usos: [
      { title: "Funções prontas", text: "Piloto, estrategista, mecânica, programação e documentação. Acrescente as que faltarem." },
      { title: "Treino de pilotos", text: "As sessões de TeleOp e de ciclos entram no treino com o nome de quem pilotou." },
      { title: "Portfólio em dia", text: "Decisões, diário e testes da temporada ficam guardados para montar o portfólio." },
    ],
    tela: "kanban",
    base: "noite",
    livre: { label: "Preparar a aliança sem conta", href: "/ftc/quickbrick/alliance-strategy" },
  },
];

const ROLES = ["Técnico", "Mentor", "Competidor", "Colaborador"];
const CAN: { what: string; who: boolean[] }[] = [
  { what: "Usar treinos, LabTest, Kanban e documentos", who: [true, true, true, true] },
  { what: "Convidar pessoas e mudar cargos", who: [true, true, false, false] },
  { what: "Criar metas da temporada", who: [true, true, false, false] },
  { what: "Dar o cargo de técnico", who: [true, false, false, false] },
  { what: "Excluir a equipe", who: [true, false, false, false] },
];

const FAQ = [
  { q: "Quanto custa criar uma equipe?", a: "Nada. Criar a equipe, convidar membros e usar os recursos compartilhados é grátis." },
  { q: "Posso ter coisas só minhas?", a: "Sim. Você troca entre o espaço pessoal e o da equipe com um clique. O que é da equipe fica com a equipe; o que é seu fica com você." },
  { q: "Comecei um teste sozinho. Consigo passar para a equipe?", a: "Sim, com Transferir para equipe. O item muda de dono com o histórico inteiro, sem virar cópia." },
  { q: "E quando alguém sai?", a: "O que a pessoa fez para a equipe continua lá. O Legado guarda resultado, robô e aprendizado de cada temporada para quem chega depois." },
  { q: "Minha liga não aparece aqui. Dá para usar?", a: "Dá. Equipes de WRO, FRC e outras começam com funções gerais, e os nomes podem mudar nas configurações." },
];

export default function EquipePage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Palco
          title="Todo mundo sabe o que fazer no treino"
          lead="Presença, escala, metas, tarefas e testes do robô no espaço da equipe. Quem entra hoje encontra o que vocês já aprenderam."
          actions={
            <>
              <ContaCta tone="primary" label="Criar minha equipe" href="/dashboard/team" openLabel="Abrir minhas equipes" />
              <TextLink href="#como-usar" variant="action" className="min-h-11">
                Ver como funciona
              </TextLink>
            </>
          }
          note="Grátis, com convite por e-mail. A equipe das telas é de exemplo."
          tela="equipe"
          segunda="escala"
          base="brasa"
          caminhos={[
            { label: "O que tem dentro", href: "#dentro" },
            { label: "Como usar", href: "#como-usar" },
            { label: "Na sua competição", href: "#competicao" },
            { label: "Cargos", href: "#cargos" },
          ]}
        />

        <Bloco id="dentro">
          <Titulo lead="A página da equipe abre no dia de hoje: o treino, o que é seu e o que vem depois.">O que um cria, todos encontram</Titulo>
          <div className="mt-14">
            <TelaAnotada id="equipe" points={PARTS} />
          </div>
        </Bloco>

        <Bloco tom="muted" id="como-usar">
          <Titulo size="xl" className="mb-14 max-w-4xl lg:mb-0">
            Do convite ao próximo treino
          </Titulo>
          <Passos items={STEPS} base="azura" />
        </Bloco>

        <Bloco tom="primary" id="competicao" bordaTopo="studs">
          <Titulo lead="A escala já vem com as funções da sua liga. Troque os nomes se a equipe usar outros.">Como usar na sua competição</Titulo>
          <div className="mt-12">
            <Competicoes items={LEAGUES} cta="Criar minha equipe" href="/dashboard/team" openLabel="Abrir minhas equipes" />
          </div>
        </Bloco>

        <Bloco id="cargos">
          <div className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
            <div>
              <Titulo>Quatro cargos, poucas regras</Titulo>
              <p className="mt-5 max-w-xl text-lg leading-8 text-base-content/85">A equipe precisa ter sempre pelo menos um técnico. O resto segue o cargo.</p>
              <div role="region" aria-label="O que cada cargo pode fazer" tabIndex={0} className="mt-9 overflow-x-auto">
                <table className="w-full min-w-[36rem] border-collapse text-left">
                  <thead>
                    <tr className="border-b-2 border-base-content">
                      <th scope="col" className="py-3 pr-4">
                        O que pode fazer
                      </th>
                      {ROLES.map((r) => (
                        <th key={r} scope="col" className="px-2 py-3 text-center text-sm">
                          {r}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {CAN.map(({ what, who }) => (
                      <tr key={what} className="border-b border-base-content/25">
                        <th scope="row" className="py-4 pr-4 font-bold">
                          {what}
                        </th>
                        {who.map((ok, i) => (
                          <td key={i} className="px-2 text-center">
                            {ok ? <Check role="img" aria-label="Sim" className="mx-auto text-success" /> : <Minus role="img" aria-label="Não" className="mx-auto text-base-content/60" />}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div data-aproxima>
              <Foto id="frente" tom="sol" revela className="aspect-[5/6] rounded-tl-[3rem] rounded-br-[3rem]" />
            </div>
          </div>
        </Bloco>

        <Duvidas items={FAQ} />
        <Fecho
          title="Chame a equipe. O treino é aqui."
          primary={<ContaCta label="Criar minha equipe" href="/dashboard/team" openLabel="Abrir minhas equipes" />}
          links={[
            { label: "Conhecer o LabTest", href: "/labtest" },
            { label: "Conhecer o Engrena", href: "/engrena" },
            { label: "Organizar um amistoso com o ShowLive", href: "/showlive" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
