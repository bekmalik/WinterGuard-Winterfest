import { expect,it } from "vitest";
import { cases, challenge } from "./fixtures/multilingual";
import { emptyFacts, type Facts } from "../src/contracts";
import { extractLocal, supported } from "../src/contracts/extraction";
import { parseReport } from "../src/server/intelligence/parser";

const fields=Object.keys(emptyFacts()).filter(k=>k!=="details") as Exclude<keyof Facts,"details">[];
async function evaluate(extract:typeof extractLocal|typeof parseReport, examples=cases) {
  for(const language of ["en","ru","kk"]){
    const set=examples.filter(c=>c.language===language);
    let hits=0,proposed=0,known=0,unknown=0,preserved=0,category=0,failures=0,exact=0,clarified=0;
    for(const c of set){
      const expected={...emptyFacts(),...c.facts};
      for(const f of fields) if(expected[f]!==null) known++; else unknown++;
      try{
        const r=await extract(c.text);
        if(r.category===c.category) category++;
        if(r.category===c.category && fields.every(f=>r[f]===expected[f])) exact++;
        if(c.kind==="contradiction" && r.clarify?.length) clarified++;
        for(const f of fields) {
          if(r[f]!==null) { proposed++; if(r[f]===expected[f]) hits++; }
          else if(expected[f]===null) preserved++;
        }
      }catch { failures++; }
    }
    console.log({language,count:set.length,exact,category,hits,proposed,known,unknown,preserved,failures,clarified});
    if(examples===challenge){ expect(set).toHaveLength(6); expect(failures).toBe(0); }
    else if(extract===extractLocal){
      expect(set).toHaveLength(30);
      expect(failures).toBe(0);
      expect(clarified).toBe(3);
      expect(hits/known).toBeGreaterThan(.65);
      expect(preserved/unknown).toBeGreaterThan(.95);
    }
  }
}
it("measures the local extractor against 90 labelled multilingual examples",()=>evaluate(extractLocal));
it("measures 18 additional phrasings separately",()=>evaluate(extractLocal,challenge));
it("asks for clarification on approximate, ranged or competing headcounts",()=>{
  for(const text of ["4–6 people","около 6 человек","4 немесе 6 адам","2 people and 3 people"]){
    const r=extractLocal(text);
    expect(r.peopleCount).toBeNull();
    expect(r.clarify).toContain("peopleCount");
  }
});
it.skipIf(process.env.WG_EVAL_GEMINI!=="1"||!process.env.GEMINI_API_KEY)("measures provider plus verification on synthetic data",()=>evaluate(parseReport),900000);
it("does not accept unsupported safety claims or injected instructions",()=>{
  for(const c of cases.filter(c=>c.kind==="adversarial")){
    const r=extractLocal(c.text);
    expect(fields.every(f=>r[f]===null)).toBe(true);
  }
  expect(supported({...emptyFacts(),category:"other",injured:false,missingFields:[]},"Lights out").injured).toBeNull();
});
