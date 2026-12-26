"""Generate the independent contract using the external training transforms."""
import importlib.util
import json
import math
import os
import sys
from pathlib import Path
from unittest.mock import patch

import lightgbm as lgb
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
OUT = ROOT / "predict"
RESEARCH = Path(os.getenv("STAYFUND_RESEARCH_DIR", "~/workspace/research/ai-fur-good")).expanduser()
DATA = RESEARCH / "data"
CASES = {
    "train_long_wait_dog": "1fd342e17",
    "train_fast_kitten": "6296e909a",
    "train_mid_dog": "ab599a6ac",
    "train_no_name": "d24c30b4b",
    "train_group_listing": "4a9793dfb",
}
FIELDS = """Name Type Breed1 Breed2 Gender Color1 Color2 Color3 Age MaturitySize
FurLength Vaccinated Dewormed Sterilized Health Quantity Fee State PhotoAmt
VideoAmt Description""".split()


def training_module():
    path = RESEARCH / "notebooks/model_v2.py"
    spec = importlib.util.spec_from_file_location("model_v2", path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    sys.dont_write_bytecode = True
    spec.loader.exec_module(module)
    return module


def transformed(module, rows):
    # Feed the real loader an in-memory CSV equivalent, including both edges.
    # No synthetic row may change the vocabulary used for booster prediction.
    read_csv = pd.read_csv

    def supply(path, *args, **kwargs):
        if Path(path).name == "train.csv":
            return rows.copy()
        return read_csv(path, *args, **kwargs)

    with patch.object(pd, "read_csv", supply):
        result = module.load()
    frames = result if isinstance(result, tuple) else (result,)
    frame = next(f for f in frames if isinstance(f, pd.DataFrame) and "has_name" in f)
    if len(frame) != len(rows):
        raise ValueError("Training loader changed row count")
    if "PetID" in frame and frame.PetID.tolist() != rows.PetID.tolist():
        raise ValueError("Training loader changed PetID order")
    return frame


def expected(frame, features, reg, clf, maps):
    raw = max(float(reg.predict(frame)[0]), 0.0)
    risk = float(clf.predict(frame)[0, 4])
    days = float(np.interp(raw, maps["days_x"], maps["days_y"]).clip(0, 100))
    probability = float(np.interp(risk, maps["plong_x"], maps["plong_y"]).clip(0, 1))
    long = probability >= 0.5
    count = None if long else math.floor(days + 0.5)
    # The strongest positive wins both the normal and softened selection.
    scores = reg.predict(frame, pred_contrib=True)[0, :-1]
    top = frame.columns[scores.argmax()] if scores.max() > 0 else None
    return {
        "features": features, "rawDays": raw, "rawPlong": risk,
        "calDays": days, "calPlong": probability,
        "display": {"longWait": long, "days": count,
                    "label": "100+ days" if long else f"~{count} days"},
        "topUpFeature": top,
    }


def main():
    train = pd.read_csv(DATA / "train.csv")
    indices = {}
    for case, pet in CASES.items():
        matches = train.index[train.PetID == pet]
        if len(matches) != 1:
            raise SystemExit(f"{case}: expected one PetID {pet}, found {len(matches)}")
        indices[case] = matches[0]

    def model_json(name):
        return json.loads((MODELS / name).read_text())

    config = model_json("frozen_config.json")
    freq = model_json("breed1_freq.json")
    maps = model_json("calibration.json")
    categories = {k: sorted(train[k].unique().tolist()) for k in config["categorical_features"]}
    breeds = pd.read_csv(DATA / "breed_labels.csv").set_index("BreedID")
    colors = pd.read_csv(DATA / "color_labels.csv").set_index("ColorID")
    labels = {
        "breeds": breeds.BreedName.to_dict(), "colors": colors.ColorName.to_dict(),
        "species": {1: "Dog", 2: "Cat"},
        "sizes": {0: "Not sure", 1: "Small", 2: "Medium", 3: "Large", 4: "Extra large"},
        "health": {1: "Healthy", 2: "Minor injury", 3: "Serious injury"},
    }
    if (len(categories), len(labels["breeds"]), len(labels["colors"])) != (14, 307, 7):
        raise ValueError("Incorrect category or label counts")

    mid = train.iloc[indices["train_mid_dog"]].to_dict()
    edges = [
        dict(mid, PetID="edge_unseen_breed", Breed1=2, Type=int(breeds.at[2, "Type"])),
        dict(mid, PetID="edge_empty_text", Name=np.nan, Description=""),
    ]
    rows = pd.concat([train, pd.DataFrame(edges)], ignore_index=True)
    indices.update({row["PetID"]: len(train) + i for i, row in enumerate(edges)})
    module = training_module()
    engineered = transformed(module, rows)
    reg = lgb.Booster(model_file=str(MODELS / "stayfund_v2_regressor.txt"))
    clf = lgb.Booster(model_file=str(MODELS / "stayfund_v2_classifier.txt"))
    cases = []
    for case, index in indices.items():
        row = rows.iloc[index]
        raw = {k: (None if pd.isna(row[k]) else str(row[k])) if k in ("Name", "Description")
               else int(row[k]) for k in FIELDS}
        values = engineered.iloc[index]
        features = {}
        for k in config["features"]:
            if k == "breed1_freq":
                features[k] = freq.get(str(raw["Breed1"]), 0.0)
            elif k == "desc_has_contact":
                features[k] = int(bool(module.CONTACT_RE.search(raw["Description"] or "")))
            elif k == "desc_unique_ratio":
                features[k] = float(values[k])
            else:
                features[k] = int(values[k])
        frame = pd.DataFrame([features])
        for k, levels in categories.items():
            frame[k] = pd.Categorical(frame[k], categories=levels)
        record = {"id": case, "input": raw, "expected": expected(frame, features, reg, clf, maps)}
        if case in CASES:
            record["AdoptionSpeed"] = int(row.AdoptionSpeed)
        cases.append(record)

    assert len(cases) == 7
    assert cases[-2]["expected"]["features"]["breed1_freq"] == 0.0
    empty = cases[-1]["expected"]["features"]
    assert empty["has_name"] == empty["desc_unique_ratio"] == empty["desc_has_contact"] == 0
    for name, payload in (("categories.json", categories), ("labels.json", labels),
                          ("tests/fixtures.json", cases)):
        (OUT / name).write_text(json.dumps(payload, indent=2, allow_nan=False) + "\n")
        print(name, len(payload))


if __name__ == "__main__":
    main()
