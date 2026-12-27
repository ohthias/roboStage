import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import HomeHero from "@/features/home/components/HomeHero";
import { NewsSection, type HomeNews } from "@/features/home/components/HomeSections";
import {
  BelongChapter,
  CompetitionsChapter,
  FaqSection,
  FinalCta,
  LearnChapter,
  LiveChapter,
  SeasonStrip,
  TrainChapter,
} from "@/features/home/components/HomeStory";
import { getLatestNews } from "@/features/institutional/lib/news";
import "@/features/home/components/home-story.css";

// A lista de próximos eventos depende da data: refaz a página de hora em hora.
export const revalidate = 3600;

export default async function Page() {
  const news: HomeNews[] = await getLatestNews(3);

  return (
    <>
      <Navbar />
      <HomeHero />
      <SeasonStrip />
      <main id="conteudo" tabIndex={-1} className="overflow-x-clip bg-base-100 outline-none">
        <CompetitionsChapter />
        <LiveChapter />
        <TrainChapter />
        <LearnChapter />
        <BelongChapter />
        <NewsSection id="novidades" news={news} />
        <FaqSection />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
