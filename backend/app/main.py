from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import SymptomLog
from .schemas import SymptomCreate, SymptomRead, TrendPoint, TrendResponse

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HealthTrack API",
    description="Patient-reported symptom tracking assessment prototype.",
    version="1.0.0",
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_DIR = PROJECT_ROOT / "frontend"
app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

@app.get("/", include_in_schema=False)
def home():
    return FileResponse(FRONTEND_DIR / "index.html")

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "HealthTrack"}

@app.post("/api/symptoms", response_model=SymptomRead, status_code=201)
def create_symptom(payload: SymptomCreate, db: Session = Depends(get_db)):
    created_at = payload.timestamp or datetime.now(timezone.utc)
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    record = SymptomLog(
        patient_id=payload.patient_id,
        symptom_description=payload.symptom_description,
        severity=payload.severity,
        timestamp=created_at.astimezone(timezone.utc).replace(tzinfo=None),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record

@app.get("/api/symptoms/{patient_id}", response_model=list[SymptomRead])
def get_patient_symptoms(patient_id: str, db: Session = Depends(get_db)):
    patient_id = patient_id.strip()
    if not patient_id:
        raise HTTPException(status_code=422, detail="Patient ID cannot be empty.")
    return (
        db.query(SymptomLog)
        .filter(SymptomLog.patient_id == patient_id)
        .order_by(SymptomLog.timestamp.asc(), SymptomLog.id.asc())
        .all()
    )

@app.get("/api/symptoms/{patient_id}/trends", response_model=TrendResponse)
def get_patient_trends(patient_id: str, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    cutoff = now - timedelta(days=30)
    records = (
        db.query(SymptomLog)
        .filter(SymptomLog.patient_id == patient_id, SymptomLog.timestamp >= cutoff)
        .order_by(SymptomLog.timestamp.asc())
        .all()
    )
    grouped = defaultdict(list)
    for record in records:
        grouped[record.timestamp.date().isoformat()].append(record.severity)
    points = [
        TrendPoint(
            date=day,
            average_severity=round(sum(values) / len(values), 2),
            entries=len(values),
        )
        for day, values in sorted(grouped.items())
    ]
    return TrendResponse(patient_id=patient_id, period_days=30, points=points)
