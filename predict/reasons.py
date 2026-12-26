"""Reason text from app spec §5.5, in up/favor order."""

TEMPLATES = {
    "Age": (
        "Age works against {name}: at {Age} months old, they're past the young-animal window when most adoptions happen.",
        "Youth helps: at {Age} months old, {name} is in the age range that usually finds a home fastest.",
    ),
    "PhotoAmt": (
        "Only {PhotoAmt} photo(s) on the listing — listings with more photos tended to be adopted sooner.",
        "{PhotoAmt} photos on the listing — well-photographed listings tended to move faster.",
    ),
    "breed1_freq": (
        "A less commonly listed breed — rarer breeds in the data tended to wait longer than the popular ones.",
        "A commonly listed breed — familiar breeds tended to find homes sooner.",
    ),
    "Breed1": (
        "{BreedName} listings tended to wait longer than average in the training data.",
        "{BreedName} listings tended to be adopted faster than average in the training data.",
    ),
    "is_mixed_breed": (
        "Listed as a mixed breed — mixed-breed listings tended to wait longer than single-breed ones.",
        "A recognised single breed, which tended to help.",
    ),
    "Color1": (
        "Coat color plays a quiet role: {ColorName} animals tended to wait longer in the data.",
        "{ColorName} coats tended to be adopted a little faster in the data.",
    ),
    "MaturitySize": (
        "Expected to grow {SizeLabel} — larger animals tended to wait longer.",
        "Expected adult size ({SizeLabel}) tended to help listings move.",
    ),
    "Quantity": (
        "One of {Quantity} animals listed together — group listings tended to take longer to place.",
        None,
    ),
    "Sterilized": (
        "Not yet sterilized — sterilized animals tended to be adopted sooner.",
        "Already sterilized — that tended to shorten waits.",
    ),
    "Health": (
        "Has a health issue noted ({HealthLabel}) — those listings tended to wait longer while they healed.",
        "Listed in good health, which tended to help.",
    ),
    "desc_has_contact": (
        "The listing text has no contact cue (no phone/WhatsApp mention) — listings that made contacting easy tended to move faster.",
        "The listing text includes a contact cue, which tended to help it move.",
    ),
    "desc_unique_ratio": (
        "A very generic description — similar wording appears across many listings, and those tended to wait longer.",
        "A distinctive, detailed description — those listings tended to do better.",
    ),
    "Fee": (
        "An adoption fee of RM {Fee} is attached — fee listings tended to wait longer than free ones.",
        "No adoption fee — free listings tended to move faster.",
    ),
    "Type": (
        "{Species} listings in this data waited longer on average.",
        "{Species} listings in this data were adopted faster on average.",
    ),
    "fallback": (
        "Their {FeatureLabel} ({ValueLabel}) is a profile the model associates with longer waits.",
        "Their {FeatureLabel} ({ValueLabel}) is a profile the model associates with shorter waits.",
    ),
}


def render(feature, down, values, name, labels):
    value = values[feature]
    key = "Breed1" if feature == "Breed2" else feature
    pair = TEMPLATES.get(key, TEMPLATES["fallback"])
    template = pair[down]
    if ((key == "Sterilized" and value != (1 if down else 2))
            or (key == "desc_has_contact" and value != int(down))
            or (key == "desc_unique_ratio" and not (value >= .6 if down else value < .35))
            or (key == "Fee" and down and value != 0)):
        template = None

    def label(group):
        return labels[group].get(str(value), str(value))

    return (template or TEMPLATES["fallback"][down]).format(
        **values, name=(name or "").strip() or "This animal",
        BreedName=label("breeds"), ColorName=label("colors"),
        SizeLabel=label("sizes"), HealthLabel=label("health"),
        Species=label("species"), FeatureLabel=feature.replace("_", " "),
        ValueLabel=value,
    )


def explain(values, name, labels, contributions):
    scores = dict(zip(values, contributions[:-1], strict=True))
    ordered = sorted(scores, key=scores.get, reverse=True)
    up = [k for k in ordered if scores[k] >= 1][:3]
    favor = sorted((k for k in scores if scores[k] <= -1), key=scores.get)[:2]
    softened = not up
    if softened:
        up = [k for k in ordered if scores[k] > 0][:1]

    def reason(key):
        return {"feature": key, "contributionDays": round(float(scores[key]), 1),
                "text": render(key, bool(scores[key] < 0), values, name, labels)}

    return {"up": list(map(reason, up)), "favor": list(map(reason, favor)),
            "softened": softened}
