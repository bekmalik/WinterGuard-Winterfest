import { Experience } from "@/components/demo/Experience";
export const metadata = { title: "Interactive demo" };
export default async function Demo({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; step?: string }>;
}) {
  const { lang, step } = await searchParams;
  return (
    <Experience
      language={lang === "kk" ? 2 : lang === "ru" ? 1 : 0}
      start={step === "3" ? 2 : step === "2" ? 1 : 0}
    />
  );
}
