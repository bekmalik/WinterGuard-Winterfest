"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import {ArrowRight, Check, Timer, Trophy, Zap, Snowflake, Flame, RotateCcw} from "lucide-react";
import {assign, badge, blackout, ceiling, code, fillRoutine, rank, score, type Pick} from "./challenge";
import { Feedback } from "./Feedback";
import { Seventh } from "./Seventh";

export type Translate = (en:string, ru:string, kk:string) => string;
const button="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-4 py-2 text-sm font-semibold hover:bg-navy-700 disabled:opacity-40";
const primary="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ice-300 px-4 py-2 font-semibold text-abyss hover:bg-ice-200";
const hint="text-sm leading-relaxed text-ink-muted";
const kicker="text-xs font-semibold uppercase tracking-widest text-ice-300";
const km=(metres:number)=>(metres/1000).toFixed(2);
function expired(deadline:number) {
  return deadline>0 && Date.now()>=deadline;
}

type Guided = {deadline:number; pick?:Pick; pilot:boolean; lang:string};
export function Challenge({t, next, guided}: { t:Translate; next:()=>void; guided?:Guided }) {
  const board = useMemo(()=>blackout(), []);
  const [plan,setPlan] = useState<Pick[]>(guided?.pick?[guided.pick]:[]);
  const [phase,setPhase] = useState<"intro"|"play"|"result">(guided?"play":"intro");
  const [deadline,setDeadline] = useState(guided?.deadline??0);
  const [stopped,setStopped] = useState(false);
  const [left,setLeft] = useState(60);
  const [routine,setRoutine] = useState(false);
  const [continuePlan,setContinuePlan]=useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const human=score(board,plan), machine=score(board,board.machine);
  const result=rank(human,machine);
  const limit=ceiling(board,plan);
  const released = plan.find(p=>ceiling(board,plan.filter(other=>other!==p))>limit);
  const isGuided=Boolean(guided);
  useEffect(()=>{
    if(isGuided) panel.current?.scrollIntoView({block:"start"});
  },[isGuided]);
  const start=(timed:boolean)=>{
    setPlan([]); setLeft(60); setRoutine(false); setContinuePlan(false);
    setDeadline(timed?Date.now()+60000:0);
    setPhase("play");
    panel.current?.scrollIntoView({block:"start"});
  };
  useEffect(()=>{
    if(phase!=="play" || !deadline) return;
    const tick=()=>{
      const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      setLeft(seconds);
      if(!seconds) {
        setPhase("result");
        if(panel.current?.offsetParent) panel.current.scrollIntoView({block:"start"});
      }
    };
    const id=window.setInterval(tick,200);
    document.addEventListener("visibilitychange",tick);
    return ()=>{window.clearInterval(id);document.removeEventListener("visibilitychange",tick)};
  },[deadline,phase]);
  const legend=[
    t("Cold exposure","Люди на морозе","Аязда қалғандар"),
    t("Cold, power or heat","Мороз, свет или тепло","Аяз, электр немесе жылу"),
    t("Routine heating only","Только несрочное отопление","Тек шұғыл емес жылу өтініштері"),
  ];
  const rules=t("Most urgent calls covered wins. Ties go to more total assignments, then fewer straight-line kilometres.",
    "Побеждает тот, кто охватит больше срочных заявок. При равенстве важны общий охват, затем меньшее расстояние по прямой.",
    "Ең көп шұғыл өтінішті қамтыған жеңеді. Тең болса, жалпы қамту, содан кейін қысқа түзу қашықтық есептеледі.");
  const urgentLabel=t("Urgent","Срочные","Шұғыл");
  const total=t("Assigned","Назначено","Бөлінді");
  const you=t("Your plan","Ваш план","Сіздің жоспарыңыз");
  const callName=(call:number)=>board.incidents[call].category==="power_outage"
    ? t("Power outage","Нет света","Электр жоқ")
    :board.incidents[call].category==="heating_outage"
      ? t("No heat","Нет тепла","Жылу жоқ"):legend[0];
  const roster=<div className="grid gap-2 sm:grid-cols-3">
    {legend.map((label,i)=><div className="rounded-xl border border-line-strong bg-navy-950 p-3" key={i}>
      <div className="mb-2 flex gap-1">{[0,1,2,3].map(n=>{
        const id=i+n*3;
        const assigned=plan.some(p=>p.crew===id);
        return <span key={n} className={"grow rounded-md p-1 text-center font-mono text-sm "+(assigned?"bg-ok-bg text-ok line-through":"bg-navy-700 text-ice-100")}>{badge(id)}</span>;
      })}</div>
      <p className={hint}>{label}</p></div>)}
  </div>;
  return <div ref={panel} className="scroll-mt-3 rounded-2xl border border-line-strong bg-navy-900 p-2.5 sm:p-6">
    {phase==="intro" && <div className="space-y-5">
      <div className="grid items-center gap-5 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className={kicker}>{t("Blackout · North district","Отключение света · Северный район","Электр үзілді · Солтүстік аудан")}</p>
          <h2 className="my-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t("Can you beat WinterGuard?","Сможете обойти WinterGuard?","WinterGuard жүйесін жеңе аласыз ба?")}</h2>
          <p className="mb-2 text-lg">{t("96 reports. 12 crews. Seven urgent calls.","96 заявок. 12 бригад. Семь срочных вызовов.","96 өтініш. 12 топ. Жеті шұғыл шақырту.")}</p>
          <p className={hint}>{rules}</p>
        </div>
        <div className="rounded-xl border border-line-strong bg-navy-950 p-4">
          <div className="mb-3 flex items-center justify-between text-sm"><span className="text-review">{urgentLabel} · 7</span><span className="font-mono text-ink-muted">96</span></div>
          <div className="grid grid-cols-12 gap-1.5" aria-hidden>{board.incidents.map((incident,i)=>
            <span key={i} className={"h-3 rounded-sm "+(incident.assessment?.priority==="urgent"?"bg-review shadow-[0_0_10px_#f6b94166]":"bg-navy-700")}/>)}</div>
        </div>
      </div>
      {roster}
      <p className={hint}>{t("Tap one crew per report. Tap again to undo. Only B crews can cover urgent utility calls. Reserve them carefully.",
      "Выберите одну бригаду на заявку. Повторное нажатие отменяет выбор. Только B подходят для срочных аварий со светом и отоплением.",
      "Әр өтінішке бір топ таңдаңыз. Қайта бассаңыз, таңдау жойылады. Электр мен жылуға қатысты шұғыл өтініштерді тек B топтары орындай алады.")}</p>
      <div className="flex flex-wrap gap-3"><button className={primary} onClick={()=>start(true)}><Timer size={18}/>{t("Start 60 seconds","Начать 60 секунд","60 секундты бастау")}</button>
      <button className={button} onClick={()=>start(false)}>{t("Practice without a timer","Тренировка без таймера","Уақытсыз жаттығу")}</button></div>
    </div>}
    {phase==="play" && <>
      <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line-strong bg-navy-900 py-2 text-xs sm:text-sm">
        <span role="timer" className={"inline-flex items-center gap-2 font-mono text-lg "+(left<=10?"text-review":"text-ice-200")}><Timer size={18}/>{deadline?left+" s":"∞"}</span>
        <span>{urgentLabel} <b className="text-review">{human.covered}/7</b></span>
        <span>{total} <b>{human.total}/12</b></span>
        <span className="font-mono">{km(human.metres)} km</span>
        <button className={primary} onClick={()=>{setPhase("result");panel.current?.scrollIntoView()}}>{t("Finish","Итог","Аяқтау")} <ArrowRight size={16}/></button>
        {guided?.pilot && <button className={button} onClick={()=>{setStopped(true);setPhase("result");panel.current?.scrollIntoView()}}>{t("Stop early","Прервать","Тоқтату")}</button>}
        {guided && !guided.pilot && <p role="status" className="w-full text-ice-200">
          {t("Reachable with these picks","Можно охватить с этим выбором","Осы таңдаумен қамтуға болады")} <b>{limit}/7</b>
          {released && <button className="ml-2 min-h-10 text-review underline" onClick={()=>{if(!expired(deadline))setPlan(assign(board,plan,released))}}>
            {t("Free","Освободить","Босату")} {badge(released.crew)} · {code(released.call)} → {limit+1}/7
          </button>}
        </p>}
      </div>
      <p className={hint}>{t("Choose a crew below. Distances in km. A handles cold, B handles all three types. V crews can only take routine heating calls.","Выберите бригаду. Расстояния в км. A — мороз, B — все три типа, V — только несрочное отопление.","Топты таңдаңыз. Қашықтық км. A — аяз, B — үш түрі де, V — тек шұғыл емес жылу өтініштері.")}</p>
      <div className="my-3 flex flex-wrap items-center gap-2">
        <button className={button} aria-pressed={routine} onClick={()=>setRoutine(!routine)}>{routine?t("Show urgent","К срочным","Шұғыл өтініштер"):t("View 89 routine calls","89 несрочных заявок","89 шұғыл емес өтініш")}</button>
        <button className={button+" text-ice-200"} disabled={human.total===12} onClick={()=>{if(!expired(deadline)) setPlan(fillRoutine(board,plan))}}>{t("Fill spare crews · routine only","Заполнить свободные · несрочные","Бос топтарға шұғыл емес өтініш беру")}</button>
        <button className={button} onClick={()=>{if(!expired(deadline)) setPlan([])}}><RotateCcw size={15}/>{t("Clear plan","Очистить план","Жоспарды тазалау")}</button>
      </div>
      <h3 className={kicker}>{routine?t("Routine calls","Несрочные заявки","Шұғыл емес өтініштер"):urgentLabel}</h3>
      <div className="mt-2 divide-y divide-line-strong">
        {(routine?board.order.slice(7):board.order.slice(0,7)).map(call=>{
          const Icon=board.incidents[call].category==="cold_exposure"?Snowflake:board.incidents[call].category==="power_outage"?Zap:Flame;
          const current=plan.find(p=>p.call===call);
          return <div key={call} className="grid scroll-mt-44 items-center gap-2 py-2 lg:grid-cols-[190px_1fr]">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-mono text-ink-muted">{code(call)}</span>
              <Icon className={routine?"text-ice-200":"text-review"} size={16}/>
              <span>{callName(call)}</span>{current&&<Check size={16} className="text-ok"/>}
            </div>
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">
              {board.choices[call].map(({crew,metres})=>{
                const taken=plan.some(p=>p.crew===crew && p.call!==call);
                return <button key={crew} disabled={taken} aria-pressed={crew===current?.crew}
                  aria-label={code(call)+" · "+badge(crew)+" · "+km(metres)+" km"}
                  onClick={()=>{if(!expired(deadline)) setPlan(assign(board,plan,{call,crew}))}}
                  className="min-h-12 touch-manipulation scroll-mt-44 rounded-md border border-line-strong bg-navy-950 px-1 py-1 text-center font-mono text-xs hover:border-ice-300 disabled:opacity-40 aria-pressed:border-ok aria-pressed:bg-ok-bg aria-pressed:text-ok sm:min-h-11">
                  <b>{badge(crew)}</b><span className="block">{km(metres)}</span>
                </button>;
              })}
            </div>
          </div>;
        })}
      </div>
    </>}
    {phase==="result" && <div className="space-y-4">
      <p className={kicker}>{left===0?t("Time is up","Время вышло","Уақыт аяқталды"):t("Round complete","Раунд завершён","Кезең аяқталды")}</p>
      <h2 role="status" className="flex items-center gap-3 text-2xl font-semibold"><Trophy className="shrink-0 text-review"/>{result>0?t("You beat WinterGuard","Вы обошли WinterGuard","Сіз WinterGuard жүйесін жеңдіңіз"):result===0?t("It's a tie","Ничья","Тең нәтиже"):t("WinterGuard wins this round","В этом раунде победил WinterGuard","Бұл жолы WinterGuard жеңді")}</h2>
      <div className="grid gap-3 sm:grid-cols-2">{[human,machine].map((s,i)=><div className="rounded-xl border border-line-strong bg-navy-950 p-4" key={i}>
        <b>{i?"WinterGuard":you}</b>
        <p className="my-2 text-review"><span className="text-3xl font-semibold">{s.covered} / 7</span> {urgentLabel}</p>
        <p>{total} · {s.total}/12 · {km(s.metres)} km</p>
      </div>)}</div>
      {guided?.pilot && <Feedback t={t} plan={plan} stopped={stopped} expired={left===0}/>}
      {guided && !guided.pilot && <div className="rounded-lg bg-navy-950 p-3 text-ice-100">
        <p>{t("Urgent calls still waiting","Ещё ждут помощи","Күтудегі шұғыл өтініштер")} · {board.order.slice(0,7).filter(i=>!plan.some(p=>p.call===i)).map(code).join(", ")}</p>
        <p className="mt-2 text-sm">{released ? t("One change lifts your coverage ceiling. Release","Чтобы увеличить возможный охват, освободите","Қамту шегін арттыру үшін мына топты босатыңыз")+ " "+badge(released.crew)+" · "+code(released.call)+" ("+limit+" → "+(limit+1)+")" :
          t("Maximum reachable with your assignments","Максимум при ваших назначениях","Осы жоспармен ең көбі")+" · "+limit+"/7"}</p>
      </div>}
      {!guided?.pilot && (continuePlan?<Seventh t={t} player={plan}/>:<button className={primary} onClick={()=>setContinuePlan(true)}>
        {t("The Seventh Call · continue your plan","Седьмая заявка · продолжить","Жетінші шақырту · жалғастыру")} <ArrowRight size={17}/></button>)}
      <p className={hint}>{rules}</p>
      <p>{t("Only four B crews can take the five urgent power and heating calls. Use A crews for cold exposure. WinterGuard also values wait and priority scores, so a shorter plan can beat it in this game.",
        "Для пяти срочных аварий со светом и отоплением есть лишь четыре бригады B. Для людей на морозе выбирайте A. WinterGuard также учитывает ожидание и баллы приоритета, поэтому в игре можно победить за счёт меньшего расстояния.",
        "Электр мен жылуға қатысты бес шұғыл өтінішке төрт B тобы ғана бар. Аязда қалғандарға A топтарын таңдаңыз. WinterGuard күту уақыты мен басымдық ұпайын да ескереді. Ойында қысқа қашықтықпен жеңуге болады.")}</p>
      <details><summary className="cursor-pointer text-ice-200">{t("Review urgent assignments","Сравнить срочные назначения","Шұғыл тапсырмаларды салыстыру")}</summary>
        <table className="mt-2 w-full text-left text-sm"><thead><tr><th>{urgentLabel}</th><th>{you}</th><th>WinterGuard</th></tr></thead>
        <tbody>{board.order.slice(0,7).map(call=><tr key={call} className="border-t border-line-strong"><td className="py-2">{code(call)} {callName(call)}</td>
        {[plan,board.machine].map((p,i)=>{const pick=p.find(v=>v.call===call);return <td key={i}>{pick?badge(pick.crew):"—"}</td>})}</tr>)}</tbody></table></details>
      <div className="flex flex-wrap gap-3"><button className={primary} onClick={()=>{if(guided)next();else {setPlan([]);setPhase("intro")}}}><RotateCcw size={16}/>{t("Play again","Ещё раз","Қайта ойнау")}</button>
        {guided?<a className={button} href={"/demo?step=3&lang="+guided.lang}>{t("Compare three strategies","Сравнить три стратегии","Үш тәсілді салыстыру")}<ArrowRight size={16}/></a>:
        <button className={button} onClick={next}>{t("Watch the storm","Карта бури","Боран картасы")}<ArrowRight size={16}/></button>}</div>
    </div>}
  </div>;
}
