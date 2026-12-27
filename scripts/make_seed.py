"""Generate scripts/seed.json from train.csv (Phase 1 build sheet, Step 5).

Reviewer-run: needs data/train.csv under STAYFUND_RESEARCH_DIR. Predictions come
only from predict/pipeline.py. Same inputs give the same bytes.
"""
import json
import os
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from predict import pipeline  # noqa: E402

RESEARCH = Path(os.getenv("STAYFUND_RESEARCH_DIR", "~/workspace/research/ai-fur-good")).expanduser()
TRAIN = RESEARCH / "data/train.csv"
OUT = ROOT / "scripts/seed.json"

QUOTAS = {4: 24, 3: 12, 2: 12, 1: 8, 0: 4}  # AdoptionSpeed class -> picks, in output order
MIN_STATES = 8
MIN_PER_SPECIES = 24
MISSING = {"", "nan", "na", "n/a", "null"}
TEXT = ("Name", "Description")
FIELDS = """Name Type Breed1 Breed2 Gender Color1 Color2 Color3 Age MaturitySize
FurLength Vaccinated Dewormed Sterilized Health Quantity Fee State PhotoAmt
VideoAmt Description""".split()
DERIVED = {
    "hasName": "has_name", "isMixedBreed": "is_mixed_breed", "colorCount": "color_count",
    "breed1Freq": "breed1_freq", "descUniqueRatio": "desc_unique_ratio",
    "descHasContact": "desc_has_contact",
}
DISPLAY = {
    "name": "Name", "type": "Type", "gender": "Gender", "ageMonths": "Age",
    "size": "MaturitySize", "furLength": "FurLength", "fee": "Fee",
    "vaccinated": "Vaccinated", "dewormed": "Dewormed", "sterilized": "Sterilized",
    "health": "Health", "quantity": "Quantity", "state": "State", "description": "Description",
}

# Step 4 formulas for generation only. api/src/lib/pricing.js is the runtime source
# of truth, and the loader rejects any record on which the two disagree.
DAILY_COST = {1: 2.50, 2: 1.90}
SIZE_MULT = {0: 1.00, 1: 0.85, 2: 1.00, 3: 1.25, 4: 1.50}
LONG_WAIT_P = 0.5
LONG_WAIT_BASIS_DAYS = 100


# --- §5.2 contact scrub. Order matters: emails before domains, phones before handles.
SEP = r"[^\S\r\n]?[-.()–—_*]{0,2}[^\S\r\n]?"


def digits(count):
    return rf"(?:{SEP}\d){{{count}}}"


EMAIL = re.compile(
    r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"
    r"|[\w.+-]+\s?@\s?[\w-]+\s?\.\s?(?:com|net|org)(?:\.[a-z]{2})?\b"
    r"|[\w.+-]+\s?[(\[]\s?at\s?[)\]]\s?[\w-]+\s?(?:\.|[(\[]\s?dot\s?[)\]])\s?[a-z]{2,}(?:\.[a-z]{2})?\b",
    re.I)
URL = re.compile(
    r"(?:https?://|www\.)\S+"
    r"|\b(?:[a-z0-9-]+\.)+(?:com|net|org|biz|info)(?:\.[a-z]{2})?\b(?:/\S*)?"
    r"|\b(?:[a-z0-9-]+\.)+(?:my|me|ly|gl|co|be|cc|tv|io)/\S+",
    re.I)
PHONE = re.compile(
    # +60 12-345 6789 and other international forms
    rf"\+\s?\d{digits('7,14')}"
    # Malaysian mobile and landline, optional 6 prefix; dates such as 05-06-2013 excluded
    rf"|(?<![A-Za-z0-9])(?!\d{{1,2}}[-/.]\d{{1,2}}[-/.]\d{{2,4}}\b)\(?(?:6{SEP})?[0Oo]"
    rf"(?:{SEP}1{SEP}[15]{digits('7,8')}|{SEP}1{SEP}[02-9]{digits('7')}|{SEP}[3-9]{digits('7,8')})"
    # leading zero dropped, or any other long digit run
    r"|(?<!\d)\d{2,4}-\d{6,8}(?!\d)"
    r"|(?<!\d)\d{2,4}[-. ]\d{3,4}[-. ]\d{4}(?!\d)"
    r"|(?<!\d)\d{7,}(?!\d)")
LABELLED = re.compile(
    r"\b(?:instagram|insta|ig|facebook|fb|twitter|we\s?chat|weixin|line|telegram|whats\s?app"
    r"|skype|kik|bbm|pin)\b"
    r"(?:\s?(?:id|pin|username|user\s?name)\b\s?[:=]?|\s?[:=])\s?(?P<handle>@?\w[\w.\-]{2,})",
    re.I)
MENTION = re.compile(r"(?<![\w@])@(?=[\w.]*[A-Za-z])[\w.]{3,}")


def scrub(text):
    """Return the text with each contact detail replaced by one space, and the count."""
    total = 0
    for pattern in (EMAIL, URL, PHONE):
        text, count = pattern.subn(" ", text)
        total += count

    def drop_handle(match):  # keep the label ("wechat id:"), drop only the handle
        start = match.start("handle") - match.start()
        return match.group()[:start] + " "

    text, count = LABELLED.subn(drop_handle, text)
    total += count
    text, count = MENTION.subn(" ", text)
    return text, total + count


# --- §5.1 reading and §5.3 eligibility
def is_missing(value):
    return value.strip().lower() in MISSING


def read_rows(path=TRAIN):
    """Every train.csv row as text, descriptions scrubbed, with its scrub count."""
    if not path.is_file():
        raise SystemExit(f"train.csv not found at {path}; set STAYFUND_RESEARCH_DIR")
    frame = pd.read_csv(path, dtype=str, keep_default_na=False, na_filter=False)
    rows = frame.to_dict("records")
    for row in rows:
        row["Description"], row["scrubbed"] = scrub(row["Description"])
    return rows


def integer(row, field):
    number = float(row[field])  # PhotoAmt is written as "2.0"
    if not number.is_integer():
        raise SystemExit(f"{row['PetID']}: {field} is not a whole number: {row[field]!r}")
    return int(number)


def raw_fields(row):
    """The 21 fields exactly as the pipeline receives them."""
    return {
        field: (None if is_missing(row[field]) else row[field]) if field in TEXT
        else integer(row, field)
        for field in FIELDS
    }


def eligible(row):
    return (not is_missing(row["Name"]) and not is_missing(row["Description"])
            and float(row["PhotoAmt"]) >= 1)


# --- §5.4 selection
def round_robin(pool, quota):
    states = defaultdict(list)
    for row in sorted(pool, key=lambda row: row["PetID"]):
        states[integer(row, "State")].append(row)
    queues = [iter(states[state]) for state in sorted(states)]
    picks = []
    while len(picks) < quota:
        for queue in queues:
            row = next(queue, None)
            if row is not None and len(picks) < quota:
                picks.append(row)
    return picks


def select(rows):
    pools = defaultdict(list)
    for row in filter(eligible, rows):
        pools[integer(row, "AdoptionSpeed")].append(row)
    for speed, quota in QUOTAS.items():
        if len(pools[speed]) < quota:
            raise SystemExit(f"class {speed} pool too small: {len(pools[speed])} < {quota}")
    return [row for speed, quota in QUOTAS.items() for row in round_robin(pools[speed], quota)]


# --- Appendix B record
def joined(names, ids):
    return " / ".join(names[str(i)] for i in ids if i)


def pricing(raw, days, probability):
    daily = DAILY_COST[raw["Type"]] * SIZE_MULT[raw["MaturitySize"]] * raw["Quantity"]
    long_wait = probability >= LONG_WAIT_P
    basis = LONG_WAIT_BASIS_DAYS if long_wait else days
    remaining = daily * basis
    return {
        "dailyCost": daily, "remainingCost": remaining, "fundsRaised": 0,
        "needScore": max(0, remaining), "longWait": long_wait,
        "costBasisDays": basis, "pricedAt": None,
    }


def build_record(row, order):
    raw = raw_fields(row)
    result = pipeline.predict(raw)
    copied = ("rawDays", "rawPlong", "calDays", "calPlong", "display", "reasons", "modelVersion")
    return {
        **raw,
        "petId": row["PetID"],
        "seedOrder": order,
        **{key: raw[field] for key, field in DISPLAY.items()},
        "breed": joined(pipeline.labels["breeds"], (raw["Breed1"], raw["Breed2"])),
        "color": joined(pipeline.labels["colors"], (raw["Color1"], raw["Color2"], raw["Color3"])),
        # predictedAt and pricedAt stay null so the file is reproducible; the loader sets them.
        "prediction": {
            "features": result["features"],
            "derived": {key: result["features"][name] for key, name in DERIVED.items()},
            **{key: result[key] for key in copied},
            "predictedAt": None,
        },
        "pricing": pricing(raw, result["calDays"], result["calPlong"]),
    }


# --- §5.5 assertions
def words(text):
    return dict.fromkeys(text.split())


REASON = words("feature contributionDays text")
SHAPE = {
    **dict.fromkeys(FIELDS), **dict.fromkeys(DISPLAY),
    **words("petId seedOrder breed color"),
    "prediction": {
        **words("rawDays rawPlong calDays calPlong modelVersion predictedAt"),
        "features": dict.fromkeys(pipeline.FEATURES), "derived": dict.fromkeys(DERIVED),
        "display": words("longWait label days"),
        "reasons": {"up": [REASON], "favor": [REASON], "softened": None},
    },
    "pricing": words(
        "dailyCost remainingCost fundsRaised needScore longWait costBasisDays pricedAt"),
}


def unexpected(value, shape, where=""):
    """Paths of anything in value that the Appendix B allowlist does not name."""
    if isinstance(value, dict):
        if not isinstance(shape, dict):
            return [where]
        return [path for key, item in value.items() for path in (
            unexpected(item, shape[key], f"{where}.{key}") if key in shape else [f"{where}.{key}"])]
    if isinstance(value, list):
        if not isinstance(shape, list):
            return [where]
        return [path for item in value for path in unexpected(item, shape[0], where + "[]")]
    return []


def require(condition, message):
    if not condition:  # not assert: python -O must not skip these
        raise SystemExit(f"seed assertion failed: {message}")


def verify(picks, records):
    classes = Counter(integer(row, "AdoptionSpeed") for row in picks)
    require(classes == QUOTAS, f"class counts {dict(classes)}, expected {QUOTAS}")
    ids = {record["petId"] for record in records}
    require(len(ids) == len(records) == 60, f"{len(ids)} distinct PetIDs, expected 60")
    states = {record["State"] for record in records}
    require(len(states) >= MIN_STATES, f"{len(states)} distinct states, need {MIN_STATES}")
    species = Counter(pipeline.labels["species"][str(record["Type"])] for record in records)
    for name in ("Dog", "Cat"):
        require(species[name] >= MIN_PER_SPECIES,
                f"{species[name]} {name} records, need {MIN_PER_SPECIES}")
    for record in records:
        pet = record["petId"]
        for field in TEXT:
            require(record[field] is not None, f"{pet} has no {field}")
        for field in ("breed", "color"):
            require(record[field], f"{pet} has no {field} label")
        reasons = record["prediction"]["reasons"]
        require(reasons["up"] or reasons["favor"], f"{pet} has no reasons")
        extra = unexpected(record, SHAPE)
        require(not extra, f"{pet} has keys outside the allowlist: {extra}")
    return classes, states, species


def main():
    rows = read_rows()
    picks = select(rows)
    records = [build_record(row, order) for order, row in enumerate(picks)]
    classes, states, species = verify(picks, records)
    OUT.write_text(json.dumps(records, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
                   encoding="utf-8")
    long_wait = sum(record["pricing"]["longWait"] for record in records)
    print("class counts:", {speed: classes[speed] for speed in QUOTAS})
    print("distinct states:", len(states), sorted(states))
    print("species:", dict(species))
    print("long-wait records:", long_wait)
    print("scrub: ON; replacements in the 60 selected:", sum(row["scrubbed"] for row in picks),
          "| in all of train.csv:", sum(row["scrubbed"] for row in rows))
    print("all assertions passed; wrote", OUT.relative_to(ROOT), len(records), "records")


if __name__ == "__main__":
    main()
