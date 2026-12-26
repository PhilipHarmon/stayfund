"""Frozen StayFund v2 inference."""
import json
import math
import os
import re
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd

if __package__:
    from .reasons import explain
else:
    from reasons import explain

HERE = Path(__file__).resolve().parent
MODELS = Path(os.getenv("MODELS_DIR", HERE.parent / "models"))
VERSION = "stayfund-v2-frozen"
LONG_WAIT_DISPLAY_THRESHOLD = 0.5


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


config = read(MODELS / "frozen_config.json")
FEATURES = config["features"]
CATEGORICALS = config["categorical_features"]
BREED_FREQ = read(MODELS / "breed1_freq.json")
calibration = read(MODELS / "calibration.json")
regressor = lgb.Booster(model_file=str(MODELS / "stayfund_v2_regressor.txt"))
classifier = lgb.Booster(model_file=str(MODELS / "stayfund_v2_classifier.txt"))
categories = read(HERE / "categories.json")
labels = read(HERE / "labels.json")


def validate():
    if len(FEATURES) != 25 or len(BREED_FREQ) != 176:
        raise ValueError("Unexpected feature or breed count")
    if len(categories) != 14 or categories.keys() != set(CATEGORICALS):
        raise ValueError("Incorrect categorical keys")
    levels = [categories[f] for f in FEATURES if f in categories]
    for model in (regressor, classifier):
        if model.num_feature() != 25 or model.feature_name() != FEATURES:
            raise ValueError("Frozen feature order mismatch")
        if model.pandas_categorical != levels:
            raise ValueError("Training categories mismatch")
    for key in ("days", "plong"):
        x, y = calibration[key + "_x"], calibration[key + "_y"]
        if not x or len(x) != len(y) or not np.all(np.diff(x) > 0):
            raise ValueError(f"Invalid {key} calibration")


validate()


def feature_values(raw):
    description = raw.get("Description") or ""
    tokens = re.findall(r"[a-z0-9]+", description.lower())
    values = dict(
        raw,
        Age=min(180, max(0, raw["Age"])),
        has_name=int(bool((raw.get("Name") or "").strip())),
        is_mixed_breed=int(raw["Breed2"] != 0),
        color_count=sum(raw[f"Color{i}"] > 0 for i in (1, 2, 3)),
        breed1_freq=BREED_FREQ.get(str(raw["Breed1"]), 0.0),
        desc_unique_ratio=len(set(tokens)) / len(tokens) if tokens else 0.0,
        desc_has_contact=int(bool(re.search(
            r"whatsapp|wechat|\bcall\b|\bsms\b|phone|contact|\d{7,}", description, re.I
        ))),
    )
    return {key: values[key] for key in FEATURES}


def build_features(raw):
    values = feature_values(raw)
    frame = pd.DataFrame([values], columns=FEATURES)
    for key in CATEGORICALS:
        frame[key] = pd.Categorical(frame[key], categories=categories[key])
    # Preserve unseen IDs for JSON even when pandas encodes them as missing.
    frame.attrs["values"] = values
    return frame


def calibrate(key, value, upper):
    result = np.interp(value, calibration[key + "_x"], calibration[key + "_y"])
    return float(np.clip(result, 0, upper))


def display(days, probability):
    if probability >= LONG_WAIT_DISPLAY_THRESHOLD:
        return {"longWait": True, "label": "100+ days", "days": None}
    rounded = math.floor(days + 0.5)
    return {"longWait": False, "label": f"~{rounded} days", "days": rounded}


def predict(raw):
    frame = build_features(raw)
    raw_days = max(0.0, float(regressor.predict(frame)[0]))
    raw_plong = float(classifier.predict(frame)[0][4])
    days = calibrate("days", raw_days, 100)
    probability = calibrate("plong", raw_plong, 1)
    values = frame.attrs["values"]
    return {
        "modelVersion": VERSION, "features": values,
        "rawDays": raw_days, "rawPlong": raw_plong,
        "calDays": days, "calPlong": probability,
        "display": display(days, probability),
        "reasons": explain(values, raw.get("Name"), labels,
                           regressor.predict(frame, pred_contrib=True)[0]),
    }
