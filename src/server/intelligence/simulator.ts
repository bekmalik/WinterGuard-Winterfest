import { emptyFacts, type Category, type Incident, type Resource, type Weather } from "../../contracts";
import type { SimulationInput } from "../../contracts/simulation";
import { assess, urgentAdvice } from "./risk";
import { optimize, relationships } from "./coordination";

const uuid=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const start=Date.parse("2026-01-15T08:00:00Z");
export function simulate(p:SimulationInput) {
  const cases:Record<SimulationInput["scenario"],Category[]>={
    town:["heating_outage","cold_exposure","vehicle_stranded"],highway:["blocked_road","vehicle_stranded","cold_exposure"],
    blizzard:["blocked_road","vehicle_stranded","heating_outage","cold_exposure"],
    stranded:["vehicle_stranded","vehicle_stranded","cold_exposure"],blackout:["power_outage","heating_outage","cold_exposure"],
    heating:["heating_outage","heating_outage","cold_exposure"]
  };
  const categories=cases[p.scenario];
  const timeline:Category[]=[...(p.outage && categories[0]!=="power_outage"?["power_outage" as const]:[]),...categories];
  const at=new Date(start+3600000+p.hours*3600000);
  const weather:Weather={source:"simulated",temperatureC:p.temperatureC,apparentTemperatureC:null,windKph:p.windKph,snowfallCm:p.snowfallCm,weatherCode:null,observedAt:at.toISOString(),fetchedAt:at.toISOString()};
  const incidents:Incident[]=Array.from({length:p.incidentCount},(_,n)=>{
    const category=timeline[n%timeline.length];
    const facts={...emptyFacts(),heatingAvailable:category==="heating_outage"?false:null,coldExposure:category==="cold_exposure",urgentWarning:n%13===7,injured:n%13===7};
    const createdAt=new Date(start+n*30000).toISOString();
    const assessment=assess(category,facts,weather,createdAt,at,true);
    return {id:uuid(n+1),category,description:"Synthetic "+category.replaceAll("_"," ")+" near the exercise site.",latitude:51.16+n*0.001,longitude:71.43+n*0.0005,
      status:"under_review",riskScore:assessment.score,riskReasons:assessment.reasons,needsReview:true,createdAt,updatedAt:at.toISOString(),weather,assessment,facts,
      urgentAdvice:assessment.priority==="urgent"?urgentAdvice:null};
  });
  const resources:Resource[]=["professional","professional","volunteer"].map((type,n)=>({id:uuid(100+n),name:"Exercise team "+(n+1),type:type as Resource["type"],
    available:!p.unavailableResourceIds.includes(uuid(100+n)),capabilities:type==="volunteer"?["heating_outage","shelter"]:n===0?["vehicle_stranded","blocked_road","cold_exposure"]:["power_outage","heating_outage","cold_exposure"],
    latitude:51.16+n*0.002,longitude:71.43}));
  return {mode:"simulated",at:at.toISOString(),weather,incidents,resources,...relationships(incidents),optimization:optimize(incidents,resources)};
}
