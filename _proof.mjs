import fs from "node:fs";
import { signedInPage } from "./scripts/lib/driven-session.mjs";
const env=Object.fromEntries(fs.readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>[l.slice(0,l.indexOf("=")),l.slice(l.indexOf("=")+1).replace(/^"|"$/g,"")]));
const r=await fetch(env.NEXT_PUBLIC_SUPABASE_URL+"/rest/v1/file_index?select=*&limit=1000",{headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,"x-shelter-id":env.DEV_SHELTER_ID}});
const all=await r.json();
console.log("service-role rows", Array.isArray(all)?all.length:all);
const when=f=>(f.date_taken??new Date(Date.parse(f.uploaded_at)+7*3600e3).toISOString()).slice(0,7);
const med=f=>/^medical$/i.test(f.category??"")||["blood_test","procedure","clinic_visit"].includes(f.owner_type);
const month=all.length?when(all[0]):"2026-11";
const name=(all.find(f=>f.file_name)?.file_name??"a").slice(0,5);
const cases=[["unfiltered","",()=>true],["name",`q=${encodeURIComponent(name)}`,f=>(f.file_name??"").toLowerCase().includes(name.toLowerCase())],
["shelter","category=Shelter",f=>/^shelter$/i.test(f.category??"")],["medical","category=Medical",med],["month",`month=${month}`,f=>when(f)===month],
["medical+month",`category=Medical&month=${month}`,f=>med(f)&&when(f)===month],["kind","type=blood_test",f=>f.owner_type==="blood_test"],
["nomatch","q=zzzz_nothing",()=>false],["percent is literal","q=%25%25%25",()=>false],["page past end","page=99",null]];
const base="http://localhost:3001";
for (const cards of ["browse_files","browse_files,view_residents,view_medical","browse_files,residents,medical_records"]) {
  console.log("\n== "+cards);
  const {browser,page}=await signedInPage({args:["--cards",cards,"--port","3001"],base});
  for (const [label,q,pred] of cases) {
    await page.goto(`${base}/management/files?view=all&${q}`,{timeout:120000});
    await page.getByRole("status").first().waitFor({timeout:60000}).catch(()=>{});
    const status=(await page.getByRole("status").allInnerTexts()).join("|");
    const tiles=await page.locator("main ul li").count();
    const alert=await page.locator("main [role=alert]").count();
    console.log(label.padEnd(20),"| page:",status,"tiles",tiles,"alert",alert,"| all-rows expect",pred?all.filter(pred).length:"-");
  }
  await page.goto(`${base}/management/files?view=all`);
  await page.getByLabel("Month").fill(month); await page.getByRole("button",{name:"Show",exact:true}).click();
  await page.waitForURL(/month=/); console.log("form submit ->",page.url().replace(base,""));
  await browser.close();
}
