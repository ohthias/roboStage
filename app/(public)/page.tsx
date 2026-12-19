import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ChapterNav } from "@/features/home/components/ChapterNav";
import HomeHero from "@/features/home/components/HomeHero";
import { NewsSection, type HomeNews } from "@/features/home/components/HomeSections";
import {
  BelongChapter,
  CompeteChapter,
  FaqSection,
  FinalCta,
  SeasonStrip,
  TrainChapter,
} from "@/features/home/components/HomeStory";
import { getLatestNews } from "@/features/institutional/lib/news";
import "@/features/home/components/home-story.css";

export default async function Page() {
  const news: HomeNews[] = await getLatestNews(3);

  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-tl-lg focus:rounded-br-lg focus:bg-base-content focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-base-100"
      >
        Pular para o conteúdo
      </a>
      <Navbar />
      <HomeHero scrollTarget="#treinar" />
      <SeasonStrip />
      <ChapterNav />
      <main id="conteudo" tabIndex={-1} className="overflow-x-clip bg-base-100 outline-none">
        <TrainChapter />
        <CompeteChapter />
        <BelongChapter />
        <NewsSection id="novidades" news={news} />
        <FaqSection />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
