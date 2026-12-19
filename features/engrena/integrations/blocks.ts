/**
 * Contrato de blocos do Engrena (navegador e servidor).
 *
 * Um bloco é a "foto atual" de um recurso, num formato único que qualquer
 * superfície consegue mostrar sem conhecer a ferramenta de origem:
 *  - os blocos conectados do editor (menu "/"), sempre atualizados;
 *  - o Bora! (apresentações, portfólios de engenharia, relatórios, painéis,
 *    coleções de evidências), que vai CONSUMIR estes blocos — o Engrena
 *    organiza e conecta, o Bora! compõe e comunica.
 *
 * Regras do contrato (versão em `BLOCK_CONTRACT_VERSION`):
 *  - só dados já autorizados para o espaço de quem pede (o servidor confere);
 *  - sem HTML: textos puros, números e links internos do painel;
 *  - campos novos são opcionais; mudar o sentido de um campo = nova versão.
 */

export const BLOCK_CONTRACT_VERSION = "1.0";

export type BlockField = { label: string; value: string };

export type EngrenaBlock = {
  version: typeof BLOCK_CONTRACT_VERSION;
  kind: string;
  id: string;
  title: string;
  /** Tipo legível ("Meta", "Registro de decisão"…). */
  label: string;
  href: string;
  /** Linha curta abaixo do título. */
  subtitle: string | null;
  status: string | null;
  updatedAt: string;
  /** Texto principal (descrição, decisão, objetivo…). */
  body: string | null;
  fields: BlockField[];
  progress: { done: number; total: number; label: string } | null;
  /** Lista curta (critérios, objetivos, alternativas, conclusões…). */
  items: Array<{ title: string; done?: boolean; href?: string; note?: string }>;
  /** Imagem pronta para exibir (URL temporária), quando o recurso é uma imagem. */
  image: string | null;
};
