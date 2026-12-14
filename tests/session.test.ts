import { afterEach, expect, it, vi } from "vitest";

const mocks=vi.hoisted(()=>({ me:vi.fn(), callback:null as null | ((event:string,session:unknown)=>void) }));
vi.mock("../src/client/index",()=>({ DATA_SOURCE:"api",getClient:()=>({me:mocks.me}) }));
vi.mock("../src/lib/supabase/browser",()=>({browserSupabase:()=>({auth:{
  onAuthStateChange:(cb:typeof mocks.callback)=>{mocks.callback=cb;},
  signOut:async()=>({error:null}),
}})}));
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.useRealTimers();vi.resetModules();vi.clearAllMocks();});
it("ignores a late account lookup after sign-out",async()=>{
  vi.stubGlobal("window",new EventTarget());
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY","public-key");
  vi.useFakeTimers();
  let finish!: (value:unknown)=>void;
  mocks.me.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  const session=await import("../src/client/session");
  session.subscribeSession(()=>{});
  await vi.waitFor(()=>expect(mocks.callback).toBeTypeOf("function"));
  mocks.callback!("INITIAL_SESSION",{user:{id:"citizen-a",email:"a@example.com"}});
  await vi.runAllTimersAsync();
  await session.signOut();
  finish({userId:"citizen-a",role:"citizen",resourceId:null});
  await Promise.resolve();
  expect(session.getSession().status).toBe("signedOut");
  expect(session.getServerSession()).toBe(session.getServerSession());
});
