"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Pause, Play, Snowflake, Zap } from "lucide-react";
import { District } from "./Storm";
import { Challenge, type Translate } from "./Round";
import { badge, blackout, code, firstChoice, type Pick } from "./challenge";

const primary = "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-ice-300 px-4 py-2 font-semibold text-abyss hover:bg-ice-200";
const secondary = "min-h-12 rounded-lg border border-line-strong px-4 py-2 text-sm text-ice-200 hover:bg-navy-700";
const eyebrow = "text-xs font-bold uppercase tracking-widest text-ice-200";
type Props = { mode: "judge" | "pilot"; t: Translate; lang: string };

export function Briefing({mode,t,lang}: Props) {
  const [index, reset] = useState(0);
  return <Session key={index} mode={mode} lang={lang} t={t} restart={() => {
    reset(index + 1);
    window.scrollTo(0,0);
  }}/>;
}

function Session({mode,t,lang,restart}: Props & {restart:()=>void}) {
  const [time,setTime] = useState(0);
  const [paused,setPaused] = useState(false);
  const [round,setRound] = useState<{deadline:number; pick?:Pick} | null>(null);
  const [choice,setChoice] = useState<number>();
  const options = useMemo(()=>firstChoice(blackout()),[]);
  const pilot = mode==="pilot";
  const active = !pilot && !paused && !round && time<5;
  useEffect(()=>{
    if(!active) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setInterval(()=>setTime(v=>Math.min(5,Math.round((v+(reduced?1:.05))*100)/100)),reduced?3000:150);
    return ()=>window.clearInterval(id);
  },[active]);
  const story=[
    t("Snow cuts visibility. Follow the van from the depot.","Метель. Следите за машиной у базы.","Боран басталды. Базадағы көлікті бақылаңыз."),
    t("North bridge closes. The van turns south.","Северный мост закрыт. Машина едет на юг.","Солтүстік көпір жабылды. Көлік оңтүстікке бет алды."),
    t("The east side loses power.","На востоке отключился свет.","Шығыста жарық өшті."),
    t("The heating fails. Who can fix it?","Отопление отключилось. Кто поможет?","Жылу тоқтады. Кім көмектесе алады?"),
    t("A cold exposure report arrives.","Пришла заявка о людях на морозе.","Аязда қалған адамдар туралы хабар түсті."),
    t("The van arrives. Now plan for the whole district.","Машина на месте. Составьте план для всего района.","Көлік жетті. Енді ауданға жоспар құрыңыз.")
  ];
  const intro=t("Fictional blackout · 96 reports · 12 crews","Учебное отключение · 96 заявок · 12 бригад","Оқу сценарийі · 96 өтініш · 12 топ");
  if(round) return <Challenge t={t} next={restart} guided={{...round,pilot,lang}}/>;
  if(pilot) return <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-line-strong bg-navy-900 p-5 sm:p-8">
    <p className={eyebrow}>{intro}</p>
    <h1 className="text-3xl font-semibold">{t("Try one round","Пробный раунд","Бір рет сынап көріңіз")}</h1>
    <p>{t("Cover as many of the seven urgent calls as you can in 60 seconds. Tap a crew to assign it, tap again to undo. Finish early or let the timer run out.",
      "За 60 секунд охватите как можно больше из семи срочных вызовов. Нажмите на бригаду для выбора или отмены. Завершите сами или дождитесь конца времени.",
      "60 секундта жеті шұғыл өтініштің мүмкіндігінше көбін қамтыңыз. Топты таңдаңыз, қайта бассаңыз таңдау жойылады. Ерте аяқтаңыз немесе уақыт біткенше ойнаңыз.")}</p>
    <p className="text-sm leading-relaxed text-ink-muted">{t(
      "Voluntary usability test for adults. You may stop at any time. No answers are sent automatically. Only share your first result if you agree to anonymous group statistics in the project. Do not send personal details.",
      "Добровольная проверка для взрослых. Можно остановиться в любой момент. Автоматической отправки нет. Поделитесь первым результатом, только если согласны на публикацию общей статистики без имён. Не сообщайте личные данные.",
      "Ересектерге арналған ерікті сынақ. Кез келген сәтте тоқтай аласыз. Жауаптар автоматты түрде жіберілмейді. Жобаға аты-жөнсіз жалпы статистика қосуға келіссеңіз ғана алғашқы нәтижеңізді бөлісіңіз. Жеке дерек жібермеңіз.")}</p>
    <button className={primary} onClick={()=>setRound({deadline:Date.now()+60000})}>{t("Start 60 seconds","Начать 60 секунд","60 секундты бастау")} <ArrowRight size={17}/></button>
  </div>;

  const hour=Math.floor(time);
  const selected=options.find(p=>p.crew===choice);
  const start=(timed:boolean)=>setRound({deadline:timed?Date.now()+60000:0,pick:selected && {call:selected.call,crew:selected.crew}});
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className={eyebrow}>{t("Judge mode · about 90 seconds","Для жюри · около 90 секунд","Қазыларға · шамамен 90 секунд")}</p>
      <p className="text-sm text-ink-muted">{intro}</p>
    </div>
    <div className="grid items-start gap-4 lg:grid-cols-[1.28fr_1fr]">
      <div className="min-w-0 overflow-hidden rounded-2xl border border-line-strong bg-navy-900">
        <div className="relative">
          <District t={t} time={time} closed backup={false}/>
          {selected && <div className="absolute left-2 top-2 rounded-lg border border-line-strong bg-navy-950/95 px-3 py-2 text-xs shadow-lg sm:left-4 sm:top-4">
            <div className="mb-1 flex items-center gap-2 text-ice-200">
              <b>{badge(selected.crew)}</b>
              <svg width="50" height="12" aria-hidden="true" key={selected.crew}>
                <path d="M0 6H48" stroke="currentColor" strokeDasharray="3 3"/>
                <circle cx="45" cy="6" r="4" fill="currentColor" className="motion-safe:animate-pulse"/>
              </svg>
              <Snowflake size={14}/>{code(selected.call)}
            </div>
            <div className="flex items-center gap-1.5">
              <Zap size={14} className="text-review"/>
              {[1,2,3,4,5].map(n=><i key={n} className={"h-3 w-4 rounded-sm motion-safe:transition-colors "+(n<=selected.limit-2?"bg-ok":"border border-dashed border-review")}/>)}
            </div>
          </div>}
        </div>
        <div className="space-y-3 p-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xl text-ice-200">{String(hour+8).padStart(2,"0")}:00</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-navy-700"><div className="h-full bg-ice-300" style={{width:time*20+"%"}}/></div>
            <button className={secondary} aria-label={active?t("Pause","Пауза","Кідірту"):t("Play","Запустить","Бастау")} onClick={()=>{if(time===5)setTime(0);setPaused(active)}}>{active?<Pause size={16}/>:<Play size={16}/>}</button>
          </div>
          <p className="min-h-12" aria-live="polite">{story[hour]}</p>
          <p className="text-xs text-ink-muted">{t("Scripted timeline. The map illustrates the storm. Distances in the exercise are straight lines.","Учебный сценарий. Карта иллюстрирует метель. В игре считаются расстояния по прямой.","Оқу сценарийі. Карта боранды бейнелейді. Ойында қашықтық түзу сызықпен есептеледі.")}</p>
        </div>
      </div>
      <div className="min-w-0 space-y-4 rounded-2xl border border-line-strong bg-navy-900 p-4 sm:p-6">
        <p className={eyebrow}>{t("First decision","Первое решение","Бірінші шешім")} · {code(options[0].call)}</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("Would you send the closest crew?","Отправите ближайшую бригаду?","Ең жақын топты жібересіз бе?")}</h1>
        <p className="text-sm leading-relaxed text-ink-muted">{t("Someone is out in the cold. Try both crews and see how your first choice affects the other six urgent calls.","На морозе остался человек. Сравните две бригады и узнайте, как выбор повлияет на шесть других срочных заявок.","Бір адам аязда қалды. Екі топты кезекпен таңдап, шешімнің қалған алты шұғыл өтінішке әсерін көріңіз.")}</p>
        <div className="grid grid-cols-2 gap-2">{options.map(p=>
          <button key={p.crew} aria-pressed={p.crew===choice} className="rounded-xl border border-line-strong bg-navy-950 p-3 text-left hover:border-ice-200 aria-pressed:border-ice-300 aria-pressed:bg-navy-700" onClick={()=>setChoice(p.crew)}>
            <b className="flex items-center gap-1 text-lg">{badge(p.crew)} <Snowflake size={16} className="text-ice-300"/>{p.crew%3===1&&<Zap size={16} className="text-review"/>}</b>
            <span className="font-mono">{(p.metres/1000).toFixed(2)} km</span>
          </button>)}</div>
        <div aria-live="polite" className="space-y-2 rounded-xl bg-navy-950 p-3">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {t("Maximum urgent coverage","Максимальный охват срочных","Шұғыл өтініштерді қамту шегі")} <b className="text-ice-200">{selected?.limit??"–"} / 7</b>
          </div>
          <div className="grid grid-cols-7 gap-1" aria-hidden>{Array.from({length:7},(_,i)=><span key={i} className={"h-4 rounded-sm motion-safe:transition-colors motion-safe:duration-500 "+(!selected?"bg-navy-700":i<selected.limit?"bg-ok":"border border-dashed border-review")}/>)}</div>
          <p className="text-sm text-ink-muted">{!selected?t("A handles cold exposure. B can also repair power and heating.","A помогает людям на морозе. B также чинит электросеть и отопление.","A аязда қалғандарға көмектеседі. B электр мен жылуды да жөндей алады."):selected.crew%3===1?
            t("Only three B crews remain for five urgent utility calls. Try A instead.","На пять срочных аварий осталось три бригады B. Попробуйте A.","Бес шұғыл апатқа үш B тобы қалды. A тобын байқап көріңіз."):
            t("All four B crews remain free for the five urgent utility calls. One still has to wait.","Все четыре B свободны для пяти срочных аварий. Одной заявке придётся ждать.","Бес шұғыл апатқа төрт B тобы да бос. Бір өтініш бәрібір күтеді.")}</p>
        </div>
        <div className="grid gap-2">
          <button className={primary} onClick={()=>start(true)}>{t("Plan the next 60 seconds","Начать раунд на 60 секунд","60 секундтық кезеңді бастау")} <ArrowRight size={17}/></button>
          <button className={secondary} onClick={()=>start(false)}>{t("Practice without a timer","Тренировка без таймера","Уақытсыз жаттығу")}</button>
          <a className="text-center text-sm text-ice-200 underline" href={"/demo?step=6&lang="+lang}>{t("The Seventh Call · compare live maps","Седьмая заявка · сравнить карты","Жетінші шақырту · карталарды салыстыру")}</a>
        </div>
      </div>
    </div>
  </div>;
}
