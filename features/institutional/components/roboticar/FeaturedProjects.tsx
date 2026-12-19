import { Reveal, TiltCard, cn } from "@/components/stage";
import { initiatives, type Initiative } from "@/features/institutional/lib/roboticar";
import { CATEGORY, ProjectCover, ProjectFooter, RegionTag } from "./ProjectParts";

/**
 * "Feito no Brasil": os projetos em destaque (featured), em vitrine.
 * O primeiro ganha o card grande; os outros dois ficam empilhados ao lado.
 * Cada card é um link para o site do projeto (abre em nova aba).
 */
export function FeaturedProjects() {
  const featured = initiatives.filter((i) => i.featured);
  if (featured.length === 0) return null;
  const [main, ...rest] = featured;

  return (
    <ul className="grid gap-6 lg:grid-cols-12">
      <li className="min-w-0 lg:col-span-7">
        <Reveal effect="pop" className="h-full">
          <TiltCard max={4} className="h-full">
            <ProjectFeatureCard project={main} big />
          </TiltCard>
        </Reveal>
      </li>
      <li className="grid min-w-0 gap-6 lg:col-span-5">
        {rest.slice(0, 2).map((p, i) => (
          <Reveal key={p.name} delay={80 + i * 80} className="h-full">
            <TiltCard max={4} className="h-full">
              <ProjectFeatureCard project={p} />
            </TiltCard>
          </Reveal>
        ))}
      </li>
    </ul>
  );
}

function ProjectFeatureCard({ project, big = false }: { project: Initiative; big?: boolean }) {
  const cat = CATEGORY[project.category];
  return (
    <a
      href={project.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "stage-paper group relative flex h-full overflow-hidden rounded-tl-[1.75rem] rounded-br-[1.75rem] border border-base-300 bg-base-100 transition-[box-shadow,border-color] duration-300 hover:border-base-content/40 hover:shadow-[8px_8px_0_0_var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary",
        big ? "flex-col" : "flex-col sm:flex-row",
      )}
    >
      <ProjectCover project={project} size={big ? "lg" : "md"} className={big ? "aspect-[16/8]" : "aspect-video sm:aspect-auto sm:w-2/5 sm:shrink-0"} />

      <div className={cn("flex min-w-0 flex-1 flex-col gap-2", big ? "p-6 sm:p-8" : "p-5")}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("stage-label", cat.text)}>{project.category}</span>
          <RegionTag region={project.region} />
        </div>
        <h3 className={cn("font-black leading-tight tracking-tight", big ? "stage-display text-3xl sm:text-4xl" : "text-xl")}>
          {project.name}
          <span className="sr-only"> (abre em nova aba)</span>
        </h3>
        <p className="text-sm font-semibold text-base-content/70">{project.by}</p>
        <p className={cn("flex-1 leading-7 text-base-content/70", big ? "text-base" : "line-clamp-3 text-sm leading-6")}>{project.description}</p>
        <div className="pt-3">
          <ProjectFooter url={project.url} />
        </div>
      </div>
    </a>
  );
}
