<<<<<<< HEAD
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

```text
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
```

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

**Important:** Severity labels are simple UI groupings for this prototype and are not clinical triage categories. The PDF is a patient-reported summary, not a clinical assessment or diagnosis.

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

## AI usage disclosure

Update this section so it accurately reflects your final work and the tools you actually used before submitting.

- **AI tool used:** ChatGPT (OpenAI, GPT-6).
- **Parts AI assisted with:** reviewing the supplied frontend and project notes; scaffolding the missing FastAPI backend; drafting SQLAlchemy models, Pydantic validation, API routes, pytest cases, README/setup instructions and the demo outline; reviewing the PDF report feature.
- **What I must personally verify:** install dependencies on my machine; start the server; add and retrieve at least five records; try blank descriptions and severity values outside 1–10; inspect chronological ordering and chart output; download and open the PDF; run the complete test suite; review and understand the code before recording the walkthrough.
- **Changes/verification:** record any changes you make after testing here. Do not claim a test passed unless you personally ran it and confirmed the result.
- **Other tools:** list any additional AI tools used (or state “None”).

## GitHub submission

1. Create a **public** repository named `healthtrack-aidenai` on GitHub.
2. Do not upload `.venv/`, `.env`, `*.db`, personal data or generated reports.
3. From the project root:

```bash
git init
git add .
git commit -m "Build HealthTrack symptom tracking application"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/healthtrack-aidenai.git
git push -u origin main
```

Replace `YOUR-USERNAME` with your GitHub username. If Git says the remote already exists, use `git remote set-url origin https://github.com/YOUR-USERNAME/healthtrack-aidenai.git`.

Suggested follow-up commits:
- `test: cover symptom validation and patient history`
- `feat: add patient symptom PDF report export`
- `docs: add setup instructions and AI usage disclosure`

## 10-minute screen-share demo plan

| Time | What to show |
|---|---|
| 0:00–0:45 | Introduce HealthTrack and explain the patient problem it solves. |
| 0:45–2:00 | Show the dashboard, patient ID selector and symptom form. |
| 2:00–3:15 | Add a valid symptom; show success feedback and updated history. |
| 3:15–4:15 | Demonstrate validation: blank description and severity boundary (use API docs if needed). |
| 4:15–5:15 | Add enough entries with distinct timestamps; show oldest-first ordering and latest row at the bottom. |
| 5:15–6:15 | Show the 30-day line chart and explain daily averaging. |
| 6:15–7:15 | Download and open the PDF; point out patient ID, symptom, severity, timestamps and disclaimer. |
| 7:15–8:15 | Run `python -m pytest -q` and explain the test coverage. |
| 8:15–9:30 | Walk through `schemas.py`, `models.py` and the API routes in `main.py`; explain validation and patient-scoped queries. |
| 9:30–10:00 | Summarize design choices, prototype limitations and AI disclosure. |

Keep the webcam on, share the running application, speak in your own words, and show the code for about 1–2 minutes. Do not read the README verbatim.
=======
# HealthTrack-AidenAI
HealthTrack: Patient symptom tracking and trend insights using FastAPI
>>>>>>> ee36e9dceff1e3bc81e6bb555e73c7051b9cafe8
