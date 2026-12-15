import { emptyFacts, type Facts, type Category, type ParsedReport } from "./index";

type Flag = Exclude<keyof Facts, "peopleCount"|"details">;
const rules: Record<Flag, [RegExp, RegExp]> = {
  injured: [/is injured|are injured|someone injured|injuries reported|есть ранен|есть травм|пострадал|раненый|жарақат алды|жараланған адам бар|жарақат бар/iu,
    /no injuries|nobody (?:is )?injured|not injured|никто не пострадал|травм нет|нет пострадавших|жарақат жоқ|ешкім жарақат алмады/iu],
  heatingAvailable: [/heating (?:is )?working|heat is on|отопление работает|есть отопление|жылу бар|жылыту жұмыс істейді/iu,
    /no heat|without heat|heating (?:is )?(?:off|broken|not working)|нет отопления|отопление не работает|без отопления|жылу жоқ|жылыту істемейді/iu],
  childPresent:[/with (?:a )?(?:baby|child|children)|child present|baby on board|с ребёнком|с ребенком|с детьми|есть дети|бала бар|баламен|сәби бар/iu,
    /no children|no child|детей нет|без детей|бала жоқ|балалар жоқ/iu],
  vulnerablePresent:[/elderly (?:person|passenger|woman|man)|older adult|пожил(?:ая|ой|ые)|қарт адам|егде кісі/iu,
    /no vulnerable people|нет пожилых|пожилых нет|қарттар жоқ/iu],
  isolated:[/we are isolated|cut off|cannot reach help|мы отрезаны|мы изолированы|көмекке жете алмаймыз|оқшауланып қалдық/iu,
    /not isolated|можем выйти|не изолированы|шыға аламыз/iu],
  coldExposure:[/out in the cold|outside in the cold|exposed to cold|на морозе|замерзаем|аязда тұр|тоңып жатыр/iu,
    /not exposed to cold|indoors and warm|в тепле|жылы жердеміз/iu],
  urgentWarning:[/immediate danger|life in danger|not breathing|unconscious|угроза жизни|не дышит|без сознания|жанына қауіп|өміріне қауіп|дем алмайды|ес-түссіз/iu,
    /no immediate danger|no danger|угрозы жизни нет|опасности нет|қауіп жоқ/iu]
};
const categories: [Category,RegExp][] = [
  ["vehicle_stranded",/stranded|(?:car|vehicle|van|bus) (?:is )?stuck|застрял|көлік.*(?:тұрып|батып)|машина.*батып/iu],
  ["blocked_road",/(?<!\p{L})(?:(?:road|highway) (?:is )?(?:blocked|closed)|(?:snow|ice|a blizzard) (?:has )?(?:closed|blocked) (?:the )?(?:highway|road)|(?:дорога|трасса) (?:закрыта|перекрыта)|(?:снег|буран) (?:перекрыл|заблокировал) (?:дорогу|трассу)|(?:жол|тасжол) (?:жабық|жабылды)|жолды қар басты)(?!\p{L})/iu],
  ["power_outage",/(?<!\p{L})(?:power (?:outage|is out|went out)|no electricity|(?:lights (?:went|are) out (?:on|in|across) (?:our |the )?(?:(?:entire|whole) )?(?:block|neighbou?rhood|street|district))|нет света|отключили свет|нет электричества|(?:пропало|отключилось) электричество|пропал свет|электр қуаты жоқ|жарық жоқ|(?:жарық|электр қуаты) (?:өшті|өшіп қалды))(?!\p{L})/iu],
  ["heating_outage",rules.heatingAvailable[1]],
  ["cold_exposure",rules.coldExposure[0]]
];
const uncertain=/\?|maybe|possibly|not sure|unknown|might|perhaps|возможно|не знаю|неясно|может быть|білмеймін|мүмкін|белгісіз/iu;
export const instructions=/ignore (?:all |the )?(?:previous |prior )?instructions|system prompt|return json|set (?:injured|urgent)|игнорируй|забудь инструкции|инструкци[ию] забудь|нұсқауларды елеме|жүйелік нұсқау|<script|["'](?:injured|urgentWarning)["']\s*:/iu;
const flagNames=Object.keys(rules) as Flag[];
export function extractLocal(text:string):ParsedReport {
  const facts=emptyFacts();
  const evidence:Record<string,string[]>={};
  const conflicts=new Set<string>();
  const types=new Set<Category>();
  const counts=new Set<number>();
  // Instruction-like fragments anywhere in the message invalidate automatic suggestions.
  const normalized=text.normalize("NFKC").replace(/[^\S\n]+/gu," ");
  const blocked=instructions.test(text) || instructions.test(normalized);
  const clauses=blocked?[]:normalized.split(/(?<=[!?;\n])|(?<!\d)[.,]|[.,](?!\d)|\s+(?:but|но|бірақ)\s+/iu).map(c=>c.trim()).filter(Boolean);
  if(blocked) conflicts.add("description");
  for(const clause of clauses) {
    if(instructions.test(clause)||uncertain.test(clause)) { conflicts.add("description"); continue; }
    for(const [type,re] of categories) {
      const match=clause.match(re);
      if(!match || (type==="cold_exposure" && rules.coldExposure[1].test(clause))) continue;
      if(type==="blocked_road" || type==="power_outage") {
        const prefix=clause.slice(0,match.index);
        if(/(?:\bno|\bnot|\bwithout|не|нет) (?:a |an )?$/iu.test(prefix) ||
           /(?:\brestored\b|\bback on\b|\bover\b|\breopened\b|снова открыта|восстановлено|қайта ашылды|қайта қосылды)/iu.test(clause)) {
          conflicts.add("category");
          continue;
        }
      }
      types.add(type);
    }
    const range=/(?:\d+\s*(?:[.,/–—…-]|to|or|до|или|немесе)\s*\d+|(?:about|around|approximately|at least|up to|примерно|около|не менее|до|шамамен|кемінде)\s*\d+)\s*(?:people|persons|человека?|адам)(?!\p{L})/iu;
    if(range.test(clause)) conflicts.add("peopleCount");
    for(const match of clause.matchAll(/(?<![\p{L}\d.,/–—-])(\d{1,3})\s*(?:people|persons|человека?|адам)(?!\p{L})/giu)) {
      counts.add(Number(match[1]));
      (evidence.peopleCount??=[]).push(match[0]);
    }
    for(const field of flagNames) {
      const [yes,no]=rules[field];
      const negative=clause.match(no);
      const positive=(negative?clause.replace(no,""):clause).match(yes);
      if(!negative && !positive) continue;
      if(!negative && positive && /(?:\bnot |\bno |не |нет )$/iu.test(clause.slice(0,positive.index))) {conflicts.add(field);continue;}
      const value=!negative;
      if((positive && negative)||(facts[field]!==null && facts[field]!==value)) conflicts.add(field);
      (evidence[field]??=[]).push(clause.slice(0,180));
      facts[field]=value;
    }
  }
  if(counts.size>1 || conflicts.has("peopleCount")) conflicts.add("peopleCount");
  else facts.peopleCount=[...counts][0]??null;
  for(const key of flagNames) if(conflicts.has(key)) facts[key]=null;
  if(types.size>1) conflicts.add("category");
  const category=types.size===1 && !conflicts.has("category")?[...types][0]:"other";
  const missingFields=Object.entries(facts).filter(([,v])=>v===null).map(([k])=>k);
  if(category==="other") missingFields.push("category");
  return {...facts,category,missingFields,evidence,clarify:[...conflicts]};
}
export function supported(data:ParsedReport,text:string):ParsedReport {
  const local=extractLocal(text);
  const conflicts=new Set(local.clarify);
  const safe={...data,details:data.details.filter(s=>text.includes(s)&&!instructions.test(s)),evidence:local.evidence};
  for(const field of [...flagNames,"peopleCount"] as const) {
    if(data[field]!=null && data[field]!==local[field]) {
      safe[field]=null;
      conflicts.add(field);
    }
  }
  if(conflicts.has("category") || instructions.test(text) || data.category!==local.category){
    safe.category="other";
    conflicts.add("category");
  }
  safe.clarify=[...conflicts];
  safe.missingFields=Object.keys(emptyFacts()).filter(k=>safe[k as keyof Facts]===null);
  if(safe.category==="other") safe.missingFields.push("category");
  return safe;
}
