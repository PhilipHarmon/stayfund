"""T-V1: the committed seed came from train.csv through the frozen pipeline.

Reviewer-run, from the repo root:
    .venv/bin/python -m pytest tools/test_seed_provenance.py -q
"""
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "scripts")]
import make_seed  # noqa: E402
from predict import pipeline  # noqa: E402


@pytest.mark.skipif(not make_seed.OUT.is_file(),
                    reason="PROVISIONAL: scripts/seed.json not generated yet")
@pytest.mark.skipif(not make_seed.TRAIN.is_file(),
                    reason="PROVISIONAL: train.csv absent; set STAYFUND_RESEARCH_DIR")
def test_v1_provenance():
    source = {row["PetID"]: row for row in make_seed.read_rows()}  # descriptions scrubbed
    records = json.loads(make_seed.OUT.read_text(encoding="utf-8"))
    assert len(records) == 60
    for record in records:
        pet = record["petId"]
        assert pet in source, f"{pet}: not in train.csv"
        raw = make_seed.raw_fields(source[pet])
        fresh = pipeline.predict(raw)
        stored = record["prediction"]
        assert {key: record[key] for key in raw} == raw, f"{pet}: raw fields"
        assert stored["features"] == pytest.approx(fresh["features"], abs=1e-9), f"{pet}: features"
        assert stored["calDays"] == pytest.approx(fresh["calDays"], abs=0.1), f"{pet}: calDays"
        assert stored["calPlong"] == pytest.approx(fresh["calPlong"], abs=0.005), f"{pet}: calPlong"
        for key in ("longWait", "label"):
            assert stored["display"][key] == fresh["display"][key], f"{pet}: display.{key}"
        for side in ("up", "favor"):
            assert ([reason["feature"] for reason in stored["reasons"][side]]
                    == [reason["feature"] for reason in fresh["reasons"][side]]), f"{pet}: {side}"
        price = record["pricing"]
        basis = 100 if fresh["display"]["longWait"] else fresh["calDays"]
        assert price["costBasisDays"] == pytest.approx(basis, abs=0.1), f"{pet}: basis"
        assert price["longWait"] == fresh["display"]["longWait"], f"{pet}: pricing.longWait"
        assert price["fundsRaised"] == 0, f"{pet}: fundsRaised"


# Invented contact details, so the scrub can be checked without train.csv.
@pytest.mark.parametrize("text,expected", [
    ("Call 012-3456789 now", "Call   now"),
    ("Call 012 345 6789 now", "Call   now"),
    ("Call 011-1234 5678 now", "Call   now"),
    ("Call 0 1 2 3 4 5 6 7 8 9 now", "Call   now"),
    ("Call +60 12-345 6789 now", "Call   now"),
    ("Call +6012-3456789 now", "Call   now"),
    ("Call 6012 3456789 now", "Call   now"),
    ("Call (03) 1234 5678 now", "Call   now"),
    ("Call 12-3456789 now", "Call   now"),
    ("Call 0123456789/0198765432 now", "Call  /  now"),
    ("Mail a.b@example.com.my today", "Mail   today"),
    ("Mail ab @ example.com today", "Mail   today"),
    ("Mail ab(at)example(dot)com today", "Mail   today"),
    ("See https://example.com/x?y=1 ok", "See   ok"),
    ("See www.example.my ok", "See   ok"),
    ("See facebook.com/some.page ok", "See   ok"),
    ("See wa.me/60123456789 ok", "See   ok"),
    ("wechat id: some_user99 thanks", "wechat id:   thanks"),
    ("Follow @some_user99 please", "Follow   please"),
    ("Whatsapp: 012-345 6789 Ann", "Whatsapp:   Ann"),
])
def test_scrub_removes_contacts(text, expected):
    scrubbed, count = make_seed.scrub(text)
    assert scrubbed == expected
    assert count == text.count("/01") + 1


@pytest.mark.parametrize("text", [
    "Born 05-06-2013, 3 months old, RM 150 fee.",
    "Found 12/05/2013 at 10.30 am. Weighs 4.5 kg, 2 of 3 left.",
    "Friendly dog.My neighbour feeds him @ night. Call or whatsapp me.",
    "Vaccinated 3 times (2012, 2013), dewormed 1-2 weeks ago.",
])
def test_scrub_keeps_ordinary_text(text):
    assert make_seed.scrub(text) == (text, 0)
