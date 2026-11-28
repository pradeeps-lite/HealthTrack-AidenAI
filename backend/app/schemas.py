from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict, Field, field_validator

class SymptomCreate(BaseModel):
    patient_id: str = Field(min_length=1, max_length=80)
    symptom_description: str = Field(min_length=1, max_length=2000)
    severity: int = Field(ge=1, le=10)
    timestamp: datetime | None = None

    @field_validator("patient_id", "symptom_description")
    @classmethod
    def strip_and_reject_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty or whitespace.")
        return value

class SymptomRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    patient_id: str
    symptom_description: str
    severity: int
    timestamp: datetime

class TrendPoint(BaseModel):
    date: str
    average_severity: float
    entries: int

class TrendResponse(BaseModel):
    patient_id: str
    period_days: int
    points: list[TrendPoint]
