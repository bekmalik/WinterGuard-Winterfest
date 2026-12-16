"use client";
import { rememberLanguage, useLanguage } from "@/components/ui/language";
import Link from "next/link";
import { useState, useMemo } from "react";
import {
  ArrowRight,
  Radio,
  Users,
  ChartNoAxesCombined,
  RotateCcw,
  Check,
  WifiOff,
  Zap,
  House,
  Trophy,
  Map as MapIcon,
  Wind,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { WinterScene } from "./WinterScene";
import { Challenge } from "./Round";
import { Storm } from "./Storm";
import { Seventh } from "./Seventh";
import { Briefing } from "./Briefing";
import { compare, chain, review, samples, settings } from "./model";
import type { Category } from "@/contracts";

type T = (en: string, ru: string, kk: string) => string;
const cats: Record<Category, [string, string, string]> = {
  vehicle_stranded: ["Stranded vehicle", "Машина застряла", "Көлік батып қалды"],
  blocked_road: ["Blocked road", "Дорога перекрыта", "Жол жабық"],
  power_outage: ["Power outage", "Нет электричества", "Электр қуаты өшті"],
  heating_outage: ["Heating failure", "Нет отопления", "Жылу жоқ"],
  cold_exposure: ["Cold exposure", "Люди на морозе", "Адамдар аязда"],
  other: ["Other", "Другое", "Басқа"],
};
const card = "min-w-0 rounded-2xl border border-line-strong bg-navy-900 p-5 md:p-7";
const primary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-ice-300 px-5 py-2 font-semibold text-navy-950 transition hover:bg-ice-200 disabled:opacity-40";
const label = "text-xs font-semibold uppercase tracking-widest text-ice-300";
const muted = "text-sm leading-relaxed text-ink-muted";
const title = "text-2xl font-semibold tracking-tight sm:text-3xl";
const option =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line-strong px-3 py-2 text-sm text-ink-muted hover:text-white aria-pressed:border-ice-400 aria-pressed:bg-navy-800 aria-pressed:text-ice-200";
const codes = ["en", "ru", "kk"];
const flags = ["EN", "RU", "ҚАЗ"];

export function Experience({
  home = false,
  language,
  start = 0,
  mode,
}: {
  mode?: "judge" | "pilot";
  home?: boolean;
  language?: number;
  start?: number;
}) {
  const preferred = useLanguage();
  const [chosen, setLang] = useState<number | null>(null);
  const lang = chosen ?? language ?? codes.indexOf(preferred);
  const [tab, setTab] = useState(start);
  const [key, setKey] = useState(0);
  const t: T = (...strings) => strings[lang];
  const stages = [
    t("Report & respond", "От заявки до помощи", "Өтініш пен көмек"),
    t("Power failure", "Каскад аварий", "Апаттар тізбегі"),
    t("Compare teams", "Выбор бригад", "Топтарды салыстыру"),
    t("60s challenge", "Игра на 60 с", "60 с сынақ"),
    t("Storm map", "Карта бури", "Боран картасы"),
    t("The Seventh Call","Седьмая заявка","Жетінші шақырту"),
  ];
  const choose = t("Try interactive demo", "Начать демонстрацию", "Демоны бастау");
  const langLink = lang ? "?lang=" + codes[lang] : "";
  return (
    <div lang={codes[lang]} className="min-h-dvh bg-navy-950">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-3 sm:gap-6">
          <div
            className="flex rounded-lg border border-line-strong p-1"
            aria-label={t("Language", "Язык", "Тіл")}
          >
            {flags.map((f, i) => (
              <button
                key={f}
                className="min-h-10 min-w-10 rounded-md px-2 py-1 text-xs font-semibold text-ink-muted aria-pressed:bg-navy-700 aria-pressed:text-white"
                aria-pressed={lang === i}
                onClick={() => {
                  setLang(i);
                  rememberLanguage(i === 1 ? "ru" : i === 2 ? "kk" : "en");
                }}
              >
                {f}
              </button>
            ))}
          </div>
          <Link href="/signin" className="text-sm text-ice-200 hover:underline">
            {t("Sign in", "Войти", "Кіру")}
          </Link>
        </div>
      </header>
      <main className="ops-grid border-y border-line">
        <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-8">
          {mode ? <Briefing mode={mode} t={t} lang={codes[lang]} /> : <>
          {home ? (
            <div className="grid items-center gap-9 lg:grid-cols-2 lg:py-10">
              <div>
                <p className={label}>Hackstead · Winterfest 2026</p>
                <h1 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">
                  {t("A winter storm.", "Метель.", "Боран.")}
                  <br />
                  <span className="text-ice-300">
                    {t("Who gets help first?", "Кому помочь первым?", "Кімге алдымен көмектесеміз?")}
                  </span>
                </h1>
                <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-muted">
                  {t(
                    "A bridge closes. The power fails. You have 12 crews and 96 reports. Can you cover all seven urgent calls?",
                    "Мост закрыт. Электричества нет. У вас 12 бригад и 96 заявок. Хватит ли людей на все семь срочных вызовов?",
                    "Көпір жабылды. Жарық өшті. 96 өтінішке 12 топ бар. Жеті шұғыл шақыртуға да көмек жібере аласыз ба?",
                  )}
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link href={"/demo?mode=judge&lang=" + codes[lang]} className={primary}>
                    <Trophy size={17}/>{t("Judge mode · 90 seconds","Для жюри · 90 секунд","Қазыларға · 90 секунд")}
                  </Link>
                  <Link href={"/demo" + langLink} className={option + " min-h-12"}>
                    {choose}
                    <ArrowRight size={18} />
                  </Link>
                  <Link href={"/watch" + langLink} className={option + " min-h-12"}>
                    {t("Watch film", "Смотреть видео", "Бейнені көру")} · 3:00
                  </Link>
                </div>
                <p className={muted + " mt-3"}>
                  {t(
                    "No password · Fictional data · Untimed option",
                    "Без пароля · Учебные данные · Можно без таймера",
                    "Құпиясөзсіз · Оқу деректері · Уақытсыз режим бар",
                  )}
                </p>
              </div>
              <div className="overflow-hidden rounded-2xl border border-line-strong bg-navy-900">
                <WinterScene />
                <div className="flex flex-wrap justify-between gap-3 p-5 text-sm">
                  <span className="flex items-center gap-2">
                    <Radio className="text-ice-300" size={17} />
                    {t(
                      "North district exercise",
                      "Учения в северном районе",
                      "Солтүстік аудандағы оқу-жаттығу",
                    )}
                  </span>
                  <span className="font-mono text-ice-200">−18 °C</span>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h1 className="flex items-center gap-2 text-sm font-semibold text-ice-200">
                  <span className="size-2 rounded-full bg-ice-300" />
                  {t(
                    "Interactive demo · Synthetic data",
                    "Демонстрация · Учебные данные",
                    "Демо · Оқу деректері",
                  )}
                </h1>
                <button
                  className="flex items-center gap-2 text-sm text-ink-muted hover:text-white"
                  onClick={() => {
                    setKey(key + 1);
                    setTab(0);
                  }}
                >
                  <RotateCcw size={14} />
                  {t("Reset demo", "Сбросить", "Қайта бастау")}
                </button>
              </div>
            </>
          )}
          <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {stages.map((stage, i) => {
              const Icon = [Users, Zap, ChartNoAxesCombined, Trophy, MapIcon, Radio][i];
              const content = (
                <>
                  <Icon size={18} />
                  <span>
                    {i + 1} · {stage}
                  </span>
                </>
              );
              return home ? (
                <Link
                  key={i}
                  href={"/demo?lang=" + codes[lang] + "&step=" + (i + 1)}
                  className={option + " bg-navy-900 sm:py-5"}
                >
                  {content}
                </Link>
              ) : (
                <button
                  key={i}
                  className={option + " bg-navy-900"}
                  aria-pressed={tab === i}
                  onClick={() => setTab(i)}
                >
                  {content}
                </button>
              );
            })}
          </nav>
          {!home && (
            <div key={key} className="mt-5">
              <section hidden={tab !== 0}>
                <Response t={t} lang={lang} next={() => setTab(1)} />
              </section>
              <section hidden={tab !== 1}>
                <Cascade t={t} next={() => setTab(2)} />
              </section>
              <section hidden={tab !== 2}>
                <Planner t={t} />
              </section>
              <section hidden={tab !== 3}>
                <Challenge t={t} next={() => setTab(4)} />
              </section>
              {tab === 4 && <Storm t={t} next={() => setTab(3)} />}
              {tab === 5 && <Seventh t={t} />}
            </div>
          )}
          </>}
        </div>
      </main>
      <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-xs text-ink-muted">
        <span>
          {t(
            "Training prototype only. No emergency service receives these reports.",
            "Учебный прототип. Заявки не поступают в экстренные службы.",
            "Оқу прототипі. Өтініштер жедел қызметтерге жіберілмейді.",
          )}
        </span>
        <Link href="/command" className="text-ice-300 hover:underline">
          {t("Team workspace · Sign in", "Рабочий кабинет · Вход", "Топ кабинеті · Кіру")} →
        </Link>
      </footer>
    </div>
  );
}

function NextStep({ go, text }: { go: () => void; text: string }) {
  return (
    <button className={primary + " mt-5"} onClick={go}>
      {text}
      <ArrowRight size={17} />
    </button>
  );
}

function Response({ t, lang, next }: { t: T; lang: number; next: () => void }) {
  const [custom, setCustom] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [offline, setOffline] = useState(false);
  const [hours, setHours] = useState(2);
  const [checked, setChecked] = useState(false);
  const message = custom ?? samples[lang];
  const { parsed, assessment, base, teams } = useMemo(() => review(message, hours), [message, hours]);
  const roles = [
    t("Citizen", "Житель", "Тұрғын"),
    t("Coordinator", "Координатор", "Үйлестіруші"),
    t("Responder", "Исполнитель", "Орындаушы"),
  ];
  const states = [
    t("Review the report", "Проверьте заявку", "Өтінішті тексеріңіз"),
    t("Not sent · offline", "Не отправлено · нет сети", "Желі жоқ · жіберілмеді"),
    t("Review priority", "Проверьте приоритет", "Басымдықты тексеріңіз"),
    t("Crew assigned", "Бригада назначена", "Топ тағайындалды"),
    t("Task accepted", "Задача принята", "Тапсырма қабылданды"),
    t("On scene", "На месте", "Оқиға орнында"),
    t("Resolved · citizen updated", "Закрыто · житель уведомлён", "Аяқталды · тұрғынға хабар берілді"),
  ];
  const actions = [
    t("Send demo report", "Отправить учебную заявку", "Оқу өтінішін жіберу"),
    t("Reconnect & deliver", "Восстановить связь", "Қайта қосып, жіберу"),
    t("Confirm crew", "Назначить бригаду", "Топты растау"),
    t("Accept task", "Принять задачу", "Тапсырманы қабылдау"),
    t("Start on scene", "Начать на месте", "Жұмысты бастау"),
    t("Mark resolved", "Завершить", "Аяқтау"),
  ];
  const role = step <= 1 || step === 6 ? 0 : step === 2 ? 1 : 2;
  const people = parsed.peopleCount ?? "—";
  const injury =
    parsed.injured === null ? "—" : parsed.injured ? t("Yes", "Да", "Иә") : t("No", "Нет", "Жоқ");
  const team = teams[0]?.name.split(" ").pop();
  const valid = !!team && !parsed.clarify?.length && message.trim().length >= 5;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_1fr]">
      <div className={card}>
        <p className={label}>{roles[role]} · WG-014</p>
        <h2 key={step} className={title + " wg-appear mt-2"} aria-live="polite">
          {states[step]}
        </h2>
        {step === 0 ? (
          <>
            <label className={muted + " mt-4 block"}>
              {t(
                "Edit this fictional example. Local rules suggest facts as you type.",
                "Измените вымышленный пример. Правила на устройстве выделяют факты.",
                "Ойдан алынған мысалды өзгертіңіз. Құрылғыдағы ережелер деректерді анықтайды.",
              )}
              <textarea
                className="mt-2 block w-full resize-none rounded-lg border border-line-strong bg-navy-950 p-3 text-base text-ink"
                rows={2}
                maxLength={500}
                value={message}
                onChange={(e) => {
                  setCustom(e.target.value);
                  setChecked(false);
                }}
              />
            </label>
            <button
              className="text-xs text-ice-300 underline"
              onClick={() => {
                setCustom(null);
                setChecked(false);
              }}
            >
              {t("Restore example", "Вернуть пример", "Мысалды қалпына келтіру")}
            </button>
          </>
        ) : (
          <p className="my-4 wrap-anywhere rounded-lg bg-navy-950 p-3">{message}</p>
        )}
        <dl className="my-5 grid grid-cols-3 gap-2 text-sm">
          {[
            [t("Type", "Тип", "Түрі"), t(...cats[parsed.category])],
            [t("People", "Людей", "Адам саны"), people],
            [t("Injuries", "Травмы", "Жарақат"), injury],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className={muted}>{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {step === 0 && (
          <>
            {!valid ? (
              <p className="mb-3 text-sm text-review">
                {parsed.clarify?.includes("peopleCount") ? t(
                  "The headcount is unclear. Enter one confirmed number or remove the estimate to leave it unknown.",
                  "Число людей неясно. Введите одно подтверждённое число или уберите оценку, чтобы оставить поле пустым.",
                  "Адам саны белгісіз. Расталған бір санды енгізіңіз немесе болжамды санды алып тастаңыз.",
                ) : t(
                  "Check the incident type and any conflicting facts, or restore the example.",
                  "Опишите одно понятное событие или верните пример.",
                  "Бір оқиғаны нақты сипаттаңыз немесе мысалды қалпына келтіріңіз.",
                )}
              </p>
            ) : null}
            <label className="flex items-center gap-3 text-sm">
              <input
                className="size-4"
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
              />
              {t(
                "I confirm the facts and location at North Bridge.",
                "Подтверждаю данные и место у Северного моста.",
                "Деректерді және Солтүстік көпір маңындағы орынды растаймын.",
              )}
            </label>
            <button className={option + " my-4"} aria-pressed={offline} onClick={() => setOffline(!offline)}>
              <WifiOff size={16} />
              {t("Simulate signal loss", "Имитировать потерю сети", "Байланыс үзілуін көрсету")}{" "}
              {offline && <Check size={15} />}
            </button>
          </>
        )}
        {step === 1 && (
          <p className="mb-4 text-review">
            {t(
              "One item waiting in this tab. No coordinator has received it.",
              "Одна заявка ждёт в этой вкладке. Координатор ещё не получил её.",
              "Бұл қойындыда бір өтініш күтіп тұр. Үйлестіруші оны әлі алған жоқ.",
            )}
          </p>
        )}
        {step >= 2 && step < 6 && (
          <p className="mb-4 rounded-lg bg-navy-800 p-3 text-sm text-ice-200">
            {t("Eligible professional crew", "Подходящая профессиональная бригада", "Сәйкес кәсіби топ")} · 0
            {team} · {t("North Bridge", "Северный мост", "Солтүстік көпір")}
          </p>
        )}
        {step < 6 ? (
          <button
            className={primary + " w-full"}
            disabled={step === 0 && (!checked || !valid)}
            onClick={() => {
              if (step === 0) setCustom(message);
              setStep(step === 0 && !offline ? 2 : step + 1);
            }}
          >
            {actions[step]}
            <ArrowRight size={17} />
          </button>
        ) : (
          <>
            <p className="text-ok">
              {t(
                "The coordinator confirmed the assignment. The crew closed the report.",
                "Назначение подтвердил координатор. Бригада закрыла заявку.",
                "Үйлестіруші топты растады. Топ өтінішті жапты.",
              )}
            </p>
            <NextStep
              go={next}
              text={t("Explore a blackout", "Изучить отключение света", "Қуаттың өшуін зерттеу")}
            />
          </>
        )}
      </div>
      <div className={card}>
        <div className="mb-4 flex flex-wrap gap-3 text-sm">
          {roles.map((name, i) => (
            <span key={i} className={i === role ? "font-semibold text-ice-200" : "text-ink-muted"}>
              {i + 1}. {name}
            </span>
          ))}
        </div>
        {step < 2 ? (
          <div className="overflow-hidden rounded-xl">
            <WinterScene />
          </div>
        ) : (
          <>
            <p className={label}>{t("Review priority", "Приоритет проверки", "Тексеру басымдығы")}</p>
            <div className="mt-2 flex items-end justify-between">
              <strong className="text-5xl text-ice-200">
                {assessment.score}
                <span className="text-lg text-ink-muted"> / 100</span>
              </strong>
              <span className="text-sm">−18 °C · 44 {t("km/h", "км/ч", "км/сағ")}</span>
            </div>
            <div className="my-4 h-2 rounded-lg bg-navy-700">
              <div
                className="h-full rounded-lg bg-ice-300 transition-all"
                style={{ width: assessment.score + "%" }}
              />
            </div>
            <p className={muted}>
              {t("Incident and reported facts", "Событие и факты", "Оқиға мен деректер")} +{base} ·{" "}
              {t("Weather", "Погода", "Ауа райы")} +20 · {t("Wait", "Ожидание", "Күту")} +{hours * 3}
            </p>
            <label className="my-4 block text-sm">
              {t("Wait", "Ожидание", "Күту")} · {hours} {t("h", "ч", "сағ")}
              <input
                disabled={step !== 2}
                type="range"
                min={0}
                max={5}
                value={hours}
                onChange={(e) => setHours(+e.target.value)}
                className="mt-3 w-full accent-ice-300"
              />
            </label>
            <p className={muted}>
              {t(
                "Training rules help a person review cases. This score has no medical meaning.",
                "Учебные правила помогают выбрать порядок проверки. Баллы не имеют медицинского значения.",
                "Ережелер тексеру ретін таңдауға көмектеседі. Ұпайдың медициналық мәні жоқ.",
              )}
            </p>
          </>
        )}
        <p className="mt-5 border-t border-line pt-4 text-sm text-ink-muted">
          {t(
            "Each action switches roles. This exercise stays in this tab and resets on reload.",
            "Роли меняются после действий. Учения идут в этой вкладке и сбрасываются при перезагрузке.",
            "Әр әрекет рөлді ауыстырады. Жаттығу осы қойындыда өтеді және бет жаңарса өшеді.",
          )}
        </p>
      </div>
    </div>
  );
}

function Cascade({ t, next }: { t: T; next: () => void }) {
  const [outage, setOutage] = useState(false);
  const [hours, setHours] = useState(0);
  const { incidents, links } = chain(hours, outage);
  const stages = [
    t("Power outage", "Сбой электросети", "Қуат өшті"),
    t("Heating failure", "Нет отопления", "Жылу жоқ"),
    t("Cold exposure", "Люди на морозе", "Адамдар аязда"),
  ];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className={card}>
        <p className={label}>−22 °C · {t("North district", "Северный район", "Солтүстік аудан")}</p>
        <h2 className={title + " my-3"}>
          {t("One outage, three reports", "Одна авария, три заявки", "Бір апат, үш өтініш")}
        </h2>
        <div className="my-4 overflow-hidden rounded-xl">
          <WinterScene outage={outage} />
        </div>
        <button
          className={primary + " w-full"}
          onClick={() => {
            setOutage(!outage);
            setHours(0);
          }}
        >
          <Zap size={16} />
          {outage
            ? t("Reset district", "Сбросить сценарий", "Ауданды қалпына келтіру")
            : t("Cut power", "Отключить электричество", "Электр қуатын өшіру")}
        </button>
      </div>
      <div className={card}>
        <p className={label}>{t("Time since outage", "Время с аварии", "Апаттан кейінгі уақыт")}</p>
        <div className="mt-3 flex gap-2">
          {[0, 1, 3, 8].map((h) => (
            <button
              key={h}
              className={option + " flex-1 disabled:opacity-40"}
              disabled={!outage}
              aria-pressed={outage && hours === h}
              onClick={() => setHours(h)}
            >
              +{h} {t("h", "ч", "сағ")}
            </button>
          ))}
        </div>
        <ol className="my-5 space-y-2">
          {stages.map((s, i) => {
            const Icon = [Zap, House, Wind][i];
            const incident = incidents[i];
            return (
              <li
                key={i}
                className={
                  "flex items-center gap-3 rounded-xl border p-4 " +
                  (incident ? "wg-appear border-ice-400 bg-navy-800" : "border-line text-ink-faint")
                }
              >
                <Icon size={18} />
                <span className="flex-1">{s}</span>
                <strong>{incident ? incident.riskScore + " / 100" : "—"}</strong>
              </li>
            );
          })}
        </ol>
        <p className="font-semibold text-ice-200" aria-live="polite">
          {t("Suggested links", "Возможные связи", "Ықтимал байланыстар")} · {links.length}
        </p>
        <p className={muted + " mt-1"}>
          {t(
            "Advance time to reveal reports. Scores show review priority. Nearby events in sequence can suggest a link. Only a coordinator can confirm it.",
            "Продвигайте время, чтобы увидеть заявки. Баллы показывают приоритет проверки. Соседние события могут быть связаны. Связь подтверждает координатор.",
            "Уақытты өзгертіп өтініштерді көріңіз. Ұпай тексеру басымдығын көрсетеді. Жақын оқиғалар арасындағы байланысты үйлестіруші растайды.",
          )}
        </p>
        <NextStep go={next} text={t("Compare plans", "Сравнить планы", "Жоспарларды салыстыру")} />
      </div>
    </div>
  );
}

function Planner({ t }: { t: T }) {
  const [count, setCount] = useState(36);
  const [hours, setHours] = useState(12);
  const [scenario, setScenario] = useState<(typeof settings)[number]>("blizzard");
  const names = {
    blizzard: t("Blizzard", "Метель", "Боран"),
    blackout: t("Blackout", "Отключение света", "Электр қуатының үзілуі"),
    highway: t("Highway", "Трасса", "Тасжол"),
    heating: t("Heating failure", "Нет отопления", "Жылу жоқ"),
    stranded: t("Stranded vehicles", "Застрявшие машины", "Қарда қалған көліктер"),
    town: t("Town", "Город", "Қала"),
  };
  const { incidents, recommended, nearest, priority } = useMemo(
    () => compare(hours, count, scenario), [hours, count, scenario],
  );
  const urgent = incidents.filter((i) => i.assessment?.priority === "urgent").length;
  const policies = [
    t("Nearest pair first", "По расстоянию", "Қашықтық бойынша"),
    t("Priority first", "По приоритету", "Басымдық бойынша"),
    "WinterGuard",
  ];
  const preset = (name: "blackout" | "blizzard") => {
    setScenario(name);
    setHours(12);
    setCount(name === "blackout" ? 12 : 36);
  };
  const signed = (n: number, precision = 0) => (n > 0 ? "+" : "") + n.toFixed(precision);
  return (
    <div className={card}>
      <div className="grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className={label}>{names[scenario]} · 96 {t("reports", "заявок", "өтініш")}</p>
          <h2 className={title + " my-2"}>
            {t(
              "Which plan covers more urgent cases?",
              "Как охватить больше срочных заявок?",
              "Қай жоспар көбірек шұғыл өтінішті қамтиды?",
            )}
          </h2>
          <p className={muted}>
            {t(
              "All three plans use the same crews and eligibility rules. What if the nearest team is the only one qualified for another call?",
              "У всех трёх планов одинаковые бригады и ограничения. Что, если только ближайшая бригада может выполнить другую заявку?",
              "Үш жоспарда да топтар мен талаптар бірдей. Басқа өтінішті тек ең жақын топ орындай алса ше?",
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={option} onClick={() => preset("blizzard")}>{names.blizzard} · 36</button>
            <button className={option} onClick={() => preset("blackout")}>
              <Zap size={15} />{names.blackout} · 12
            </button>
          </div>
        </div>
        <div className="grid gap-4 rounded-xl bg-navy-950 p-4 text-sm">
          <label className="flex flex-wrap items-center justify-between gap-2">
            {t("Scenario", "Сценарий", "Сценарий")}
            <select className="max-w-full rounded-lg border border-line-strong bg-navy-800 p-2"
              value={scenario} onChange={(e) => setScenario(settings[e.target.selectedIndex])}>
              {settings.map(s => <option key={s} value={s}>{names[s]}</option>)}
            </select>
          </label>
          {(
            [
              [t("Teams", "Бригады", "Топтар"), count, 3, 48, 3, setCount],
              [t("Hours elapsed", "Часов прошло", "Өткен сағат"), hours, 0, 48, 1, setHours],
            ] as const
          ).map(([name, v, min, max, step, change]) => (
            <label key={name}>
              {name} <b className="float-right text-ice-200">{v}</b>
              <input
                className="mt-2 block w-full accent-ice-300"
                type="range"
                min={min}
                max={max}
                step={step}
                value={v}
                onChange={(e) => change(+e.target.value)}
              />
            </label>
          ))}
        </div>
      </div>
      <div className="my-5 grid gap-3 md:grid-cols-3">
        {[nearest, priority, recommended].map((plan, i) => {
          const selected = new Set(plan.pairs.map((p) => p.incidentId));
          return (
            <article key={i} className={"rounded-xl border p-4 " + (i === 2 ? "border-ice-400 bg-navy-800" : "border-line-strong")}>
              <h3 className="font-semibold">{policies[i]}</h3>
              <p className={muted + " mt-1 md:min-h-16"}>
                {[
                  t("Pick the closest available pair, then repeat.", "Выбираем ближайшую доступную пару и повторяем.", "Ең жақын бос жұпты таңдап, қайталаймыз."),
                  t("Take the highest priority report and give it the nearest eligible crew.", "Для самой приоритетной заявки берём ближайшую подходящую бригаду.", "Басымдығы ең жоғары өтінішке ең жақын жарамды топты береміз."),
                  t("Weigh priority, waiting time and distance across all pairs together.", "Сразу для всех пар учитываем приоритет, ожидание и расстояние.", "Барлық жұптың басымдығын, күту уақытын және қашықтығын бірге ескереміз."),
                ][i]}
              </p>
              <p className="my-3 text-sm">
                <b className="mr-2 text-3xl text-ice-200">
                  {plan.urgentCovered} / {urgent}
                </b>
                {t("urgent covered", "срочных охвачено", "шұғыл өтініш қамтылды")}
              </p>
              <div aria-hidden className="mb-3 grid grid-cols-12 gap-1">
                {incidents.map((r) => (
                  <span
                    key={r.id}
                    className={
                      "h-3 rounded-sm " +
                      (selected.has(r.id)
                        ? r.assessment?.priority === "urgent"
                          ? "bg-ok"
                          : "bg-ice-300"
                        : r.assessment?.priority === "urgent"
                          ? "border border-review"
                          : "bg-navy-700")
                    }
                  />
                ))}
              </div>
              <p className={muted}>
                {plan.covered} / 96 · {plan.knownDistanceKm.toFixed(2)}{" "}
                {t("km in straight lines", "км по прямой", "км түзу сызықпен")}
              </p>
            </article>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-ink-muted">
        {[
          t("Covered", "Охвачено", "Қамтылды"),
          t("Urgent covered", "Срочная охвачена", "Шұғыл қамтылды"),
          t("Urgent waiting", "Срочная ждёт", "Шұғыл күтуде"),
          t("Waiting", "Ожидает", "Күтуде"),
        ].map((s, i) => (
          <span key={i} className="flex items-center gap-2">
            <span
              className={
                "size-3 rounded-sm " + ["bg-ice-300", "bg-ok", "border border-review", "bg-navy-700"][i]
              }
            />
            {s}
          </span>
        ))}
      </div>
      <div className="my-4 rounded-xl bg-navy-950 px-4 py-3 text-sm" aria-live="polite" aria-atomic="true">
        {[nearest, priority].map((plan, i) => (
          <p key={i} className="flex flex-wrap justify-between gap-1 py-1">
            <span>WinterGuard {t("vs", "и", "және")} «{policies[i]}»</span>
            <strong className="text-ice-200 tabular-nums">
              {signed(recommended.urgentCovered - plan.urgentCovered)} {t("urgent covered", "срочных охвачено", "шұғыл өтініш қамтылды")}
              {" · "}{signed(recommended.knownDistanceKm - plan.knownDistanceKm, 2)} {t("km", "км", "км")}
            </strong>
          </p>
        ))}
      </div>
      {scenario === "blackout" && count === 12 && hours === 12 && (
        <p className="mb-3 border-l-2 border-ice-300 pl-3 text-sm leading-relaxed">
          {t(
            "Five urgent power or heating reports compete for four qualified crews. Two more reports concern cold exposure. A different crew type can handle both, freeing all four specialists. One urgent report still waits.",
            "На пять срочных заявок по электричеству и отоплению есть четыре подходящие бригады. Ещё две заявки о людях на морозе могут взять другие бригады. Так все четыре специалиста остаются для аварий, но одна срочная заявка всё ещё ждёт.",
            "Электр мен жылуға қатысты бес шұғыл өтінішке төрт топ қана жарайды. Аязда қалғандар туралы тағы екі өтінішті басқа топтар қабылдай алады. Осылайша төрт топ та апаттарға барады. Бір шұғыл өтініш әлі кезекте.",
          )}
        </p>
      )}
      <p className={muted}>
        {t(
          "WinterGuard weighs priority, waiting time and distance across all eligible pairs. Each block represents one simulated report. Results depend on this scenario and do not predict real response times.",
          "WinterGuard учитывает приоритет, ожидание и расстояние для всех допустимых пар. Один блок обозначает одну учебную заявку. Результат зависит от сценария и не предсказывает реальное время прибытия.",
          "WinterGuard әр жұптың басымдығын, күту уақытын және қашықтығын ескереді. Әр ұяшық бір оқу өтінішін білдіреді. Нәтиже сценарийге тәуелді, нақты келу уақытын болжамайды.",
        )}
      </p>
      <a className="mt-3 inline-flex text-sm text-ice-300 underline underline-offset-4" href="/plans.csv" download>
        {t("Download all 36 test runs", "Скачать все 36 результатов", "36 сынақ нәтижесін жүктеу")} · CSV
      </a>
      <section className="mt-6 rounded-xl border border-line-strong bg-navy-950 p-4">
        <h3 className="text-lg font-semibold">{t("Across 1,000 synthetic storms", "1000 учебных сценариев", "1000 оқу сценарийі")}</h3>
        <p className="mt-3 text-ice-200">{t("All urgent calls assigned in 327 of 990 storms with urgent reports, versus 262 for priority first. That’s 65 more scenarios (+24.8% relative).",
          "Из 990 сценариев со срочными заявками все срочные получили бригаду в 327 случаях против 262 по приоритету. Разница 65 сценариев (+24,8% относительно 262).",
          "Шұғыл өтініші бар 990 сценарийдің 327-сінде барлық шұғыл өтінішке топ бөлінді. Басымдық әдісінде 262. Айырма 65 сценарий (+24,8%).")}</p>
        <p className={muted}>{t("How often did WinterGuard cover more urgent calls? Each run changes weather, reports and available crews.",
          "Как часто WinterGuard охватывал больше срочных заявок? В каждом испытании менялись погода, заявки и доступные бригады.",
          "WinterGuard қанша рет көбірек шұғыл өтініш қамтыды? Әр сынақта ауа райы, өтініштер мен бос топтар өзгерді.")}</p>
        {[947,191].map((wins,i)=><div className="mt-4" key={i}>
          <div className="flex flex-wrap justify-between gap-2 text-sm"><b>{policies[i]}</b>
            <span>{wins} {t("more","лучше","артық")} · {1000-wins} {t("tied","ничьих","тең")} · 0 {t("fewer","хуже","кем")}</span></div>
          <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-navy-700"><div className="h-full bg-ice-300" style={{width:wins/10+"%"}}/></div>
        </div>)}
        <p className={muted+" mt-4"}>{t("In 129 runs the matched crews travelled farther in straight lines than priority first. These are simulations, not travel forecasts.",
          "В 129 случаях расстояние по прямой было больше, чем при выборе по приоритету. Реальное время поездки неизвестно.",
          "129 сынақта түзу қашықтық басымдық әдісінен ұзын болды. Нақты жол уақыты белгісіз.")}</p>
        <a className="mt-2 inline-block text-sm text-ice-300 underline" href="/trials.csv" download>{t("Download 1,000 runs","Скачать 1000 испытаний","1000 сынақты жүктеу")} · CSV</a>
      </section>
    </div>
  );
}
