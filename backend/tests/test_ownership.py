"""Client requests are private to the browser that submitted them."""

import pytest

from app.security import OWNER_HEADER

OWNER_A = "owner-a-0123456789abcdef0123456789abcdef"
OWNER_B = "owner-b-0123456789abcdef0123456789abcdef"
SECRET = "Confidential: our client's private payroll and pricing details."


def _create_for(client, token, text=SECRET):
    res = client.post("/api/projects", json={"title": "Private", "domain": "Web Development", "initial_text": text},
                      headers={OWNER_HEADER: token})
    assert res.status_code == 200, res.text
    return res.json()["id"]


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/projects"),
        ("GET", "/api/projects/some-id"),
        ("PATCH", "/api/projects/some-id"),
        ("DELETE", "/api/projects/some-id"),
        ("GET", "/api/projects/some-id/analysis"),
        ("GET", "/api/projects/some-id/export?format=md"),
        ("GET", "/api/projects/some-id/conversations"),
        ("POST", "/api/analyze"),
    ],
)
def test_project_routes_reject_missing_owner_token(client, method, path):
    client.headers.pop(OWNER_HEADER, None)
    body = {"title": "x", "text": "hello", "domain": "Web Development"} if path == "/api/analyze" else None
    res = client.request(method, path, json=body)
    assert res.status_code == 401, (method, path, res.status_code)


def test_malformed_owner_token_is_rejected(client):
    res = client.get("/api/projects", headers={OWNER_HEADER: "short"})
    assert res.status_code == 401


def test_health_stays_public(client):
    client.headers.pop(OWNER_HEADER, None)
    assert client.get("/api/health").status_code == 200


def test_unauthenticated_callers_cannot_read_submitted_text(client):
    # Without the owner token, the list and detail routes must not return the stored client text.
    pid = _create_for(client, OWNER_A)
    client.headers.pop(OWNER_HEADER, None)
    for res in (client.get("/api/projects"), client.get(f"/api/projects/{pid}")):
        assert res.status_code == 401
        assert SECRET not in res.text


def test_other_owner_cannot_read_project_or_list_it(client):
    pid = _create_for(client, OWNER_A)

    own = client.get(f"/api/projects/{pid}", headers={OWNER_HEADER: OWNER_A})
    assert own.status_code == 200
    assert SECRET in own.text

    other = client.get(f"/api/projects/{pid}", headers={OWNER_HEADER: OWNER_B})
    assert other.status_code == 404
    assert SECRET not in other.text

    listed_b = client.get("/api/projects", headers={OWNER_HEADER: OWNER_B}).json()
    assert all(p["id"] != pid for p in listed_b)
    listed_a = client.get("/api/projects", headers={OWNER_HEADER: OWNER_A}).json()
    assert any(p["id"] == pid for p in listed_a)


def test_missing_and_foreign_projects_are_indistinguishable(client):
    pid = _create_for(client, OWNER_A)
    foreign = client.get(f"/api/projects/{pid}", headers={OWNER_HEADER: OWNER_B})
    missing = client.get("/api/projects/does-not-exist", headers={OWNER_HEADER: OWNER_B})
    assert foreign.status_code == missing.status_code == 404
    assert foreign.json() == missing.json()


def test_other_owner_cannot_modify_export_or_delete(client):
    pid = _create_for(client, OWNER_A)
    b = {OWNER_HEADER: OWNER_B}
    assert client.patch(f"/api/projects/{pid}", json={"title": "hijacked"}, headers=b).status_code == 404
    assert client.delete(f"/api/projects/{pid}", headers=b).status_code == 404
    assert client.get(f"/api/projects/{pid}/export?format=md", headers=b).status_code == 404
    assert client.get(f"/api/projects/{pid}/conversations", headers=b).status_code == 404
    assert client.get(f"/api/projects/{pid}/conversations/summary", headers=b).status_code == 404
    assert client.get(f"/api/projects/{pid}/brief", headers=b).status_code == 404
    assert client.get(f"/api/projects/{pid}/files/nope/download", headers=b).status_code == 404
    # the owner still has it, unchanged
    still = client.get(f"/api/projects/{pid}", headers={OWNER_HEADER: OWNER_A}).json()
    assert still["title"] == "Private"


def test_other_owner_cannot_analyse_into_or_upload_to_someone_elses_project(client, monkeypatch):
    pid = _create_for(client, OWNER_A)
    b = {OWNER_HEADER: OWNER_B}
    res = client.post("/api/analyze", json={"project_id": pid, "text": "add a feature", "domain": "Web Development"},
                      headers=b)
    assert res.status_code == 404

    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    res = client.post(f"/api/analyze/image?project_id={pid}", files={"file": ("a.png", png, "image/png")}, headers=b)
    assert res.status_code == 404
