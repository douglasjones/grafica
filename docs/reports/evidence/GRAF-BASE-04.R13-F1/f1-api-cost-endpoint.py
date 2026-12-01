import json, os, urllib.request

BASE = "http://localhost:8090/api/v1"
creds = json.load(open(os.path.expanduser("~/.config/gpros-grafica-core/core-credentials.json")))


def post(path, body, token=None):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


def get(path, token):
    req = urllib.request.Request(BASE + path)
    req.add_header("Accept", "application/json")
    req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


status, body = post("/auth/login", {"email": creds["user"]["email"], "password": creds["password"]})
token = body["data"]["token"]
print("login", status, "user", body["data"]["user"]["email"])

for sheet, version in [(28, 32), (30, 35), (31, 36), (32, 37), (33, 38)]:
    s, body = get(f"/technical-sheets/{sheet}/versions/{version}/cost?quantity=1000", token)
    data = body.get("data")
    if not data:
        print(f"sheet {sheet} v{version} -> {s} BLOCKED {json.dumps(body.get('errors', body), ensure_ascii=False)[:200]}")
        continue
    stages = data["stages"]
    print(
        f"sheet {sheet} v{version} -> {s} batches={data['setup_batches']} "
        f"totals.setup={data['totals']['setup']} stage={data['totals']['setup_stage']} "
        f"resource={data['totals']['setup_resource']} total={data['totals']['total']} "
        f"modes={[g['setup_cost_mode'] for g in stages]} "
        f"labels={[g['setup_cost_mode_label'] for g in stages]} "
        f"charged={[g['setup_cost'] for g in stages]} "
        f"declared={[g['setup_cost_declared'] for g in stages]} "
        f"fixed_setup={[[r['fixed_setup_cost'] for r in g['resources']] for g in stages]}"
    )
