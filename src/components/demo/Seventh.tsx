"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";
import { badge, blackout, code, type Board, type Pick } from "./challenge";
import { bridges, position, reviewAt, site, snapshot, timeline } from "./replay";
import type { Translate } from "./Round";

const btn = "inline-flex items-center justify-center min-h-11 gap-2 rounded-lg border border-line-strong px-3 py-2 text-sm hover:bg-navy-700 disabled:opacity-50";
const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ice-300 px-4 py-2 font-semibold text-abyss hover:bg-ice-200";
const small = "text-sm text-ink-muted";
type Run = ReturnType<typeof timeline>;

function PlanMap({board,run,minute,confirmed,closed,name,t}:{
  board:Board;run:Run;minute:number;confirmed:boolean;closed:boolean;name:string;t:Translate;
}) {
  const {jobs,calls,arrived,wait,legs}=snapshot(board,run,minute,confirmed);
  const review=minute>=reviewAt;
  const preview=review&&!confirmed?run.proposal:[];
  const provisional=run.proposal[0];
  const green="#4be4ae", amber="#ffbd65", blue="#80d4ff";
  return <article className="min-w-0 overflow-hidden rounded-xl border border-line-strong bg-navy-950">
    <div className="flex items-center justify-between gap-2 p-3">
      <h3 className="font-semibold">{name}</h3>
      <span className="font-mono text-sm text-ice-200">{jobs.length}/7 {t("assigned","назначено","бөлінді")}</span>
    </div>
    <svg viewBox="0 0 464 252" className="block w-full bg-[#102640]" role="img" aria-label={name+" · "+t("Urgent calls and crew routes","Срочные заявки и маршруты","Шұғыл өтініштер мен бағыттар")}>
      {Array.from({length:77},(_,i)=><g key={i} transform={"translate("+(i%11*43)+" "+(Math.floor(i/11)*38)+")"}>
        <path d="M4 4h32v27H4Z" fill="#1e3852"/><path d="M8 8h22v6H15v11H8Z" fill="#304962"/>
        <path d="M8 8h15m-4 14h9" stroke={i%5?"#45607d":"#ad9560"} strokeWidth="2"/>
      </g>)}
      <path d="M224 -6Q259 35 230 88T229 177T235 258" stroke="#326287" strokeWidth="38" fill="none"/>
      <path d="M224 -6Q259 35 230 88T229 177T235 258" stroke="#0a4165" strokeWidth="30" fill="none"/>
      {bridges.map(y=><path key={y} d={"M0 "+y+"H464"} stroke="#7996af" strokeWidth="8"/>)}
      {bridges.map(y=><path key={y} d={"M0 "+y+"H464"} stroke="#162b42" strokeWidth="5"/>)}
      {[...jobs,...preview].map(l=><polyline key={l.call} points={l.path.map(p=>p.join(",")).join(" ")}
        fill="none" stroke={l.followUp?amber:blue} strokeWidth={l.followUp?3:2}
        opacity={minute>=l.arrival?.36:.88} strokeDasharray={l.followUp&&(!confirmed||minute<l.start)?"5 4":undefined}/>)}
      {closed&&<g transform="translate(240 58)"><circle r="12" fill="#aa413a" stroke="#ffd7b6"/><path d="M-5-5L5 5M5-5L-5 5" stroke="white" strokeWidth="3"/></g>}
      {calls.map(c=>{
        const [x,y]=site(board,c), l=jobs.find(a=>a.call===c);
        const color=!l?amber:l.arrival<=minute?green:blue;
        return <g key={c} transform={"translate("+x+" "+y+")"}>
          <rect x="-22" y="-13" width="44" height="26" rx="7" fill="#09192b" stroke={color} strokeWidth="2"/>
          <text y="5" textAnchor="middle" fontSize="15" fontWeight="bold" fill={color}>{code(c)}</text>
        </g>;
      })}
      {legs.filter(l=>l.start<=minute&&minute<l.arrival).map(l=>{
        const [x,y]=position(l,minute);
        return <g key={l.crew} transform={"translate("+x+" "+y+")"}><rect x="-9" y="-6" width="18" height="12" rx="3" fill={l.followUp?amber:"#fff"} stroke="#081b31" strokeWidth="2"/><path d="M3-4V4" stroke="#2a5475" strokeWidth="3"/></g>;
      })}
    </svg>
    <div className="space-y-2 p-3">
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <span><b className="text-ok">{arrived}/7</b> {t("reached","на месте","жетті")}</span>
        <span>{t("Total wait","Сумма ожидания","Жалпы күту")} <b className="font-mono">{wait} min</b></span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center font-mono text-xs">
        {calls.map(c=>{
          const l=jobs.find(v=>v.call===c);
          return <div key={c} className={"rounded bg-navy-800 py-1 "+(!l?"text-review":l.arrival<=minute?"text-ok":"text-ice-200")}>
            {code(c)}<br/>{l?"+"+l.arrival:"—"}
          </div>;
        })}
      </div>
      <p className={small}>{t("Initially waiting","Вначале без экипажа","Бастапқы кезек")} · {run.queue.map(code).join(", ")}</p>
      {review && provisional && <div className="rounded-lg border border-line-strong p-2 text-sm">
        <b className={confirmed?"text-ok":"text-review"}>{confirmed?t("Confirmed","Подтверждено","Расталды"):t("Proposed","Предложение","Ұсыныс")}</b>
        {run.proposal.map(l=><p className="flex flex-wrap justify-between gap-x-2 font-mono" key={l.call}><span>{badge(l.crew)} → {code(l.call)}</span><span>+{l.start} → +{l.arrival} min</span></p>)}
      </div>}
    </div>
  </article>;
}

export function Seventh({t,player}:{t:Translate;player?:Pick[]}) {
  const board=useMemo(()=>blackout(),[]);
  const [closed,setClosed]=useState(true);
  const [minute,setMinute]=useState(0);
  const [confirmed,setConfirmed]=useState(false);
  const [playing,setPlaying]=useState(false);
  const runs=useMemo(()=>[timeline(board,player??board.priority,closed),timeline(board,board.machine,closed)],[board,player,closed]);
  const end=Math.max(30,...runs.flatMap(r=>[...r.initial,...r.proposal].map(l=>l.arrival)));
  const limit=confirmed?end:reviewAt;
  const review=minute===reviewAt&&!confirmed;
  const active=playing&&minute<limit;
  useEffect(()=>{
    if(!active) return;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id=setInterval(()=>setMinute(m=>Math.min(limit,Math.round((m+(reduced?1:0.1))*10)/10)),reduced?500:44);
    return ()=>clearInterval(id);
  },[active,limit]);
  function reset() { setMinute(0); setConfirmed(false); setPlaying(false); }
  function seek(value:number) {setPlaying(false); setMinute(value);}
  const total=(i:number)=>snapshot(board,runs[i],minute,confirmed).wait;
  const difference=total(0)-total(1);
  return <div className="space-y-4 rounded-2xl border border-line-strong bg-navy-900 p-3 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-widest text-ice-300">{t("Blackout · 96 calls · 12 crews","Блэкаут · 96 заявок · 12 бригад","Жарық өшті · 96 өтініш · 12 топ")}</p>
        <h2 className="mt-1 text-2xl font-semibold">{t("The Seventh Call","Седьмая заявка","Жетінші шақырту")}</h2></div>
      <label className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm">
        <input type="checkbox" className="size-5 accent-ice-300" checked={closed} onChange={e=>{reset();setClosed(e.target.checked);}}/>
        {t("North bridge closed","Северный мост закрыт","Солтүстік көпір жабық")}</label>
    </div>
    <p className={small}>{t("Same blackout, two plans. At +15 min, review the calls still without a crew. Changing the bridge restarts both clocks.",
       "Одна авария, два плана. Через 15 минут проверьте заявки без бригады. Переключение моста обнулит оба таймера.",
       "Бір апат, екі жоспар. 15 минуттан соң топ бөлінбеген өтініштерді тексеріңіз. Көпірді ауыстырсаңыз, уақыт қайта басталады.")}</p>
    <div className="flex flex-wrap items-center gap-3">
      <b className="font-mono text-lg text-ice-200">+{Math.floor(minute)} min</b>
      <input type="range" className="min-w-24 flex-1 accent-ice-300" aria-label={t("Simulation minute","Минута сценария","Сценарий минуты")} min="0" max={limit} value={Math.floor(minute)} onChange={e=>seek(Number(e.target.value))}/>
      <button className={btn} onClick={reset}><RotateCcw size={16}/>{t("Reset","Сначала","Қайта")}</button>
      {!review&&minute<limit&&<button className={action} onClick={()=>setPlaying(!active)}>{active?<Pause size={16}/>:<Play size={16}/>}{active?t("Pause","Пауза","Кідірту"):t("Play both","Запустить оба","Екеуін бастау")}</button>}
      {!confirmed&&!review&&<button className={btn} onClick={()=>seek(reviewAt)}>{t("Jump to +15","К +15 мин","+15 мин өту")}</button>}
      {confirmed&&minute<end&&<button className={btn} onClick={()=>seek(end)}>{t("See outcome","Итог","Нәтиже")}</button>}
    </div>
    <div className="grid gap-3 md:grid-cols-2">{runs.map((run,i)=><PlanMap key={i} {...{board,run,minute,confirmed,closed,t}}
      name={i?"WinterGuard":player?t("Your plan","Ваш план","Сіздің жоспар"):t("Priority first","По приоритету","Басымдық ретімен")}/>)}</div>
    <p className="flex flex-wrap gap-x-4 text-xs">
      <span className="text-review">— {t("Unassigned","Без бригады","Топ жоқ")}</span><span className="text-ice-200">+ {t("Arrival minute","Минута прибытия","Келу минуты")}</span>
      <span className="text-ok">● {t("Reached","На месте","Жетті")}</span>
    </p>
    {review&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-navy-800 p-3">
      <p className="max-w-xl text-sm">{t("Clock paused. Review departure → arrival for each new trip. Busy crews finish their work first.",
        "Время остановлено. Проверьте выезд → прибытие. Занятые бригады сначала завершают работу.",
        "Уақыт тоқтады. Шығу → жету уақытын тексеріңіз. Әр топ алдымен өз жұмысын аяқтайды.")}</p>
      <button className={action} onClick={()=>{setConfirmed(true);setPlaying(true);}}><Check size={17}/>{t("Confirm both plans","Подтвердить оба плана","Екі жоспарды растау")}</button>
    </div>}
    {minute===end&&<div role="status" className="rounded-xl bg-navy-800 p-3"><b>{t("Total wait for seven calls","Ожидание семи заявок","Жеті өтініштің күту уақыты")} · {total(0)} / {total(1)} min</b>
      <p>{difference===0?t("Equal waiting time","Одинаковое ожидание","Күту уақыты тең"):difference>0?t("WinterGuard cuts total wait by ","WinterGuard сокращает ожидание на ","WinterGuard күту уақытын қысқартты · ")+difference+" min":t("WinterGuard adds ","WinterGuard увеличивает ожидание на ","WinterGuard күту уақытын ұзартты · ")+(-difference)+" min"}</p></div>}
    <details className={small}><summary className="cursor-pointer text-ice-200">{t("How this exercise works","Как устроен сценарий","Сценарий қалай жұмыс істейді")}</summary>
      <p className="mt-2">{t("Fictional streets. Each crew travels 20 map units per minute, rounded up to whole minutes, then works for 8 minutes. We add up the time each urgent call waits from the start until arrival. At +15 we propose the earliest eligible arrivals, keeping existing jobs. Nothing is dispatched.",
        "Учебные улицы. Скорость 20 единиц карты в минуту, путь округляется вверх до минуты, работа занимает 8 минут. Суммируем ожидание срочных заявок от старта до прибытия. На 15-й минуте предлагаем ближайшие по времени прибытия с учётом навыков и занятости. Реальных выездов нет.",
        "Оқу картасында топ минутына 20 бірлік жүріп, әр жерде 8 минут жұмыс істейді. Жол уақыты минутқа жоғары дөңгелектенеді. Жеті өтініштің басынан топ жеткенге дейінгі күту уақытын қосамыз. 15-минутта мамандығы мен бос уақытын ескеріп, ең ерте жететін топтарды ұсынамыз. Нақты топтар жіберілмейді.")}</p></details>
  </div>;
}
