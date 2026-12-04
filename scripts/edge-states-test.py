#!/usr/bin/env python3
# Edge-state test: odd-but-allowed admin content (empty lists, max lengths, 1 or 12 services, no projects/reviews) must never break a page
# Run ONLY against the isolated test stack (see README): it creates, edits and deletes data.
# env: WEB, API, ADMIN_PASSWORD, DATA_DIR (the test backend's data dir, for the e-mail outbox)
import json,os,re,random,time,urllib.request,http.cookiejar
W=os.environ.get("WEB","http://127.0.0.1:30411"); PW=os.environ["ADMIN_PASSWORD"]
cj=http.cookiejar.CookieJar(); op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj)); IP=f"10.{random.randint(1,250)}.{random.randint(1,250)}.{random.randint(1,250)}"
def j(m,u,b=None):
    r=urllib.request.Request(W+u,method=m,headers={"x-forwarded-for":IP,"origin":W,"content-type":"application/json"},data=json.dumps(b).encode() if b is not None else None)
    try: x=op.open(r,timeout=20); return x.status,json.loads(x.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return e.code,json.loads(e.read() or b"{}")
        except Exception: return e.code,{}
def page(u):
    try: x=urllib.request.urlopen(urllib.request.Request(W+u,headers={"x-forwarded-for":"10.200.1.1"}),timeout=20); return x.status,x.read().decode()
    except urllib.error.HTTPError as e: return e.code,""
j("POST","/api/admin/login",{"password":PW}); o=j("GET","/api/admin/settings")[1]; fails=[]
def state(name,body):
    st,_=j("PUT","/api/admin/settings",body)
    res={u:page(u)[0] for u in ["/","/projects","/contact"]}
    ok=st==200 and all(v==200 for v in res.values()); print(("PASS " if ok else "FAIL ")+name,res if not ok else ""); 
    if not ok: fails.append((name,st,res))
try:
    sv=o["services"]
    state("only ONE service",{"services":[sv[0]]})
    state("service whose title matches no topic keyword (no built-in photo)",{"services":[{"title":"Zzz Unknown Topic","desc":"","points":[]}]})
    state("12 services",{"services":[{"title":f"บริการ {i}","desc":"d","points":["a"]} for i in range(12)]})
    state("service with 6 long points + 600-char description",{"services":[{"title":"ยาว","desc":"ก"*600,"points":["ข"*160]*6}]})
    state("service titles with HTML characters",{"services":[{"title":"<b>x</b> & \"q\"","desc":"<script>1</script>","points":["<i>"]}]})
    c=o["content"]
    st=lambda **k:{**c,**k}
    state("FAQ empty",{"content":st(faqs=[])}); state("guarantees empty",{"content":st(guarantees=[])}); state("areas empty",{"content":st(areas=[])})
    state("steps: just one",{"content":st(steps=[{"t":"หนึ่ง","d":""}])}); state("steps: 8",{"content":st(steps=[{"t":f"ขั้น{i}","d":"d"} for i in range(8)])})
    state("about: no paragraphs",{"content":st(about={**c["about"],"body":[]})}); state("hero bullets + top bar empty",{"content":st(heroBullets=[],topBar=[])})
    state("area with zero places",{"content":st(areas=[{"title":"ว่าง","tag":"","places":[]}])})
    state("map at 0,0",{"content":st(officeMap={"lat":0,"lng":0})})
    state("hero stats with long values",{"hero":{**o["hero"],"stats":[{"label":"L"*40,"value":"9"*40,"caption":"c"*120}]*4}})
    state("site: blank phone2 / email / regNo",{"site":{**o["site"],"phone2":"","email":"","regNo":"","license":""}})
    state("site: rates zero",{"site":{**o["site"],"rateBuild":0,"rateRenovate":0,"rateInterior":0,"rateExtension":0}})
    # projects
    for k in ["build","renovation","interior","extension"]:
        j("POST","/api/admin/projects",{"title":f"E-{k}","category":k,"badge":"T","location":"-","desc":"","area":"-","duration":"-","status":None,"images":[]})
    st_,_=page("/projects"); print(("PASS " if st_==200 else "FAIL ")+"/projects with 4 projects (no photos)",st_)
    ps=j("GET","/api/admin/projects")[1]["items"]
    j("POST","/api/admin/projects",{"title":"ยาว"*60,"category":"build","badge":"B"*60,"location":"ล"*200,"desc":"ร"*5000,"area":"a","duration":"d","status":"s"*120,"images":[]})
    print(("PASS " if page("/projects")[0]==200 else "FAIL ")+"/projects with maximum-length fields",page("/projects")[0])
    for p in j("GET","/api/admin/projects")[1]["items"]:
        if p["title"].startswith("E-") or p["title"].startswith("ยาว"): j("DELETE",f"/api/admin/projects?id={p['id']}")
    # zero projects / zero reviews
    for p in j("GET","/api/admin/projects")[1]["items"]: j("DELETE",f"/api/admin/projects?id={p['id']}")
    for r in j("GET","/api/admin/reviews")[1]["items"]: j("DELETE",f"/api/admin/reviews?id={r['id']}")
    res={u:page(u)[0] for u in ["/","/projects","/contact"]}; ok=all(v==200 for v in res.values()); print(("PASS " if ok else "FAIL ")+"NO projects and NO reviews at all",res)
    if not ok: fails.append(("empty",res))
    print("empty /projects message shown:", "ยังไม่มีผลงาน" in page("/projects")[1])
finally:
    j("PUT","/api/admin/settings",{k:o[k] for k in ["site","hero","services","content"]})
print("\nFAILURES:",fails or "none")
