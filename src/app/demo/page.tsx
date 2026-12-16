import { Experience } from "@/components/demo/Experience";
export const metadata = { title: "Interactive demo" };
export default async function Demo({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; step?: string; mode?: string }>;
}) {
  const { lang, step, mode } = await searchParams;
  return (
    <Experience
      mode={mode === "judge" || mode === "pilot" ? mode : undefined}
      language={lang === "kk" ? 2 : lang === "ru" ? 1 : lang === "en" ? 0 : undefined}
      start={step && /^[1-6]$/.test(step) ? Number(step) - 1 : 0}
    />
  );
}
