import { ExamListPage } from "@/features/ensino/components/ExamListPage";

export const metadata = { title: "Simulados" };

export default async function Page({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  return <ExamListPage kind="simulado" startOpen={!!(await searchParams).novo} />;
}
