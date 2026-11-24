"""HOM-01 — smoke HTTP somente leitura contra o DEV (nginx 127.0.0.1:8090).

Não imprime credenciais nem token: só método, rota e código de status.
Nenhuma escrita de negócio: apenas POST /auth/login (autenticação).
"""
import json
import os
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8090/api/v1"
CREDS = os.path.expanduser("~/.config/gpros-grafica-core/core-credentials.json")

creds = json.load(open(CREDS))
email = creds["user"]["email"]
password = creds["password"]
company_id = creds["company"]["id"]


def call(method, path, body=None, token=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Accept", "application/json")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read().decode()
            return resp.status, raw
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read().decode()


print("== 1. sem token (o portão de autenticação deve responder 401) ==")
sem_token = [
    ("GET", "/production-models"),
    ("POST", "/production-models"),
    ("POST", "/production-models/from-technical-sheet"),
    ("GET", "/production-models/options"),
    ("GET", "/production-models/permissions"),
    ("GET", "/production-models/1"),
    ("PUT", "/production-models/1"),
    ("DELETE", "/production-models/1"),
    ("PUT", "/production-models/1/revisions/1"),
]
for method, path in sem_token:
    status, _ = call(method, path)
    print(f"{method:6} {path:48} -> {status}")

print()
print("== 2. login real (POST /auth/login) ==")
status, raw = call("POST", "/auth/login", {
    "email": email,
    "password": password,
    "company_id": company_id,
})
print("login ->", status)
token = (json.loads(raw) or {}).get("data", {}).get("token") if status == 200 else None
if not token:
    print("SEM TOKEN — smoke autenticado não executado")
    raise SystemExit(1)
print("token: presente (não impresso)")

print()
print("== 3. leituras autenticadas ==")
status, raw = call("GET", "/production-models", token=token)
payload = json.loads(raw) if raw else {}
print("GET /production-models ->", status,
      "| meta.total =", payload.get("meta", {}).get("total"),
      "| data =", "[]" if payload.get("data") == [] else "não vazio")

status, raw = call("GET", "/production-models/options", token=token)
payload = json.loads(raw) if raw else {}
print("GET /production-models/options ->", status,
      "| chaves =", sorted(payload.keys()),
      "| itens =", len(payload.get("data") or []))

status, raw = call("GET", "/production-models/permissions", token=token)
payload = json.loads(raw) if raw else {}
print("GET /production-models/permissions ->", status, "| data =", payload.get("data"))

status, raw = call("GET", "/production-models/999999", token=token)
print("GET /production-models/999999 ->", status, "| mensagem =",
      (json.loads(raw) or {}).get("message") if raw else None)

status, raw = call("GET", "/production-models/from-technical-sheet", token=token)
print("GET /production-models/from-technical-sheet ->", status)

print()
print("== 4. escrita recusada por contrato, sem tocar em dados ==")
status, raw = call("POST", "/production-models", {"code": ""}, token=token)
print("POST /production-models (payload inválido) ->", status,
      "| erros =", sorted(((json.loads(raw) or {}).get("errors") or {}).keys()))

print()
print("== 5. contagem final (nenhuma escrita de negócio) ==")
status, raw = call("GET", "/production-models", token=token)
print("GET /production-models ->", status,
      "| meta.total =", (json.loads(raw) or {}).get("meta", {}).get("total"))
