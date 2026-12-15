"use client";

import { useRef, useState } from "react";
import type { Translate } from "./Round";
import type { Pick } from "./challenge";

export function Feedback({t,plan,stopped,expired}: {t:Translate;plan:Pick[];stopped:boolean;expired:boolean}) {
  const [rating,setRating]=useState("");
  const [difficulty,setDifficulty]=useState("");
  const [consent,setConsent]=useState(false);
  const [status,setStatus]=useState<"idle"|"sending"|"sent"|"failed"|"closed"|"previous">("idle");
  const id = useRef("");
  const frozen = status!=="idle";
  const issues=[
    t("Nothing","Всё понятно","Барлығы түсінікті"),
    t("Time limit","Время","Уақыт"),
    t("Crew skills","Навыки бригад","Топтардың міндеті"),
    t("Controls","Управление","Басқару"),
    t("Scoring","Подсчёт","Ұпай есебі"),
    t("Other","Другое","Басқа")
  ];
  const picks=plan.map(p=>p.call.toString(36)+"."+p.crew.toString(36)).join(",");
  const value=["WG1",stopped?"stop":expired?"timer":"finish",rating,difficulty,picks||"-"].join("/");
  async function submit() {
    if(!consent || !rating || !difficulty || (status!=="idle" && status!=="failed")) return;
    setStatus("sending");
    const key="wg.pilot.first-v1";
    try {
      const previous=localStorage.getItem(key);
      if(previous==="sent"){setStatus("previous");return}
      id.current ||= previous || crypto.randomUUID();
      localStorage.setItem(key,id.current);
    } catch {
      id.current ||= crypto.randomUUID();
    }
    try {
      const res=await fetch("/api/pilot",{
        method:"POST", credentials:"omit", referrerPolicy:"strict-origin",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({code:value,consent:true,requestId:id.current}),
        signal:AbortSignal.timeout(20000),
      });
      if(res.status===410){setStatus("closed");return}
      if(!res.ok || !(await res.json()).received) throw Error("Not confirmed");
      try {localStorage.setItem(key,"sent")} catch {}
      setStatus("sent");
    } catch {setStatus("failed")}
  }
  const control="min-h-12 w-full rounded-lg border border-line-strong bg-navy-900 px-3 text-white";
  return <div className="space-y-3 rounded-xl border border-ice-300 bg-navy-950 p-4">
    <h3 className="font-semibold">{t("Optional feedback","Отзыв по желанию","Ерікті пікір")}</h3>
    <p className="text-sm text-ink-muted">{t(
      "Only send your first attempt. The code includes your picks, how the round ended and both answers. We keep the score, ending and answers privately. A random receipt helps prevent repeat entries. No name or email is requested.",
      "Отправьте только первую попытку. Код включает назначения, способ завершения и два ответа. Баллы, способ завершения и ответы хранятся в закрытом хранилище. Случайный номер помогает исключить повторы. Имя и почта не нужны.",
      "Тек алғашқы нәтижеңізді жіберіңіз. Кодта таңдау, аяқтау тәсілі және екі жауап бар. Ұпай, аяқтау тәсілі мен жауаптар жабық қорда сақталады. Кездейсоқ нөмір қайталауды азайтады. Аты-жөн мен email сұралмайды.")}</p>
    <fieldset disabled={frozen} className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label>{t("Clarity · 1 low, 5 high","Понятность · от 1 до 5","Түсініктілік · 1 төмен, 5 жоғары")}
        <select className={control} value={rating} onChange={e=>{setRating(e.target.value);setConsent(false)}}><option value="">—</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select>
      </label>
      <label>{t("Hardest part","Что было сложнее","Ең қиын тұсы")}
        <select className={control} value={difficulty} onChange={e=>{setDifficulty(e.target.value);setConsent(false)}}><option value="">—</option>{issues.map((s,i)=><option key={i} value={i}>{s}</option>)}</select>
      </label>
    </fieldset>
    {rating && difficulty && <div className="space-y-2">
      <input className={control+" font-mono text-sm"} aria-label={t("Result code","Код результата","Нәтиже коды")} value={value} readOnly onFocus={e=>e.target.select()}/>
      <label className="flex min-h-12 items-center gap-3 py-2 text-sm leading-relaxed">
        <input className="size-5 shrink-0 accent-ice-300" type="checkbox" checked={consent} disabled={frozen} onChange={e=>setConsent(e.target.checked)}/>
        {t("I am 18 or older. This is my first round. I agree to share this result and allow group statistics on Devpost.",
        "Мне есть 18 лет. Это мой первый раунд. Разрешаю отправить результат и опубликовать общую статистику на Devpost.",
        "Мен 18 жасқа толдым. Бұл менің алғашқы ойыным. Нәтижені жіберуге және Devpost-та жалпы статистиканы жариялауға келісемін.")}
      </label>
      {(status==="idle" || status==="failed" || status==="sending") &&
        <button className="min-h-12 rounded-lg bg-ice-300 px-4 font-semibold text-abyss disabled:opacity-50" disabled={!consent || status==="sending"} onClick={submit}>
          {status==="failed"?t("Retry","Повторить","Қайталау"):status==="sending"?t("Sending…","Отправка…","Жіберілуде…"):t("Send result","Отправить результат","Нәтижені жіберу")}
        </button>}
      <p role="status" className="text-sm text-ice-200">
        {status==="sent" && t("Received. Thank you!","Получено. Спасибо!","Қабылданды. Рақмет!")}
        {status==="previous" && t("This browser already sent a result.","Из этого браузера уже отправляли результат.","Бұл браузерден нәтиже жіберілген.")}
        {status==="failed" && t("Delivery unconfirmed. Check your connection and retry.","Доставка не подтверждена. Проверьте сеть и повторите.","Жеткізілгені расталмады. Желіні тексеріп, қайталаңыз.")}
        {status==="closed" && t("The feedback period is over.","Сбор ответов завершён.","Жауап жинау аяқталды.")}
      </p>
    </div>}
  </div>;
}
