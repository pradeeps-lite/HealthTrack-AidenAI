# HealthTrack — AidenAI AI/ML Intern Build Round

A responsive patient symptom-tracking prototype built with **FastAPI, SQLAlchemy, SQLite, HTML, CSS and JavaScript**. Patients can record symptoms, review a chronological history, see a 30-day severity trend, and download a PDF summary for discussion with a healthcare professional.

> **Safety and privacy:** This is an assessment prototype, not a medical device and not a diagnostic tool. Use fictional/demo data only. Do not enter real patient information. Authentication, clinician authorization, consent, audit logging, encryption/key management, backups and applicable healthcare compliance must be implemented before production use.

## Features

- Patient symptom logs: patient ID, symptom description, severity (1–10), timestamp.
- Server-side validation for empty/whitespace descriptions, missing IDs and severity outside 1–10.
- Patient-specific history sorted oldest-to-newest (latest appears at the bottom).
- Daily average severity line chart over the preceding 30 days.
- Responsive dashboard with empty, loading, offline and error states.
- PDF patient report download including patient ID, reporting period, generation time, summary metrics, severity classification, timestamped symptom details and a clinical-use disclaimer.
- SQLite persistence and automated API tests.

## Project structure

HealthTrack_AidenAI/
├── backend/
│   ├── __init__.py
│   └── app/
│       ├── __init__.py
│       ├── database.py
│       ├── main.py
│       ├── models.py
│       └── schemas.py
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── tests/
│   ├── conftest.py
│   └── test_symptoms.py
├── .env.example
├── .gitignore
├── LICENSE
├── README.md
└── requirements.txt

## Run locally — simple steps

### 1. Extract the ZIP

Extract `HealthTrack_AidenAI.zip` to a folder you can find easily.

### 2. Open the project folder in VS Code

In VS Code, choose **File → Open Folder** and select `HealthTrack_AidenAI`.

### 3. Open the terminal

Choose **Terminal → New Terminal**. Make sure the terminal is in the project root (the folder containing `requirements.txt`).

### 4. Create a virtual environment

**Windows PowerShell**
```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, run this once in that terminal and activate again:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.venv\Scripts\Activate.ps1
```

**macOS / Linux**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 5. Install dependencies

```bash
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 6. Start HealthTrack

```bash
uvicorn backend.app.main:app --reload
```

Open **http://127.0.0.1:8000** in your browser. Keep the terminal running while you use the app.

- API health check: http://127.0.0.1:8000/api/health
- Interactive API docs: http://127.0.0.1:8000/docs

The database `healthtrack.db` is created automatically in the project root on first run.

### 7. Try the app

1. Keep the default demo patient ID `patient-001`, or enter a different ID and click **Load**.
2. Enter a symptom description.
3. Set severity from 1 to 10.
4. Click **Save Symptom**.
5. Add at least five entries with different timestamps to demonstrate history sorting.
6. Check the table and 30-day trend chart.
7. Open **Patient Report** and click **Download Patient Report (PDF)**.

The PDF button fetches the current patient's records from the API before creating the report. Use demo data only.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/symptoms` | Validate and save a symptom |
| `GET` | `/api/symptoms/{patient_id}` | Patient history, ascending timestamp |
| `GET` | `/api/symptoms/{patient_id}/trends` | Daily average severity for the last 30 days |

Example request:

```json
{
  "patient_id": "patient-001",
  "symptom_description": "Mild headache after lunch",
  "severity": 4
}
```

Successful creation returns **201 Created** with the saved record. Invalid data returns **422 Unprocessable Entity** with validation details. An unknown patient returns an empty list.

## Run tests

Stop the development server with `Ctrl+C`, then run:

```bash
python -m pytest -q
```

The test suite verifies at least five records with distinct timestamps, chronological retrieval, blank-description rejection, severity range validation, patient separation, unknown-patient handling and daily trend averaging.

## PDF report contents

- HealthTrack report heading and generated date/time.
- Patient ID and number of recorded entries.
- Average severity and most recent entry.
- Every symptom description, severity score and severity label (Mild 1–3, Moderate 4–6, Severe 7–10), timestamp and record ID.
- Footer disclaimer that patient-reported information is not a medical diagnosis.

# ⚠️ Important Notice – Data Storage & Usage

HealthTrack is an academic project developed for demonstration, testing, and educational purposes only.

The application currently uses SQLite for temporary data storage.

In the deployed Vercel environment, the database is stored in a temporary /tmp directory.

Data persistence is not guaranteed. Records may be lost when the serverless environment restarts, changes, or is redeployed.

Permanent database storage and long-term data management have not yet been implemented.

No real patient records or sensitive personal health information should be entered into this application.

Users are advised to use only sample, dummy, or test data while exploring the application.

This application is a prototype and is not intended for actual medical diagnosis, treatment, or emergency healthcare decisions.

Future Improvements

Integration with a managed PostgreSQL database for persistent storage.

Secure authentication and role-based access control.

Data encryption and improved privacy protection.

Reliable backup and recovery mechanisms.

Disclaimer: This project is intended solely for academic evaluation and technology demonstration. It must not be used to store, process, or manage real patient health information.

## Key engineering decisions

1. **FastAPI + Pydantic:** typed request/response contracts and server-side validation.
2. **SQLAlchemy + SQLite:** persistent relational storage with minimal local setup.
3. **Patient-scoped queries:** every history and trend query filters by patient ID.
4. **Stable chronological order:** timestamp ascending with record ID as a tie-breaker.
5. **UTC storage:** timestamps are normalized to UTC before persistence; the browser formats them in the viewer's local timezone.
6. **Daily aggregation:** records from the preceding 30 days are grouped by UTC calendar date; days without entries are omitted rather than plotted as zero.
7. **Safe rendering:** symptom descriptions are rendered as text, not interpreted as HTML.
8. **PDF generation:** the existing frontend's jsPDF export fetches fresh records from the API and creates a downloadable report in the browser.
9. **Prototype boundary:** no authentication or authorization is included; do not deploy this version for real patient data.

# AI Usage Disclosure

AI tools were used during the development of HealthTrack.

Tools Used: ChatGPT, Google Gemini for layout design

Areas where AI assistance was used:

Project architecture and application structure.

Assistance with FastAPI backend development and API implementation.

Frontend development and UI improvements.

Debugging deployment issues and configuring Vercel.

README documentation and project explanations.

Verification and modifications:

Reviewed and tested the application locally and after deployment.

Verified API functionality and symptom submission.

Tested the frontend and corrected deployment-related issues.

Reviewed the generated code and made changes to ensure the application met the assignment requirements.

# AI was used as a development assistant. The final application was tested and verified by the developer.
