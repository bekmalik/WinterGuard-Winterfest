import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

export const metadata = { title: "Film · WinterGuard" };

export default async function Watch({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const locale = lang === "kk" || lang === "ru" ? lang : "en";
  const t = (en: string, ru: string, kk: string) => ({ en, ru, kk })[locale];
  return (
    <main lang={locale} className="mx-auto max-w-6xl px-4 py-6">
      <nav className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/">
          <Logo />
        </Link>
        <Link
          className="rounded-lg bg-ice-300 px-4 py-2 font-semibold text-navy-950"
          href={"/demo?lang=" + locale}
        >
          {t("Try interactive demo", "Открыть демо", "Демоны ашу")} →
        </Link>
      </nav>
      <video
        className="aspect-video w-full rounded-2xl border border-line-strong bg-navy-900"
        controls
        playsInline
        preload="metadata"
        poster="/film/cover.jpg"
        src="/film/WinterGuard.mp4"
      >
        <track default kind="captions" srcLang="en" label="English" src="/film/WinterGuard.en.vtt" />
      </video>
      <h1 className="mt-5 text-2xl font-semibold">
        {t(
          "A winter storm. Who gets help first?",
          "Метель. Кому помочь первым?",
          "Боран. Кімге алдымен көмектесеміз?",
        )}
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        3:00 ·{" "}
        {t(
          "Synthetic English narration and English captions · Fictional exercise",
          "Синтезированная озвучка и субтитры на английском · Учебный сценарий",
          "Ағылшын тіліндегі синтезделген дауыс пен субтитрлер · Оқу сценарийі",
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-6 text-sm text-ice-200 underline">
        <a href="/film/WinterGuard.mp4" download>
          {t("Download video", "Скачать видео", "Бейнені жүктеу")}
        </a>
        <a href="https://github.com/bekmalik/WinterGuard-Winterfest">GitHub</a>
      </div>
    </main>
  );
}
