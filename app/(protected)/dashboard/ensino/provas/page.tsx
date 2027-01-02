import { ExamListPage } from "@/features/ensino/components/ExamListPage";

export const metadata = { title: "Provas" };

export default async function Page({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  return <ExamListPage kind="prova" startOpen={!!(await searchParams).novo} />;
}
