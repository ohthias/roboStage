import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Duvidas, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";

export const metadata: Metadata = {
  title: "Equipes",
  description: "Um espaço para a equipe de robótica: membros e cargos, treinos com presença, escala de funções, marcos da temporada, tarefas e testes do robô.",
};

const INSIDE = [
  { title: "Treinos", text: "Abra uma sessão quando o treino começar. Presença, escala e execuções do robô ficam juntas, e no fim sai um resumo." },
  { title: "Escala", text: "Quem pilota, quem ajuda e quem apresenta em cada rodada. Os nomes das funções são seus." },
  { title: "Marcos", text: "Torneios, entregas e simulados com contagem regressiva para todos." },
  { title: "Kanban", text: "Tarefas com responsável e prazo. Cada pessoa vê as dela primeiro." },
  { title: "LabTest", text: "Os testes do robô da equipe, com todas as execuções.", href: "/labtest" },
  { title: "Documentos e diário", text: "Decisões, reuniões e aprendizados no Engrena.", href: "/engrena" },
];

const STEPS = [
  { title: "Crie a equipe", text: "Nome, escola ou organização, liga e temporada. Quem cria entra como técnico." },
  { title: "Convide as pessoas", text: "Mande os convites por e-mail já com o cargo: mentor, competidor ou colaborador." },
  { title: "Marque a temporada", text: "Coloque o torneio no calendário e quebre o caminho até ele em tarefas." },
  { title: "Comece o primeiro treino", text: "Abra a sessão, confirme quem veio e registre as tentativas." },
];

const ROLES = ["Técnico", "Mentor", "Competidor", "Colaborador"];
const CAN: { what: string; who: boolean[] }[] = [
  { what: "Usar treinos, LabTest, Kanban e documentos", who: [true, true, true, true] },
  { what: "Convidar pessoas e mudar cargos", who: [true, true, false, false] },
  { what: "Criar marcos da temporada", who: [true, true, false, false] },
  { what: "Dar o cargo de técnico", who: [true, false, false, false] },
  { what: "Excluir a equipe", who: [true, false, false, false] },
];

const DUTIES = [
  { duty: "Piloto", rounds: ["Carla", "Carla", "Eva"] },
  { duty: "Copiloto", rounds: ["Eva", "Felipe", "Carla"] },
  { duty: "Estrategista", rounds: ["Davi", "Davi", "Davi"] },
  { duty: "Apresentação", rounds: ["", "Ana", ""] },
];

const FAQ = [
  { q: "Quanto custa criar uma equipe?", a: "Nada. Criar a equipe, convidar membros e usar os recursos compartilhados é grátis." },
  { q: "Posso ter coisas só minhas?", a: "Sim. Você troca entre o espaço pessoal e o da equipe com um clique. O que é da equipe fica com a equipe; o que é seu fica com você." },
  { q: "Comecei um teste sozinho. Consigo passar para a equipe?", a: "Sim, com Transferir para equipe. O item muda de dono com o histórico inteiro, sem virar cópia." },
  { q: "O que é uma sessão de treino?", a: "É o registro de um treino, simulado ou competição. Enquanto ela está aberta, as execuções dos testes da equipe entram nela sozinhas." },
  { q: "Serve para a minha liga?", a: "A equipe escolhe a liga ao ser criada, e as funções da escala podem mudar nas configurações para combinar com o jeito de vocês competirem." },
];

export default function EquipePage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Um lugar para a equipe inteira"
          lead="Treinos, tarefas, testes e documentos no mesmo espaço. Quem entra hoje encontra o que a equipe já aprendeu."
          actions={
            <>
              <ContaCta tone="primary" label="Criar minha equipe" href="/dashboard/team" openLabel="Abrir minhas equipes" />
              <span className="text-base-content/80">Grátis, com convite por e-mail</span>
            </>
          }
          photo="placas"
          caminhos={[
            { label: "O que tem dentro", href: "#espaco" },
            { label: "Escala", href: "#escala" },
            { label: "Cargos", href: "#cargos" },
            { label: "Como começar", href: "#comecar" },
          ]}
        />

        <Bloco id="espaco">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.7fr] [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>O que um cria, todos encontram</Titulo>
              <p className="mt-5 max-w-sm text-lg leading-8 text-base-content/85">A primeira tela mostra o próximo marco, o treino em andamento e o que mudou desde a sua última visita.</p>
            </div>
            <Linhas items={INSIDE} />
          </div>
        </Bloco>

        <Bloco tom="secondary" id="escala" bordaTopo="studs" bordaFim="studs">
          <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
            <div>
              <Titulo>Quem pilota a próxima rodada?</Titulo>
              <p className="mt-5 max-w-sm text-lg leading-8">A escala responde antes de alguém perguntar. O técnico monta, publica, e cada pessoa vê a própria função no painel.</p>
            </div>
            <div>
              <div role="region" aria-label="Exemplo de escala" tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[30rem] border-collapse text-left">
                  <caption className="sr-only">Exemplo de escala em três rodadas</caption>
                  <thead>
                    <tr className="border-b-2 border-current">
                      <th scope="col" className="py-3 pr-4">
                        Função
                      </th>
                      {[1, 2, 3].map((n) => (
                        <th key={n} scope="col" className="py-3 pr-4">
                          Rodada {n}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DUTIES.map(({ duty, rounds }) => (
                      <tr key={duty} className="border-b border-current/35">
                        <th scope="row" className="py-4 pr-4 font-normal">
                          {duty}
                        </th>
                        {rounds.map((r, i) => (
                          <td key={i} className="py-4 pr-4 text-xl font-black">
                            {r || <span className="text-base font-normal">ninguém ainda</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-sm">Nomes de exemplo.</p>
            </div>
          </div>
        </Bloco>

        <Bloco id="cargos">
          <Titulo lead="A equipe precisa ter sempre pelo menos um técnico. O resto segue o cargo, sem configurar permissão por permissão.">Quatro cargos, poucas regras</Titulo>
          <div role="region" aria-label="O que cada cargo pode fazer" tabIndex={0} className="mt-12 overflow-x-auto">
            <table className="w-full min-w-[42rem] border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-base-content">
                  <th scope="col" className="py-3 pr-4">
                    O que pode fazer
                  </th>
                  {ROLES.map((r) => (
                    <th key={r} scope="col" className="px-3 py-3 text-center">
                      {r}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CAN.map(({ what, who }) => (
                  <tr key={what} className="border-b border-base-content/25">
                    <th scope="row" className="py-4 pr-4 text-lg font-bold">
                      {what}
                    </th>
                    {who.map((ok, i) => (
                      <td key={i} className="px-3 text-center">
                        {ok ? <Check role="img" aria-label="Sim" className="mx-auto text-success" /> : <Minus role="img" aria-label="Não" className="mx-auto text-base-content/60" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Bloco>

        <Bloco tom="muted" id="comecar">
          <div className="grid items-start gap-x-20 gap-y-14 lg:grid-cols-2 [&>*]:min-w-0">
            <Pista>
              <Trechos className="gap-y-14">
                {STEPS.map(({ title, text }) => (
                  <Trecho key={title} className="flex gap-6 sm:gap-9">
                    <Parada className="mt-1" />
                    <div>
                      <h3 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h3>
                      <p className="mt-2 max-w-md text-lg leading-8 text-base-content/85">{text}</p>
                    </div>
                  </Trecho>
                ))}
              </Trechos>
            </Pista>
            <div className="-order-1 lg:order-none">
              <Titulo>Do convite ao primeiro treino</Titulo>
              <div className="mt-10 hidden lg:block">
                <div data-aproxima>
                  <Foto id="carrinho" tom="azura" revela className="aspect-[4/3] rounded-tl-[3rem] rounded-br-[3rem]" />
                </div>
              </div>
              <TextLink href="/recursos" variant="action" className="mt-5 min-h-11">
                Ver os recursos antes de criar conta
              </TextLink>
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
