import json
import secrets
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from predict import reasons

HERE = Path(__file__).resolve().parent
MODELS = HERE.parents[1] / "models"
CONFIG = json.loads((MODELS / "frozen_config.json").read_text())
IDS = ("train_long_wait_dog", "train_fast_kitten", "train_mid_dog", "train_no_name",
       "train_group_listing", "edge_unseen_breed", "edge_empty_text")
MINIMAL = dict(Type=1, Breed1=2, Gender=1, Color1=1, Age=200, MaturitySize=2,
               FurLength=1, Vaccinated=1, Dewormed=1, Sterilized=1, Health=1, State=999)


@pytest.fixture(scope="module")
def service():
    with pytest.MonkeyPatch.context() as env:
        env.setenv("MODELS_DIR", str(MODELS))
        env.delenv("PREDICT_KEY", raising=False)
        from predict import app
        yield app


@pytest.fixture
def client(service):
    with TestClient(service.app) as client:
        yield client


@pytest.fixture(scope="module")
def cases():
    records = json.loads((HERE / "fixtures.json").read_text())
    assert sorted(r["id"] for r in records) == sorted(IDS)
    return {r["id"]: r for r in records}


@pytest.mark.parametrize("case", IDS)
def test_golden(case, cases, service, client):
    raw = cases[case]["input"]
    expected = cases[case]["expected"]
    frame = service.pipeline.build_features(raw)
    assert list(frame) == CONFIG["features"]
    assert list(frame.select_dtypes("category")) == CONFIG["categorical_features"]
    response = client.post("/predict", json=raw)
    assert response.status_code == 200, response.text
    actual = response.json()
    assert actual["modelVersion"] == "stayfund-v2-frozen"
    assert list(actual["features"]) == list(expected["features"]) == CONFIG["features"]
    for key, value in expected["features"].items():
        got = actual["features"][key]
        if key in ("breed1_freq", "desc_unique_ratio"):
            assert got == pytest.approx(value, abs=1e-9, rel=0), (case, key, value, got)
        else:
            assert type(got) is int and got == value, (case, key, value, got)
    for key in ("calDays", "rawDays", "calPlong", "rawPlong"):
        tol = 0.1 if key.endswith("Days") else 0.005
        assert actual[key] == pytest.approx(expected[key], abs=tol, rel=0), (
            case, key, expected[key], actual[key])
    assert actual["display"] == expected["display"]
    why = actual["reasons"]
    first = why["up"][0]["feature"] if why["up"] else None
    assert first == expected["topUpFeature"]
    if case == IDS[0]:
        assert why["up"][0]["contributionDays"] >= 1 and not why["softened"]
    if case == IDS[1]:
        assert (not why["up"] or why["softened"]) and why["favor"]
    if case == "edge_unseen_breed":
        assert actual["features"]["breed1_freq"] == 0.0
    if case == "edge_empty_text":
        for key in ("has_name", "desc_unique_ratio", "desc_has_contact"):
            assert actual["features"][key] == 0


def test_order(service, monkeypatch):
    p = service.pipeline
    assert p.FEATURES == CONFIG["features"]
    monkeypatch.setattr(p, "FEATURES", p.FEATURES[::-1])
    with pytest.raises(ValueError, match="order"):
        p.validate()


@pytest.mark.parametrize("change", [dict(extra=1), dict(Fee=-1), dict(Quantity=0),
                                    dict(VideoAmt=9), dict(PhotoAmt=31), dict(Age="1"), {}])
def test_validation(client, change):
    data = MINIMAL | change
    if not change:
        del data["Age"]
    response = client.post("/predict", json=data)
    assert response.status_code == 422
    assert isinstance(response.json()["detail"], list)


def test_key(client, monkeypatch):
    assert client.get("/health").json() == {
        "status": "ok", "modelVersion": "stayfund-v2-frozen", "features": 25}
    key = secrets.token_hex()
    monkeypatch.setenv("PREDICT_KEY", key)
    for headers in ({}, {"x-predict-key": secrets.token_hex()}):
        response = client.post("/predict", json=MINIMAL, headers=headers)
        assert response.status_code == 401
        assert response.json() == {"detail": "invalid predict key"}
    assert client.post("/predict", json=MINIMAL, headers={"x-predict-key": key}).status_code == 200
    assert client.get("/health").status_code == 200


def test_failure(client, service, monkeypatch):
    def fail(raw):
        raise RuntimeError("internal")

    monkeypatch.setattr(service.pipeline, "predict", fail)
    response = client.post("/predict", json=MINIMAL)
    assert response.status_code == 500
    assert response.json() == {"detail": "prediction failed"}


def test_edges(client, service):
    response = client.post("/predict", json=MINIMAL | dict(Name=" ", Description="CALL call me"))
    values = response.json()["features"]
    assert values["Age"] == 180 and values["State"] == 999
    assert values["has_name"] == 0 and values["desc_has_contact"] == 1
    assert values["desc_unique_ratio"] == 2 / 3
    assert values["breed1_freq"] == 0.0
    assert service.pipeline.display(2.5, .49) == {"days": 3, "label": "~3 days", "longWait": False}
    assert service.pipeline.display(2.5, .5) == {"days": None, "label": "100+ days", "longWait": True}


@pytest.mark.parametrize("score", [-1, 0, .4, 1])
def test_selection(score):
    labels = {k: {} for k in ("breeds", "colors", "sizes", "health", "species")}
    result = reasons.explain({"Age": 1}, None, labels, [score, 50])
    assert result["softened"] == (score < 1)
    assert bool(result["up"]) == (score > 0)
    assert bool(result["favor"]) == (score <= -1)


@pytest.mark.parametrize("feature,down,boundary,other", [
    ("Sterilized", False, 2, 1), ("Sterilized", True, 1, 2),
    ("desc_has_contact", False, 0, 1), ("desc_has_contact", True, 1, 0),
    ("desc_unique_ratio", False, .349, .35), ("desc_unique_ratio", True, .6, .599),
    ("Fee", True, 0, 1),
])
def test_conditions(feature, down, boundary, other):
    labels = {k: {} for k in ("breeds", "colors", "sizes", "health", "species")}
    text = reasons.render(feature, down, {feature: boundary}, None, labels)
    assert text == reasons.TEMPLATES[feature][down]
    fallback = reasons.render(feature, down, {feature: other}, None, labels)
    assert fallback.startswith("Their ")
