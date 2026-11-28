from datetime import datetime, timedelta, timezone

def test_create_and_retrieve_five_sorted_records(client):
    patient = "assessment-patient"
    base = datetime.now(timezone.utc) - timedelta(days=5)
    for index in [4, 1, 3, 0, 2]:
        response = client.post("/api/symptoms", json={
            "patient_id": patient,
            "symptom_description": f"Symptom {index}",
            "severity": index + 1,
            "timestamp": (base + timedelta(hours=index)).isoformat(),
        })
        assert response.status_code == 201
    response = client.get(f"/api/symptoms/{patient}")
    assert response.status_code == 200
    records = response.json()
    assert len(records) == 5
    timestamps = [item["timestamp"] for item in records]
    assert timestamps == sorted(timestamps)
    assert len(set(timestamps)) == 5

def test_rejects_blank_description(client):
    response = client.post("/api/symptoms", json={
        "patient_id": "p1", "symptom_description": "   ", "severity": 4
    })
    assert response.status_code == 422

def test_rejects_severity_outside_range(client):
    for severity in [0, 11, -1]:
        response = client.post("/api/symptoms", json={
            "patient_id": "p1", "symptom_description": "Headache", "severity": severity
        })
        assert response.status_code == 422

def test_patient_data_is_separated(client):
    for patient in ["p1", "p2"]:
        client.post("/api/symptoms", json={
            "patient_id": patient, "symptom_description": "Fatigue", "severity": 3
        })
    assert len(client.get("/api/symptoms/p1").json()) == 1
    assert client.get("/api/symptoms/p1").json()[0]["patient_id"] == "p1"

def test_unknown_patient_returns_empty_list(client):
    assert client.get("/api/symptoms/no-such-patient").json() == []

def test_trends_group_daily_average(client):
    day = datetime.now(timezone.utc).replace(hour=9, minute=0, second=0, microsecond=0)
    for severity in [2, 4]:
        client.post("/api/symptoms", json={
            "patient_id": "trend-patient", "symptom_description": "Test",
            "severity": severity, "timestamp": day.isoformat()
        })
    result = client.get("/api/symptoms/trend-patient/trends").json()
    assert result["period_days"] == 30
    assert len(result["points"]) == 1
    assert result["points"][0]["average_severity"] == 3.0
    assert result["points"][0]["entries"] == 2
