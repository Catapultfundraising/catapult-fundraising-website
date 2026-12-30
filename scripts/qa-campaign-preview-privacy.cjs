// Real built preview: no signup or live campaign data, fictional opaque markers only.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const assert=require("node:assert/strict"),fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const context=await browser.newContext({ignoreHTTPSErrors:true}),attempts=[],requests=[],errors=[];
  await context.addInitScript(()=>localStorage.setItem("catapult_cookie_consent","accepted"));
  await context.route("**/*",async route=>{const u=new URL(route.request().url());if(u.hostname!=="127.0.0.1"&&u.hostname!=="localhost"){attempts.push(u.hostname);await route.abort();}else await route.continue();});
  const page=await context.newPage();page.on("request",r=>requests.push({url:r.url(),body:r.postData()??""}));page.on("pageerror",e=>errors.push(e.message));
  await page.goto((process.env.CP_PRIVACY_QA_ORIGIN??"https://127.0.0.1:3444")+"/campaign-platform-preview?privacy-check=1#invite=fictional-INITIAL-OPAQUE",{waitUntil:"networkidle"});
  await page.getByRole("heading",{name:"Private campaign invitation"}).waitFor();
  assert.equal(new URL(page.url()).hash,"");
  assert.equal(await page.evaluate(()=>Object.prototype.hasOwnProperty.call(window,"__catapultLaunchInvite")),false);
  await page.getByRole("button",{name:"Dismiss invitation"}).click();
  await page.evaluate(()=>{location.hash="invite=fictional-SAME-ROUTE-OPAQUE";});
  await page.getByRole("heading",{name:"Private campaign invitation"}).waitFor();
  assert.equal(new URL(page.url()).hash,"");assert.equal(new URL(page.url()).search,"?privacy-check=1");
  await page.getByRole("button",{name:"Dismiss invitation"}).click();
  await page.evaluate(()=>history.pushState({},"","?privacy-check=2#invite=fictional-HISTORY-OPAQUE"));
  await page.getByRole("heading",{name:"Private campaign invitation"}).waitFor();
  assert.equal(new URL(page.url()).hash,"");assert.equal(new URL(page.url()).search,"?privacy-check=2");
  assert.equal(await page.locator('script[src*="apollo"],script[src*="googletagmanager"],script[src*="hs-scripts"],script[src*="licdn"],script[src*="lfeeder"]').count(),0);
  assert.equal(attempts.length,0,"accepted consent preview must attempt no external provider requests");
  for(const r of requests)assert.doesNotMatch(r.url+r.body,/fictional-(INITIAL|SAME-ROUTE|HISTORY)-OPAQUE/,"raw markers must never reach request URLs or bodies");
  assert.deepEqual(errors,[]);
  fs.mkdirSync("/workspace/access-privacy-ui-evidence",{recursive:true});
  await page.screenshot({path:"/workspace/access-privacy-ui-evidence/same-route-invitation.png",fullPage:true});
  fs.writeFileSync("/workspace/access-privacy-ui-evidence/result.json",JSON.stringify({passed:true,acceptedConsent:true,initialFragmentScrubbed:true,sameMountedHashIntake:true,historyIntake:true,externalRequestAttempts:attempts,requestCount:requests.length,markerInRequests:false,pageErrors:errors},null,2));
  console.log("PASS built preview privacy: accepted consent, zero external provider attempts, parser-time fragment scrub, same-mounted hash+history invitation intake, transient deletion, no raw markers in any request, no page errors");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
