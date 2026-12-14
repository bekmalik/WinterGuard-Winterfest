import type { Category } from "./index";

export const skills:Record<Category,string[]>={
  vehicle_stranded:["tow","4x4"],heating_outage:["heating","shelter"],power_outage:["electrical"],
  blocked_road:["snow_clearing"],cold_exposure:["medical","shelter"],other:["general_support"],
};
