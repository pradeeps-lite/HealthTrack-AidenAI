from sqlalchemy import Column, DateTime, Integer, String, Text, Index
from .database import Base

class SymptomLog(Base):
    __tablename__ = "symptom_logs"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(String(80), nullable=False, index=True)
    symptom_description = Column(Text, nullable=False)
    severity = Column(Integer, nullable=False)
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)

    __table_args__ = (Index("ix_symptom_patient_timestamp", "patient_id", "timestamp"),)
