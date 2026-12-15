"use client";

import { useState } from "react";
import type { Translate } from "./Round";
import type { Pick } from "./challenge";

export function Feedback({t,plan,stopped,expired}: {t:Translate;plan:Pick[];stopped:boolean;expired:boolean}) {
  const [rating,setRating]=useState("");
  const [difficulty,setDifficulty]=useState("");
  const [copied,setCopied]=useState(false);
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
  const control="min-h-12 w-full rounded-lg border border-line-strong bg-navy-900 px-3 text-white";
  return <div className="space-y-3 rounded-xl border border-ice-300 bg-navy-950 p-4">
    <h3 className="font-semibold">{t("Optional feedback","Отзыв по желанию","Ерікті пікір")}</h3>
    <p className="text-sm text-ink-muted">{t("The code contains your picks, how you ended the round and both answers. Copy it to share with the person who invited you. Nothing is sent automatically.",
    "Код содержит ваши назначения, способ завершения и два ответа. Можно скопировать его для того, кто вас пригласил. Автоматической отправки нет.",
    "Кодқа таңдауларыңыз, ойынды аяқтау тәсілі және екі жауап кіреді. Қаласаңыз, көшіріп, шақырған адамға жіберіңіз. Автоматты түрде жіберілмейді.")}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>{t("Clarity · 1 low, 5 high","Понятность · от 1 до 5","Түсініктілік · 1 төмен, 5 жоғары")}
        <select className={control} value={rating} onChange={e=>{setRating(e.target.value);setCopied(false)}}><option value="">—</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select>
      </label>
      <label>{t("Hardest part","Что было сложнее","Ең қиын тұсы")}
        <select className={control} value={difficulty} onChange={e=>{setDifficulty(e.target.value);setCopied(false)}}><option value="">—</option>{issues.map((s,i)=><option key={i} value={i}>{s}</option>)}</select>
      </label>
    </div>
    {rating && difficulty && <div className="space-y-2">
      <input className={control+" font-mono text-sm"} aria-label={t("Result code","Код результата","Нәтиже коды")} value={value} readOnly onFocus={e=>e.target.select()}/>
      <button className="min-h-12 rounded-lg bg-ice-300 px-4 font-semibold text-abyss" onClick={async e=>{
        const input=e.currentTarget.previousElementSibling as HTMLInputElement;
        try {await navigator.clipboard.writeText(value);setCopied(true)} catch {input.focus();input.select()}
      }}>{copied?t("Copied","Скопировано","Көшірілді"):t("Copy result","Копировать результат","Нәтижені көшіру")}</button>
    </div>}
  </div>;
}
