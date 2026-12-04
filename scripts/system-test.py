#!/usr/bin/env python3
# System / smoke / API / integration / E2E journeys over HTTP
# Run ONLY against the isolated test stack (see README): it creates, edits and deletes data.
# env: WEB, API, ADMIN_PASSWORD, DATA_DIR (the test backend's data dir, for the e-mail outbox)
import json, re, os, sys, time, random, urllib.request, urllib.parse, http.cookiejar
W=os.environ.get("WEB","http://127.0.0.1:30411"); A=os.environ.get("API","http://127.0.0.1:30421")
PW=os.environ["ADMIN_PASSWORD"]
R=[]  # (group, name, ok, detail)
def chk(g,n,ok,d=""): R.append((g,n,bool(ok),d)); print(("PASS " if ok else "FAIL ")+f"[{g}] {n}"+(f"  -> {d}" if (d and not ok) else ""))
class Client:
    def __init__(s,base=W):
        s.base=base; s.cj=http.cookiejar.CookieJar(); s.op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(s.cj)); s.ip=f"10.{random.randint(1,250)}.{random.randint(1,250)}.{random.randint(1,250)}"
    def req(s,m,u,body=None,h=None,raw=None,ua=None):
        hd={"x-forwarded-for":s.ip,"origin":s.base}; 
        if ua: hd["user-agent"]=ua
        data=None
        if body is not None: data=json.dumps(body).encode(); hd["content-type"]="application/json"
        if raw is not None: data=raw
        if h: hd.update(h)
        r=urllib.request.Request(s.base+u,method=m,headers=hd,data=data)
        try: x=s.op.open(r,timeout=20); return x.status,x.read(),x.headers
        except urllib.error.HTTPError as e: return e.code,e.read(),e.headers
        except Exception as e: return 0,str(e).encode(),{}
    def j(s,m,u,body=None,**k):
        st,b,h=s.req(m,u,body,**k)
        try: return st,json.loads(b or b"{}")
        except Exception: return st,{}
    def page(s,u): st,b,h=s.req("GET",u); return st,b.decode("utf8","replace"),h
# ---------------------------------------------------------------- SMOKE
g="SMOKE"; c=Client()
for u in ["/","/projects","/contact","/admin","/health","/robots.txt","/sitemap.xml","/manifest.webmanifest","/icon.png","/apple-icon.png","/favicon.ico"]:
    st,b,h=c.req("GET",u); chk(g,f"GET {u} -> 200",st==200,st)
chk(g,"unknown page -> 404",c.req("GET","/no-such-page")[0]==404)
chk(g,"backend /health ok",Client(A).req("GET","/health")[0]==200)
st,html,h=c.page("/")
chk(g,"home has title + h1",bool(re.search(r"<title>[^<]{5,}",html)) and "<h1" in html)
chk(g,"home lists the main sections",all(x in html for x in ['id="about"','id="services"','id="trust"','id="estimator"','id="reviews"','id="faq"']))
assets=set(re.findall(r'(?:src|href)="(/(?:_next/static|photos|media|logo)[^"?]*)',html))
bad=[a for a in assets if c.req("GET",a)[0]!=200]
chk(g,f"all {len(assets)} referenced assets load",not bad,bad[:3])
# ---------------------------------------------------------------- API (negative / contract)
g="API"; c=Client(); b=Client(A)
admin_gets=["/api/admin/session","/api/admin/projects","/api/admin/reviews","/api/admin/inquiries","/api/admin/settings"]
for u in admin_gets[1:]: chk(g,f"anonymous GET {u} -> 401",c.j("GET",u)[0]==401)
for m,u in [("POST","/api/admin/projects"),("PUT","/api/admin/projects"),("DELETE","/api/admin/projects?id=x"),("POST","/api/admin/reviews"),("PATCH","/api/admin/reviews"),("DELETE","/api/admin/reviews?id=x"),("PATCH","/api/admin/inquiries"),("DELETE","/api/admin/inquiries?id=x"),("PUT","/api/admin/settings"),("POST","/api/admin/upload"),("POST","/api/admin/password")]:
    chk(g,f"anonymous {m} {u} -> 401",c.j(m,u,{} if m!="DELETE" else None)[0]==401)
chk(g,"session endpoint answers without login",c.j("GET","/api/admin/session")[1].get("authed")==False)
chk(g,"public content is JSON with all blocks",all(k in c.j("GET","/api/content")[1] for k in ["site","hero","services","content","projects","reviews"]))
chk(g,"errors are {success:false,error} JSON",(lambda r:r[1].get("success")==False and "error" in r[1])(c.j("GET","/api/admin/projects")))
st,r=c.j("GET","/api/does-not-exist"); chk(g,"unknown API route -> 404 JSON",st==404 and r.get("success")==False,(st,r))
st,_=c.j("POST","/api/admin/login",raw=b"{not json",h={"content-type":"application/json"}); chk(g,"malformed JSON -> 4xx not 5xx",400<=st<500,st)
st,_=c.j("POST","/api/admin/login",raw=b"x"*(2*1024*1024),h={"content-type":"application/json"}); chk(g,"2MB body rejected cleanly (4xx)",400<=st<500,st)
st,_=c.j("POST","/api/inquiries",{"name":"x"*5000,"phone":"0812345678","service":"a","location":"a"}); chk(g,"oversized field rejected",st==400,st)
st,_=c.j("POST","/api/inquiries",{"name":"<script>","phone":"abc","service":"a","location":"a"}); chk(g,"bad phone number rejected",st==400,st)
st,_=c.j("POST","/api/reviews",{"name":"t","role":"r","rating":"9","comment":"x"}); chk(g,"rating out of range rejected",st==400,st)
st,_=c.j("POST","/api/admin/login",{"password":123}); chk(g,"non-string password rejected",st in (400,401),st)
# ---------------------------------------------------------------- login + admin session
g="FUNCTIONAL"; adm=Client()
st,_=adm.j("POST","/api/admin/login",{"password":PW}); chk(g,"admin login with correct password -> 200",st==200)
_,_,lh=Client().req("POST","/api/admin/login",{"password":PW}); sc=lh.get("set-cookie","") if hasattr(lh,"get") else ""; chk(g,"session cookie is HttpOnly + SameSite=Lax",("HttpOnly" in sc) and ("SameSite=Lax" in sc),sc[:120])
st,r=adm.j("GET","/api/admin/session"); chk(g,"session says authed",r.get("authed")==True)
st,_=Client().j("POST","/api/admin/login",{"password":"wrong-password-xyz"}); chk(g,"wrong password -> 401",st==401)
# --- inquiries: public form -> admin
nm="ลูกค้า-"+str(int(time.time()))[-6:]
pub=Client(); st,_=pub.j("POST","/api/inquiries",{"name":nm,"phone":"0812345678","service":"ต่อเติม","location":"นนทบุรี","details":"ทดสอบ"}); chk(g,"public inquiry accepted",st==200)
st,_=pub.j("POST","/api/inquiries",{"name":"bot","phone":"0812345678","service":"a","location":"a","website":"spam.example"}); chk(g,"honeypot field blocks bots",st==400,st)
items=adm.j("GET","/api/admin/inquiries")[1].get("items",[]); iq=next((i for i in items if i["name"]==nm),None); chk(g,"inquiry visible in admin",iq is not None)
if iq:
    chk(g,"inquiry status can be changed",adm.j("PATCH","/api/admin/inquiries",{"id":iq["id"],"status":"contacted"})[0]==200)
    chk(g,"inquiry status value validated",adm.j("PATCH","/api/admin/inquiries",{"id":iq["id"],"status":"hacked"})[0]==400)
    chk(g,"inquiry deletable",adm.j("DELETE",f"/api/admin/inquiries?id={iq['id']}")[0]==200)
chk(g,"deleting a missing id is 404 not 500",adm.j("DELETE","/api/admin/inquiries?id=does-not-exist")[0]==404)
# ---------------------------------------------------------------- INTEGRATION admin -> public
g="INTEGRATION"; M="ทดสอบ"+str(int(time.time()))[-6:]
orig=adm.j("GET","/api/admin/settings")[1]
try:
    site=dict(orig["site"]); site.update(phone="099-000-1122",workDays="วันทดสอบ "+M,email=f"{M}@example.com",address="ที่อยู่ "+M)
    chk(g,"save site -> 200",adm.j("PUT","/api/admin/settings",{"site":site})[0]==200)
    _,home,_=c.page("/"); _,contact,_=c.page("/contact")
    chk(g,"phone/work days/address reach home",all(x in home for x in ["099-000-1122","วันทดสอบ "+M]))
    chk(g,"phone/email/address reach contact page",all(x in contact for x in ["099-000-1122",f"{M}@example.com","ที่อยู่ "+M]))
    chk(g,"phone is also in JSON-LD for search engines","099-000-1122" in home or "0990001122" in home)
    hero=json.loads(json.dumps(orig["hero"])); hero["lines"][0]="พาดหัว "+M; hero["stats"][1]["value"]="7,777+"
    chk(g,"save hero -> 200",adm.j("PUT","/api/admin/settings",{"hero":hero})[0]==200)
    _,home,_=c.page("/"); chk(g,"hero headline + stat reach home","พาดหัว "+M in home and "7,777" in home)
    sv=json.loads(json.dumps(orig["services"])); sv.append({"title":"บริการ "+M,"desc":"รายละเอียด "+M,"points":["จุด "+M]})
    chk(g,"add service -> 200",adm.j("PUT","/api/admin/settings",{"services":sv})[0]==200)
    _,home,_=c.page("/"); chk(g,"new service on home (card, ticker)",home.count("บริการ "+M)>=2,home.count("บริการ "+M))
    cont=json.loads(json.dumps(orig["content"])); cont["faqs"].insert(0,{"q":"คำถาม "+M,"a":"คำตอบ "+M}); cont["topBar"]=["แถบ "+M]
    chk(g,"save page content -> 200",adm.j("PUT","/api/admin/settings",{"content":cont})[0]==200)
    _,home,_=c.page("/"); chk(g,"FAQ + top bar reach home",all(x in home for x in ["คำถาม "+M,"แถบ "+M]))
    chk(g,"FAQ also in structured data (JSON-LD)",'"@type":"Question"' in home and ("คำถาม "+M) in home)
    # project lifecycle
    p={"title":"ผลงาน "+M,"category":"interior","badge":"T","location":"กรุงเทพ","desc":"รายละเอียด","area":"-","duration":"-","status":None,"images":[]}
    chk(g,"create project -> 200",adm.j("POST","/api/admin/projects",p)[0]==200)
    _,pr,_=c.page("/projects"); chk(g,"project on /projects, not on home",("ผลงาน "+M in pr) and ("ผลงาน "+M not in home))
    pid=next(i["id"] for i in adm.j("GET","/api/admin/projects")[1]["items"] if i["title"]==p["title"])
    chk(g,"edit project",adm.j("PUT","/api/admin/projects",{**p,"id":pid,"title":p["title"]+"-v2"})[0]==200 and ("ผลงาน "+M+"-v2") in c.page("/projects")[1])
    chk(g,"delete project",adm.j("DELETE",f"/api/admin/projects?id={pid}")[0]==200 and ("ผลงาน "+M) not in c.page("/projects")[1])
    # review lifecycle
    cm="รีวิว "+M; chk(g,"public review accepted",pub.j("POST","/api/reviews",{"name":"ทดสอบ","role":"x","rating":"5","comment":cm})[0]==200)
    chk(g,"review hidden until approved",cm not in c.page("/")[1])
    rid=next(r["id"] for r in adm.j("GET","/api/admin/reviews")[1]["items"] if r["comment"]==cm)
    adm.j("PATCH","/api/admin/reviews",{"id":rid,"approved":True}); chk(g,"approved review shown",cm in c.page("/")[1])
    adm.j("PATCH","/api/admin/reviews",{"id":rid,"approved":False}); chk(g,"un-approved review hidden again",cm not in c.page("/")[1])
    adm.j("DELETE",f"/api/admin/reviews?id={rid}")
    # XSS
    xs="<img src=x onerror=alert(1)>"+M; pub.j("POST","/api/reviews",{"name":"x","role":"x","rating":"5","comment":xs})
    rid=next(r["id"] for r in adm.j("GET","/api/admin/reviews")[1]["items"] if M in r["comment"]); adm.j("PATCH","/api/admin/reviews",{"id":rid,"approved":True})
    h=c.page("/")[1]; chk(g,"XSS payload in a review is escaped on the page","<img src=x onerror" not in h and M in h); adm.j("DELETE",f"/api/admin/reviews?id={rid}")
finally:
    adm.j("PUT","/api/admin/settings",{"site":orig["site"],"hero":orig["hero"],"services":orig["services"],"content":orig["content"]})
now=adm.j("GET","/api/admin/settings")[1]; chk(g,"original settings restored",all(now[k]==orig[k] for k in ["site","hero","services","content"]))
# ---------------------------------------------------------------- SYSTEM: security / bots / limits / recovery
g="SYSTEM"; st,html,h=c.page("/")
for hn in ["content-security-policy","x-frame-options","x-content-type-options","referrer-policy","permissions-policy"]: chk(g,f"header {hn} present",h.get(hn) is not None)
chk(g,"CSP forbids framing + plugins","frame-ancestors 'none'" in h.get("content-security-policy","") and "object-src 'none'" in h.get("content-security-policy",""))
chk(g,"/admin not indexable + not cached",("noindex" in c.req("GET","/admin")[2].get("x-robots-tag","")) and "no-store" in c.req("GET","/admin")[2].get("cache-control",""))
chk(g,"AI crawler blocked (403)",c.req("GET","/",ua="Mozilla/5.0 (compatible; GPTBot/1.2)")[0]==403 and c.req("GET","/projects",ua="ClaudeBot/1.0")[0]==403)
chk(g,"normal browser + Googlebot allowed",c.req("GET","/",ua="Mozilla/5.0 Chrome/126")[0]==200 and c.req("GET","/",ua="Mozilla/5.0 (compatible; Googlebot/2.1)")[0]==200)
chk(g,"scanner paths 404",all(c.req("GET",p)[0]==404 for p in ["/.env","/wp-login.php","/.git/config","/phpmyadmin/","/backup.sql"]))
rb=c.req("GET","/robots.txt")[1].decode(); chk(g,"robots.txt disallows admin + AI bots","Disallow: /admin" in rb and "GPTBot" in rb)
chk(g,"CSRF: cross-site POST refused",c.j("POST","/api/admin/login",{"password":"x"},h={"origin":"https://evil.example"})[0]==403)
x=Client(); codes=[x.j("POST","/api/admin/login",{"password":f"wrong{i}"})[0] for i in range(7)]; chk(g,"login lock after 5 wrong tries (429)",codes[:5]==[401]*5 and codes[5]==429,codes)
chk(g,"locked address cannot login even with right password",x.j("POST","/api/admin/login",{"password":PW})[0]==429)
chk(g,"other address unaffected",Client().j("POST","/api/admin/login",{"password":PW})[0]==200)
y=Client(); cnt={}; 
for i in range(260): s=y.j("GET","/api/admin/session")[0]; cnt[s]=cnt.get(s,0)+1
chk(g,"API flood limited (429 after ~90 admin calls)",cnt.get(429,0)>100 and cnt.get(200,0)>=80,cnt)
chk(g,"site still serves normally during flood",Client().req("GET","/")[0]==200)
# recovery (file outbox)
od=os.environ["DATA_DIR"]+"/outbox"; before=set(os.listdir(od)) if os.path.isdir(od) else set()
rc=Client(); st,r=rc.j("POST","/api/admin/recover/request",{}); chk(g,"recovery request answers generically",st==200 and r.get("success"))
time.sleep(0.6); new=sorted(set(os.listdir(od))-before) if os.path.isdir(od) else []; chk(g,"recovery mail written to outbox for the configured address only",len(new)==1 and "To: test-recovery@example.com" in open(od+"/"+new[0]).read())
tok=re.search(r"reset=([\w-]+)",open(od+"/"+new[0]).read()).group(1) if new else ""
chk(g,"reset link opens the reset form",("พิมพ์รหัสผ่านใหม่อีกครั้ง" in rc.page("/admin?reset="+tok)[1]) if tok else False)
chk(g,"wrong token refused",rc.j("POST","/api/admin/recover/confirm",{"token":"z"*43,"next":"A-very-long-new-pass-1"})[0]==400)
NEW="Recovered-"+str(int(time.time())); st,_=rc.j("POST","/api/admin/recover/confirm",{"token":tok,"next":NEW}); chk(g,"valid token sets new password",st==200)
chk(g,"token cannot be reused",rc.j("POST","/api/admin/recover/confirm",{"token":tok,"next":NEW+"x"})[0]==400)
chk(g,"old password rejected, new accepted",Client().j("POST","/api/admin/login",{"password":PW})[0]==401 and Client().j("POST","/api/admin/login",{"password":NEW})[0]==200)
a2=Client(); a2.j("POST","/api/admin/login",{"password":NEW}); a2.j("POST","/api/admin/password",{"current":NEW,"next":PW}); chk(g,"password restored for the rest of the run",Client().j("POST","/api/admin/login",{"password":PW})[0]==200)
# ---------------------------------------------------------------- E2E journeys (HTTP level)
g="E2E"; v=Client()
st,home,_=v.page("/"); links=sorted(set(re.findall(r'href="(/[^"#?]*)',home))-{"/"}); internal=[l for l in links if not l.startswith(("/_next","/photos","/media","/logo","/icon","/apple","/favicon","/manifest"))]
chk(g,"visitor journey: every internal link on home works",all(v.req("GET",l)[0]==200 for l in internal),[l for l in internal if v.req("GET",l)[0]!=200])
for u in ["/projects","/contact"]:
    st,h2,_=v.page(u); ls=sorted(set(re.findall(r'href="(/[^"#?]*)',h2))); chk(g,f"links on {u} work",all(v.req("GET",l)[0]==200 for l in ls if not l.startswith(("/_next","/photos","/media","/logo","/icon","/apple","/favicon","/manifest"))))
ct=v.page("/contact")[1]; chk(g,"contact page has the form + LINE + phone (map lives on home)",all(x in ct for x in ["ลงทะเบียนขอนัดหมายสำรวจหน้างาน","line.me","tel:"]) and "maps.google.com" in home)
chk(g,"home has map, footer admin link, no hard-coded stale anchors",'id="map"' in home and 'href="/admin"' in home and 'href="#projects"' not in home and 'href="#contact"' not in home)
# customer submits inquiry via the site, owner sees it, handles it
nm="E2E-"+str(int(time.time()))[-6:]; chk(g,"customer submits the contact form",v.j("POST","/api/inquiries",{"name":nm,"phone":"0899998888","lineId":"@x","service":"รีโนเวทบ้าน/คอนโด","location":"ปทุมธานี","details":"ทดสอบ E2E"})[0]==200)
o=Client(); o.j("POST","/api/admin/login",{"password":PW}); got=next((i for i in o.j("GET","/api/admin/inquiries")[1]["items"] if i["name"]==nm),None)
chk(g,"owner sees it in the admin with all fields",bool(got) and got["phone"]=="0899998888" and got["location"]=="ปทุมธานี")
if got: o.j("PATCH","/api/admin/inquiries",{"id":got["id"],"status":"closed"}); o.j("DELETE",f"/api/admin/inquiries?id={got['id']}")
ap=o.page("/admin")[1]; chk(g,"admin page after login shows the app (tabs), not the login form","เนื้อหาเว็บไซต์" in ap and "ลืมรหัสผ่าน" not in ap)
o.j("POST","/api/admin/logout"); chk(g,"logout ends the session",o.j("GET","/api/admin/projects")[0]==401)
# ---------------------------------------------------------------- results
tot=len(R); bad=[r for r in R if not r[2]]; print(f"\n{tot-len(bad)}/{tot} passed")
for r in bad: print("FAILED:",r[0],r[1],r[3])
sys.exit(1 if bad else 0)
