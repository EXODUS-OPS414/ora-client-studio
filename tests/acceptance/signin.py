"""One-time sign-in links (valid ~60 s) for the branch preview, pinned to Test Data.
Usage: python3 signin.py admin|EMAIL ...  -> writes .out/links.json. Needs the Base44 token injected by the proxy."""
import json, os, sys, subprocess, urllib.parse
U="https://app.base44.com/api/apps/"+os.environ.get("BASE44_APP_ID","6b10371899fcac0713172fd2"); B=os.environ.get("BASE44_BRANCH_ID","6b1970bafdf14c475be07874")
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),".out"); os.makedirs(OUT,exist_ok=True)
def call(method, path, body=None):
    cmd=["curl","-s","-m","600","-H","Authorization: Bearer x","-H","Content-Type: application/json","-X",method,U+path]
    if body is not None: cmd+=["--data",json.dumps(body)]
    return json.loads(subprocess.run(cmd,capture_output=True,text=True).stdout)
pv=call("GET",f"/sandbox/preview-url?branch_id={B}")
out={}
owner=None
for email in sys.argv[1:]:
    if email=="admin":
        owner=owner or call("GET","")["created_by"]; email=owner
    e=call("POST","/embed-url",{"email":email,"target":"live_preview"})
    q=urllib.parse.parse_qs(urllib.parse.urlparse(e.get("embed_url","")).query)
    ott=(q.get("ott") or [None])[0]
    if not ott: print("no ott for", email.split("@")[0], sorted(e.keys())); continue
    out[email]=f"https://{pv['preview_url']}/?_preview_token={pv['preview_token']}&base44_data_env=dev&ott={ott}"
json.dump({"origin":"https://"+pv["preview_url"],"links":out,"admin":owner},open(os.path.join(OUT,"links.json"),"w"))
print("ok", len(out))
