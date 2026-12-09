"""Phase 11 setup: mark client B's inquiry-confirmation delivery as failed, in TEST DATA ONLY,
so the Failed notifications queue and Resend can be exercised with a real email to the
controlled client-B address. Never touches production data."""
import json, os, subprocess
U = "https://app.base44.com/api/apps/" + os.environ.get("BASE44_APP_ID", "6b10371899fcac0713172fd2")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".out")
code = json.load(open(os.path.join(OUT, "codes.json")))["b"]
def call(method, path, body=None):
    cmd = ["curl", "-s", "-m", "60", "-X", method, "-H", "Authorization: Bearer x", "-H", "X-Data-Env: dev", "-H", "Content-Type: application/json", U + path]
    if body is not None: cmd += ["--data", json.dumps(body)]
    return json.loads(subprocess.run(cmd, capture_output=True, text=True).stdout)
rows = [r for r in call("GET", "/entities/NotificationDelivery?limit=500") if r.get("project_code") == code and r.get("kind") == "inquiry_confirmation_email"]
assert rows and rows[0]["recipient"].startswith("info+client-b@"), "no client-B confirmation delivery found"
r = call("PUT", "/entities/NotificationDelivery/" + rows[0]["id"], {"status": "failed", "last_error": "QA simulated failure (Test Data only)", "sent_at": None})
print("delivery", r.get("status"), "attempts", r.get("attempts"))
