"use client";

import {useState, useEffect} from "react";
import {ArrowRight, Pause, Play, RotateCcw, Snowflake, Zap, Flame, Wind, Truck, Construction} from "lucide-react";
import type {Translate} from "./Round";
import {lengthOf} from "./replay";

type Point = [number, number];
const direct: Point[] = [[80,236],[168,236],[168,180],[512,180],[512,110],[564,110]];
const detour: Point[] = [[80,236],[168,236],[168,288],[436,288],[436,180],[512,180],[512,110],[564,110]];
const events = [[80,236],[310,180],[432,72],[512,180],[564,110],[564,110]] as const;
const byHour = [Snowflake, Construction, Zap, Flame, Wind, Truck];
const pad=(hour:number) => String(hour+8).padStart(2,"0")+":00";
const duration=(path:Point[])=>Math.ceil(240*lengthOf(path)/lengthOf(detour));

function vehicle(path: Point[], ratio: number) {
  const lengths = path.slice(1).map(([x,y],i)=>Math.hypot(x-path[i][0],y-path[i][1]));
  let remaining = ratio * lengths.reduce((sum,n)=>sum+n,0);
  for(let i=0;i<lengths.length;i++) {
    const [x,y]=path[i], dx=path[i+1][0]-x, dy=path[i+1][1]-y;
    if(remaining<=lengths[i]) return "translate("+(x+dx*remaining/lengths[i])+" "+(y+dy*remaining/lengths[i])+") rotate("+Math.atan2(dy,dx)*180/Math.PI+")";
    remaining-=lengths[i];
  }
  return "translate(564 110)";
}

export function District({time, closed, backup, t}: {time:number; closed:boolean; backup:boolean; t:Translate}) {
  const outage=time>=2, heat=outage && time>=3 && !backup;
  const road=closed && time>=1;
  const path=road?detour:direct;
  const description=t("Fictional North district. The van travels east from the depot to the shelter.","Вымышленный Северный район. Машина движется с базы на восток к пункту обогрева.","Ойдан алынған Солтүстік аудан. Көлік базадан шығысқа, жылыту пунктіне барады.");
  return <svg viewBox="0 0 640 360" className="w-full" role="img" aria-label={description}>
    <defs>
      <pattern id="wg-block" width="64" height="54" patternUnits="userSpaceOnUse">
        <rect width="64" height="54" fill="#0f223c"/>
        <path d="M0 0H64V54" fill="none" stroke="#284461" strokeWidth="6"/>
        <path d="M9 10h29v11H20v20H9z M45 10h11v32H45z M26 30h12v11H26z" fill="#203b55" stroke="#395976" strokeWidth=".7"/>
        <path d="M9 10h29M45 10h11M26 30h12" stroke="#84a5be" strokeWidth="2"/>
      </pattern>
      <pattern id="wg-windows" width="64" height="54" patternUnits="userSpaceOnUse">
        <path d="M12 19h4m5 0h4m24 9h4M29 37h4" stroke="#fdd28a" strokeWidth="2"/>
      </pattern>
      <radialGradient id="wg-frost"><stop stopColor="#48bafa" stopOpacity=".28"/><stop offset="1" stopColor="#48bafa" stopOpacity="0"/></radialGradient>
    </defs>
    <rect width="640" height="360" fill="url(#wg-block)"/>
    <rect width="640" height="360" fill="url(#wg-windows)"/>
    <path d="M-5 78L40 96 128 56 198 85 286 35 390 45 450 20 500 50 590 16 650 46V-10H-5Z" fill="#1a314b"/>
    <path d="M-10 64L40 82 128 42 198 71 286 21 390 31 450 6 500 36 590 2 650 32" stroke="#81b5dc" fill="none" strokeWidth="3"/>
    {Array.from({length:25},(_,i)=><path key={i} d="M-6 0L0 -14 6 0H2V4H-2V0Z" transform={"translate("+(8+i*11)+" "+(44+(i*17)%36)+")"} fill="#567c94" stroke="#9bc2ce" strokeWidth=".8"/>)}
    <path d="M362 -15 Q298 43 322 98 T310 180 Q267 237 311 291 L405 380" fill="none" stroke="#658fa9" strokeWidth="43"/>
    <path d="M362 -15 Q298 43 322 98 T310 180 Q267 237 311 291 L405 380" fill="none" stroke="#0b3957" strokeWidth="36"/>
    <path d="M362 -15 Q298 43 322 98 T310 180 Q267 237 311 291 L405 380" fill="none" stroke="#4f91ad" strokeDasharray="14 16"/>
    {outage&&<rect x="356" y="0" width="284" height="265" fill="#020a19" opacity=".69"/>}
    {heat&&<circle cx="521" cy="148" r="115" fill="url(#wg-frost)"/>}
    {["M0 180H640 M0 288H640 M168 88V360 M80 236H168 M436 72V360 M512 53V288 M512 110H640"].map(d=><g key={d}>
      <path d={d} stroke="#52728e" strokeWidth="13" fill="none"/>
      <path d={d} stroke="#182b42" strokeWidth="10" fill="none"/>
      <path d={d} stroke="#8aa6be" strokeDasharray="6 8" fill="none"/>
    </g>)}
    <path d="M432 72H512V180 M512 110H564" stroke={outage?"#ffb249":"#96ceee"} strokeWidth="2" strokeDasharray="5 4" fill="none"/>
    <polyline points={path.map(p=>p.join(",")).join(" ")} fill="none" stroke="#3fd89a" strokeWidth="4" strokeLinejoin="round" strokeDasharray="8 4"/>
    {road&&<g stroke="#ff7069" strokeWidth="6" strokeLinecap="round"><path d="M281 180H339"/><path d="M300 170L320 190M320 170L300 190" stroke="#ffcbb1"/></g>}
    {([0,2,3,4] as const).map((n)=>{
      const [x,y]=events[n], Icon=byHour[n];
      const active=n===0 || (time>=n && (n===2 || !backup));
      const shade=n===0?"#7ccbff":active?"#ffc165":"#9cb7d4";
      return <g key={n} transform={"translate("+x+" "+y+")"}>
        {active && <circle r="24" fill={shade} opacity=".18"/>}
        <circle r="16" stroke={shade} strokeWidth="2" fill="#07101f"/>
        <Icon x="-10" y="-10" size="20" color={shade}/>
      </g>;
    })}
    <g fontSize="15" fontWeight="600" fill="#ecf7ff" stroke="#07101f" strokeWidth="4" paintOrder="stroke" textAnchor="middle">
      <text x="83" y="266">{t("Depot","База","База")}</text>
      <text x="310" y="151">{t("North bridge","Северный мост","Солтүстік көпір")}</text>
      <text x="414" y="46">{t("Power","Свет","Электр")}</text>
      <text x="553" y="79">{t("Shelter","Пункт обогрева","Жылу пункті")}</text>
      <text x="513" y="214">{t("Heating","Отопление","Жылу")}</text>
      <text x="313" y="319">{t("South bridge","Южный мост","Оңтүстік көпір")}</text>
    </g>
    {Array.from({length:110},(_,i)=><circle key={i} cx={(i*83+time*45)%640} cy={(i*97+time*80)%360}
      r={i%4===0?2:1.1} fill="#ebf6ff" opacity={0.25+(i%4)*.1}/>)}
    <g transform={vehicle(path,Math.min(1,Math.max(0,(time-1)*60/duration(path))))}>
      <circle r="21" fill="#35d8a8" opacity=".22"/>
      <rect x="-14" y="-8" width="28" height="16" rx="4" fill="#a3ffdd" stroke="#072732" strokeWidth="2"/>
      <rect x="4" y="-5" width="5" height="10" rx="1" fill="#144a49"/>
      <path d="M-9 0H0M-4.5 -4V4" stroke="#0d6d62" strokeWidth="3"/>
    </g>
  </svg>;
}

export function Storm({t,next}:{t:Translate;next:()=>void}) {
  const [time,setTime]=useState(0);
  const [play,setPlay]=useState(false);
  const [closed,setClosed]=useState(true);
  const [backup,setBackup]=useState(false);
  const hour=Math.floor(time);
  const minutes=duration(closed?detour:direct);
  const arrival=(9+Math.floor(minutes/60))+":"+String(minutes%60).padStart(2,"0");
  const stages=[
    t("Blizzard begins","Начало метели","Боран басталды"),
    closed?t("North bridge blocked","Северный мост закрыт","Солтүстік көпір жабық"):t("North bridge open","Северный мост открыт","Солтүстік көпір ашық"),
    t("District power failure","Район обесточен","Ауданда электр өшті"),
    backup?t("Backup heat online","Резервное тепло","Қосымша жылу іске қосылды"):t("Heating stops","Отопление отключилось","Жылу тоқтады"),
    backup?t("Shelter stays warm","Пункт обогрева в тепле","Пункт жылы"):t("Cold exposure reported","Люди на морозе","Адамдар аязда"),
    t("Crew at shelter","Бригада на месте","Топ пунктке жетті"),
  ];
  const notes=[
    t("A fictional crew is at the depot. Play the timeline or pick an hour.","Учебная бригада на базе. Запустите время или выберите час.","Оқу тобы базада. Уақытты бастаңыз немесе сағатты таңдаңыз."),
    closed?t("The crew takes the southern crossing.","Машина поедет через Южный мост.","Көлік оңтүстік көпірмен жүреді."):t("The crew can take the direct crossing.","Машина может ехать по прямой.","Көлік тура жолмен жүреді."),
    t("The east side goes dark. Will the heating hold?","Восточная часть района погасла. Сохранится ли тепло?","Шығыс бөлігі қараңғы. Жылу сақтала ма?"),
    backup?t("The shelter switches to its reserve supply.","Пункт обогрева переходит на резерв.","Пункт резервтік қуатқа көшті."):t("The first possible link appears between power and heat.","Появилась возможная связь аварий электричества и отопления.","Электр мен жылу апаттары байланысты болуы мүмкін."),
    backup?t("In this branch no cold exposure call arrives.","В этой версии заявки о людях на морозе нет.","Бұл нұсқада аяз туралы өтініш жоқ."):t("The coordinator now has two possible links to review.","Координатору нужно проверить две возможные связи.","Үйлестіруші екі ықтимал байланысты тексереді."),
    t("Toggle backup heat to see how the story changes at the same hour.","Переключите резервное отопление и сравните события в тот же час.","Қосымша жылуды ауыстырып, сол уақыттағы оқиғаларды салыстырыңыз."),
  ];
  const seek=(n:number)=>{setPlay(false); setTime(n)};
  const playing=play && time<5;
  useEffect(()=>{
    if(!playing) return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id=window.setInterval(()=>setTime(p=>Math.min(5,Math.round((p+(reduced?1:0.025))*1000)/1000)),reduced?3000:75);
    return ()=>window.clearInterval(id);
  },[playing]);
  return <div className="rounded-2xl border border-line-strong bg-navy-900 p-3 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold sm:text-2xl">{t("Five hours in North district","Пять часов в Северном районе","Солтүстік аудандағы бес сағат")}</h2>
      <span className="inline-flex items-center gap-2 font-mono text-ice-200"><Snowflake size={16}/>−22 °C · 48 km/h</span>
    </div>
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div className="min-w-0 overflow-hidden rounded-xl border border-line-strong bg-navy-950">
        <District time={time} t={t} closed={closed} backup={backup}/>
        <div className="flex flex-wrap items-center gap-3 p-3 text-sm">
          <button className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-ice-300 px-4 font-semibold text-abyss" onClick={()=>{
            if(time>=5) setTime(0);
            setPlay(!playing);
          }}>{playing?<Pause size={16}/>:<Play size={16}/>}{playing?t("Pause","Пауза","Кідірту"):t("Play storm","Запустить","Бастау")}</button>
          <input type="range" min="0" max="5" step="1" className="min-w-20 flex-1 accent-ice-300" aria-label={t("Storm hour","Час бури","Боран сағаты")} aria-valuetext={pad(hour)} value={hour} onChange={e=>seek(Number(e.target.value))}/>
          <button className="rounded-lg border border-line-strong p-3" aria-label={t("Rewind","В начало","Басына")} onClick={()=>seek(0)}><RotateCcw size={16}/></button>
        </div>
      </div>
      <div>
        <p className="mb-2 font-mono text-2xl text-ice-200">{pad(hour)}</p>
        <p className="mb-2 text-sm text-ok">{t("Simulated arrival","Прибытие по модели","Үлгі бойынша жету")} · {arrival} · {minutes} min</p>
        <p className="mb-4 min-h-12 text-sm text-ink-muted" aria-live="polite">{notes[hour]}</p>
        {stages.map((stage,i)=>{
          const Icon=byHour[i];
          return <button key={i} aria-pressed={i===hour} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1 text-left text-sm text-ink-muted hover:bg-navy-800 aria-pressed:bg-navy-700 aria-pressed:text-white" onClick={()=>seek(i)}>
            <span className="font-mono">{pad(i)}</span><Icon size={16} className={i<=hour?"shrink-0 text-ice-300":"shrink-0"}/>{stage}
          </button>;
        })}
      </div>
    </div>
    <div className="my-4 flex flex-wrap gap-4 text-sm font-medium">
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="size-5 accent-ice-300" checked={closed} onChange={e=>setClosed(e.target.checked)}/>{t("Close north bridge at 09:00","Закрыть мост в 09:00","Көпірді 09:00-де жабу")}</label>
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="size-5 accent-ice-300" checked={backup} onChange={e=>setBackup(e.target.checked)}/>{t("Backup heating","Резервное отопление","Қосымша жылу")}</label>
      <span className="self-center text-ice-200">{t("Possible links","Возможные связи","Ықтимал байланыстар")} · {backup?0:Math.min(2,Math.max(0,hour-2))}</span>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-strong pt-4">
      <p className="max-w-xl text-xs text-ink-muted">{t("Fictional exercise. The van leaves at 09:00. Travel time scales with the drawn route at a fixed speed.","Учения. Выезд в 09:00. Время зависит от длины пути на схеме при постоянной скорости.","Оқу сценарийі. Көлік 09:00-де шығады. Жылдамдық тұрақты, уақыт сызбадағы жол ұзындығына байланысты.")}</p>
      <button className="flex min-h-11 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm text-ice-200" onClick={next}>{t("Try the challenge","Перейти к игре","Сынақты бастау")}<ArrowRight size={16}/></button>
    </div>
  </div>;
}
