import os
from secrets import compare_digest

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

if __package__:
    from . import pipeline
else:
    import pipeline

app = FastAPI()


class Listing(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    Name: str | None = None
    Type: int
    Breed1: int
    Breed2: int = 0
    Gender: int
    Color1: int
    Color2: int = 0
    Color3: int = 0
    Age: int
    MaturitySize: int
    FurLength: int
    Vaccinated: int
    Dewormed: int
    Sterilized: int
    Health: int
    Quantity: int = Field(1, ge=1)
    Fee: int = Field(0, ge=0)
    State: int
    PhotoAmt: int = Field(0, ge=0, le=30)
    VideoAmt: int = Field(0, ge=0, le=8)
    Description: str | None = None


@app.middleware("http")
async def check_key(request: Request, call_next):
    key = os.getenv("PREDICT_KEY")
    if key and request.method == "POST" and request.url.path == "/predict":
        supplied = request.headers.get("x-predict-key", "")
        if not compare_digest(key.encode(), supplied.encode()):
            return JSONResponse({"detail": "invalid predict key"}, status_code=401)
    return await call_next(request)


@app.get("/health")
def health():
    return {"status": "ok", "modelVersion": pipeline.VERSION, "features": len(pipeline.FEATURES)}


@app.post("/predict")
def predict(listing: Listing):
    try:
        return JSONResponse(pipeline.predict(listing.model_dump()))
    except Exception as error:
        raise HTTPException(500, "prediction failed") from error
