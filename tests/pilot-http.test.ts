import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/pilot/route";
import { closesAt } from "../src/server/pilot";

const store=vi.hoisted(()=>({list:vi.fn(),upload:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("../src/server/controls",()=>({trusted:()=>({storage:{from:()=>store}})}));
const body={consent:true,code:"WG1/finish/5/0/k.6",requestId:"daa3d28a-b81c-481d-9e57-fffc3933eb8c"};
function request(input:unknown=body,origin="https://exercise.example") {
  return POST(new Request("https://exercise.example/api/pilot",{
    method:"POST",headers:{"Content-Type":"application/json",Origin:origin},body:JSON.stringify(input)
  }));
}
afterEach(()=>{vi.useRealTimers();vi.resetAllMocks()});

it("requires explicit consent and rejects personal fields, invalid picks and other origins",async()=>{
  expect((await request({...body,consent:false})).status).toBe(400);
  expect((await request({...body,name:"ignored"})).status).toBe(400);
  expect((await request({...body,code:"WG1/stop/5/3/k.6,k.6"})).status).toBe(400);
  expect((await request(body,"https://another.example")).status).toBe(403);
  expect(store.list).not.toHaveBeenCalled();
});
it("keeps the computed summary alone and uses one receipt on retries",async()=>{
  vi.useFakeTimers();vi.setSystemTime(closesAt-60000);
  store.list.mockResolvedValueOnce({data:[],error:null});
  store.upload.mockResolvedValueOnce({error:null});
  expect((await request()).status).toBe(200);
  const [path,buffer,opts]=store.upload.mock.calls[0];
  expect(path).toMatch(/^answers\/[a-f0-9]{64}\.json$/);
  expect(JSON.parse(buffer.toString())).toEqual({rating:5,difficulty:0,covered:1,end:"finish",win:false});
  expect(opts.upsert).toBe(false);
  store.list.mockResolvedValueOnce({data:[{name:path.split("/")[1]}],error:null});
  expect((await request()).status).toBe(200);
  expect(store.upload).toHaveBeenCalledTimes(1);
});
it("fails closed on a storage error or when recruitment ends",async()=>{
  vi.useFakeTimers();vi.setSystemTime(closesAt-60000);
  store.list.mockResolvedValueOnce({data:null,error:{}});
  expect((await request()).status).toBe(503);
  store.list.mockResolvedValueOnce({data:[{name:"closed.json"}],error:null});
  expect((await request()).status).toBe(410);
  vi.setSystemTime(closesAt);
  expect((await request()).status).toBe(410);
  expect(store.upload).not.toHaveBeenCalled();
});
