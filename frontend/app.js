'use strict';

(function () {
  /* ========================================================================
     Application State
     ======================================================================== */
  const state = {
    activePatientId: 'patient-001',
    records: [],
    trends: null,
    chartInstance: null,
    isSubmitting: false,
    isGeneratingPdf: false,
  };

  /* ========================================================================
     DOM References
     ======================================================================== */
  const el = {
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    openSidebarBtn: document.getElementById('openSidebarBtn'),
    closeSidebarBtn: document.getElementById('closeSidebarBtn'),
    navItems: document.querySelectorAll('.nav-item'),

    activePatientDisplay: document.getElementById('activePatientDisplay'),
    focusPatientBtn: document.getElementById('focusPatientBtn'),
    connectionStatus: document.getElementById('connectionStatus'),
    connectionStatusText: document.getElementById('connectionStatusText'),
    refreshAllBtn: document.getElementById('refreshAllBtn'),

    totalEntriesValue: document.getElementById('totalEntriesValue'),
    avgSeverityValue: document.getElementById('avgSeverityValue'),
    latestEntryValue: document.getElementById('latestEntryValue'),

    symptomForm: document.getElementById('symptomForm'),
    patientIdInput: document.getElementById('patientIdInput'),
    loadPatientBtn: document.getElementById('loadPatientBtn'),
    symptomDescInput: document.getElementById('symptomDescInput'),
    severitySlider: document.getElementById('severitySlider'),
    severityValueDisplay: document.getElementById('severityValueDisplay'),
    severityCategoryLabel: document.getElementById('severityCategoryLabel'),
    formFeedback: document.getElementById('formFeedback'),
    saveSymptomBtn: document.getElementById('saveSymptomBtn'),
    saveBtnLabel: document.getElementById('saveBtnLabel'),

    trendCanvas: document.getElementById('trendChart'),
    trendPeriodLabel: document.getElementById('trendPeriodLabel'),
    chartLoadingState: document.getElementById('chartLoadingState'),
    chartEmptyState: document.getElementById('chartEmptyState'),
    chartErrorState: document.getElementById('chartErrorState'),
    chartErrorMessage: document.getElementById('chartErrorMessage'),
    retryChartBtn: document.getElementById('retryChartBtn'),

    historyCountText: document.getElementById('historyCountText'),
    refreshHistoryBtn: document.getElementById('refreshHistoryBtn'),
    historyLoadingState: document.getElementById('historyLoadingState'),
    historyErrorState: document.getElementById('historyErrorState'),
    historyErrorMessage: document.getElementById('historyErrorMessage'),
    retryHistoryBtn: document.getElementById('retryHistoryBtn'),
    historyEmptyState: document.getElementById('historyEmptyState'),
    focusSymptomInputBtn: document.getElementById('focusSymptomInputBtn'),
    historyTableWrapper: document.getElementById('historyTableWrapper'),
    historyTableBody: document.getElementById('historyTableBody'),

    reportMetaSummary: document.getElementById('reportMetaSummary'),
    downloadPdfBtn: document.getElementById('downloadPdfBtn'),
    downloadPdfLabel: document.getElementById('downloadPdfLabel'),

    toastContainer: document.getElementById('toastContainer'),
  };

  /* ========================================================================
     Severity & Formatting Helpers
     ======================================================================== */
  function getSeverityMeta(severityValue) {
    const val = Number(severityValue);
    if (val <= 3) {
      return {
        label: 'Mild',
        badgeClass: 'severity-mild',
        pdfRgb: [21, 128, 61],
      };
    }
    if (val <= 6) {
      return {
        label: 'Moderate',
        badgeClass: 'severity-moderate',
        pdfRgb: [146, 64, 14],
      };
    }
    return {
      label: 'Severe',
      badgeClass: 'severity-severe',
      pdfRgb: [185, 28, 28],
    };
  }

  function parseTimestamp(timestamp) {
    if (!timestamp) return null;
    if (timestamp instanceof Date) {
      return Number.isNaN(timestamp.getTime()) ? null : timestamp;
    }
    const raw = String(timestamp).trim();
    const normalized = raw
      .replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})/, '$1T$2')
      .replace(/(\.\d{3})\d+/, '$1');
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDateTime(timestamp) {
    if (!timestamp) return 'Unavailable';
    const date = parseTimestamp(timestamp);
    if (!date) return String(timestamp);
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }

  function formatShortDate(dateStr) {
    if (!dateStr) return '';
    const parts = String(dateStr).split('-');
    if (parts.length === 3) {
      const localDate = new Date(
        Number(parts[0]),
        Number(parts[1]) - 1,
        Number(parts[2])
      );
      if (!Number.isNaN(localDate.getTime())) {
        return new Intl.DateTimeFormat(undefined, {
          month: 'short',
          day: 'numeric',
        }).format(localDate);
      }
    }
    const parsed = parseTimestamp(dateStr);
    if (!parsed) return String(dateStr);
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
    }).format(parsed);
  }

  function sortRecordsChronologically(records) {
    if (!Array.isArray(records)) return [];
    return records.slice().sort(function (a, b) {
      const dateA = parseTimestamp(a && a.timestamp);
      const dateB = parseTimestamp(b && b.timestamp);
      const timeA = dateA ? dateA.getTime() : NaN;
      const timeB = dateB ? dateB.getTime() : NaN;
      if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
        return timeA - timeB;
      }
      return Number((a && a.id) || 0) - Number((b && b.id) || 0);
    });
  }

  /* ========================================================================
     API Communication
     ======================================================================== */
  async function requestJson(url, options) {
    const response = await fetch(url, options);
    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.toLowerCase().includes('application/json');

    let payload = null;
    if (isJson) {
      try {
        payload = await response.json();
      } catch (_parseErr) {
        if (!response.ok) {
          throw new Error('Request failed with status ' + response.status);
        }
        throw new Error('Received invalid JSON from server.');
      }
    } else {
      const text = await response.text();
      if (!response.ok) {
        throw new Error('Request failed with status ' + response.status);
      }
      throw new Error(
        text && text.trim().startsWith('<')
          ? 'Backend service is unavailable from this origin.'
          : 'Unexpected response format from server.'
      );
    }

    if (!response.ok) {
      let detail = 'Request failed with status ' + response.status;
      if (payload && typeof payload.detail === 'string') {
        detail = payload.detail;
      } else if (payload && Array.isArray(payload.detail) && payload.detail.length > 0) {
        detail = payload.detail
          .map(function (item) {
            return item.msg || JSON.stringify(item);
          })
          .join('; ');
      }
      throw new Error(detail);
    }

    return payload;
  }

  async function checkBackendHealth() {
    setConnectionState('checking', 'Checking');
    try {
      await requestJson('/api/health');
      setConnectionState('connected', 'Connected');
      return true;
    } catch (_err) {
      setConnectionState('offline', 'Offline');
      return false;
    }
  }

  function setConnectionState(mode, label) {
    if (!el.connectionStatus || !el.connectionStatusText) return;
    el.connectionStatus.classList.remove('is-connected', 'is-offline', 'is-checking');
    if (mode === 'connected') {
      el.connectionStatus.classList.add('is-connected');
    } else if (mode === 'offline') {
      el.connectionStatus.classList.add('is-offline');
    } else {
      el.connectionStatus.classList.add('is-checking');
    }
    el.connectionStatusText.textContent = label;
  }

  /* ========================================================================
     Dashboard Data Loading
     ======================================================================== */
  async function loadPatientDashboard(patientId, options) {
    const opts = options || {};
    const trimmedId = String(patientId || '').trim();
    if (!trimmedId) return;

    state.activePatientId = trimmedId;
    el.activePatientDisplay.textContent = trimmedId;
    if (el.patientIdInput.value.trim() !== trimmedId) {
      el.patientIdInput.value = trimmedId;
    }

    setRefreshSpinning(true);
    setChartState('loading');
    setHistoryState('loading');

    const encodedId = encodeURIComponent(trimmedId);

    const tasks = [
      requestJson('/api/symptoms/' + encodedId),
      requestJson('/api/symptoms/' + encodedId + '/trends'),
    ];
    if (el.connectionStatus) {
      tasks.push(checkBackendHealth());
    }

    const results = await Promise.allSettled(tasks);
    const historyResult = results[0];
    const trendsResult = results[1];

    if (historyResult.status === 'fulfilled') {
      if (!Array.isArray(historyResult.value)) {
        state.records = [];
        renderSummaryCards([]);
        setHistoryState('error', 'Unexpected symptom history response format.');
      } else {
        const sorted = sortRecordsChronologically(historyResult.value);
        state.records = sorted;
        renderSummaryCards(sorted);
        renderHistoryTable(sorted);
      }
    } else {
      state.records = [];
      renderSummaryCards([]);
      setHistoryState(
        'error',
        historyResult.reason && historyResult.reason.message
          ? historyResult.reason.message
          : 'Unable to retrieve symptom history.'
      );
    }

    if (trendsResult.status === 'fulfilled') {
      state.trends = trendsResult.value;
      renderTrendChart(trendsResult.value);
    } else {
      state.trends = null;
      destroyTrendChart();
      setChartState(
        'error',
        trendsResult.reason && trendsResult.reason.message
          ? trendsResult.reason.message
          : 'Unable to retrieve 30-day symptom trends.'
      );
    }

    setRefreshSpinning(false);

    if (
      opts.notifyOnSuccess &&
      historyResult.status === 'fulfilled' &&
      Array.isArray(historyResult.value)
    ) {
      showToast('success', 'Dashboard Updated', 'Loaded records for ' + trimmedId + '.');
    }
  }

  function setRefreshSpinning(isSpinning) {
    const icons = [
      el.refreshAllBtn.querySelector('.btn-icon'),
      el.refreshHistoryBtn.querySelector('.btn-icon'),
    ];
    icons.forEach(function (icon) {
      if (!icon) return;
      icon.classList.toggle('is-spinning', isSpinning);
    });
  }

  /* ========================================================================
     Summary Cards & Report Meta
     ======================================================================== */
  function renderSummaryCards(records) {
    const count = records.length;
    el.totalEntriesValue.textContent = String(count);

    if (count === 0) {
      el.avgSeverityValue.textContent = '— / 10';
      el.latestEntryValue.textContent = 'No entries yet';
    } else {
      const sum = records.reduce(function (acc, item) {
        return acc + Number(item.severity || 0);
      }, 0);
      const avg = (sum / count).toFixed(1);
      el.avgSeverityValue.textContent = avg + ' / 10';

      const latestRecord = records[count - 1];
      el.latestEntryValue.textContent = formatDateTime(latestRecord.timestamp);
    }

    el.reportMetaSummary.textContent =
      'Patient: ' +
      state.activePatientId +
      ' · ' +
      count +
      (count === 1 ? ' entry ready for export' : ' entries ready for export');
  }

  /* ========================================================================
     Symptom History Table
     ======================================================================== */
  function setHistoryState(mode, errorMsg) {
    el.historyLoadingState.hidden = mode !== 'loading';
    el.historyErrorState.hidden = mode !== 'error';
    el.historyEmptyState.hidden = mode !== 'empty';
    el.historyTableWrapper.hidden = mode !== 'table';

    if (mode === 'error' && errorMsg) {
      el.historyErrorMessage.textContent = errorMsg;
    }
  }

  function renderHistoryTable(records) {
    const count = records.length;
    el.historyCountText.textContent = count + (count === 1 ? ' record' : ' records');

    if (count === 0) {
      el.historyTableBody.innerHTML = '';
      setHistoryState('empty');
      return;
    }

    const fragment = document.createDocumentFragment();

    records.forEach(function (record) {
      const tr = document.createElement('tr');

      // Symptom description
      const tdSymptom = document.createElement('td');
      const descSpan = document.createElement('span');
      descSpan.className = 'symptom-cell-text';
      descSpan.textContent = record.symptom_description || '';
      tdSymptom.appendChild(descSpan);

      // Severity badge
      const tdSeverity = document.createElement('td');
      const meta = getSeverityMeta(record.severity);
      const badge = document.createElement('span');
      badge.className = 'severity-badge ' + meta.badgeClass + ' tabular-nums';
      badge.textContent = Number(record.severity) + ' / 10 · ' + meta.label;
      tdSeverity.appendChild(badge);

      // Date & Time
      const tdTime = document.createElement('td');
      tdTime.className = 'timestamp-cell tabular-nums';
      tdTime.textContent = formatDateTime(record.timestamp);

      // Record ID
      const tdId = document.createElement('td');
      tdId.className = 'record-id-cell tabular-nums';
      tdId.textContent = '#' + String(record.id);

      tr.appendChild(tdSymptom);
      tr.appendChild(tdSeverity);
      tr.appendChild(tdTime);
      tr.appendChild(tdId);
      fragment.appendChild(tr);
    });

    el.historyTableBody.innerHTML = '';
    el.historyTableBody.appendChild(fragment);
    setHistoryState('table');
  }

  /* ========================================================================
     30-Day Trend Chart (Chart.js)
     ======================================================================== */
  function setChartState(mode, errorMsg) {
    el.chartLoadingState.hidden = mode !== 'loading';
    el.chartEmptyState.hidden = mode !== 'empty';
    el.chartErrorState.hidden = mode !== 'error';

    if (mode === 'error' && errorMsg) {
      el.chartErrorMessage.textContent = errorMsg;
    }
  }

  function destroyTrendChart() {
    if (state.chartInstance) {
      state.chartInstance.destroy();
      state.chartInstance = null;
    }
  }

  function renderTrendChart(trendData) {
    const rawPoints = trendData && Array.isArray(trendData.points) ? trendData.points : [];
    const points = rawPoints.filter(function (pt) {
      return pt && pt.date && Number.isFinite(Number(pt.average_severity));
    });
    const periodDays = trendData && trendData.period_days ? trendData.period_days : 30;
    if (el.trendPeriodLabel) {
      el.trendPeriodLabel.textContent = periodDays + '-day window';
    }

    if (points.length === 0) {
      destroyTrendChart();
      setChartState('empty');
      return;
    }

    if (typeof window.Chart === 'undefined') {
      setChartState('error', 'Chart library failed to load.');
      return;
    }

    setChartState('ready');
    destroyTrendChart();

    const labels = points.map(function (pt) {
      return formatShortDate(pt.date);
    });
    const values = points.map(function (pt) {
      return Number(pt.average_severity);
    });

    const ctx = el.trendCanvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 290);
    gradient.addColorStop(0, 'rgba(108, 63, 234, 0.18)');
    gradient.addColorStop(1, 'rgba(243, 238, 255, 0.02)');

    state.chartInstance = new window.Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Average Severity',
            data: values,
            borderColor: '#6C3FEA',
            backgroundColor: gradient,
            borderWidth: 2.5,
            fill: true,
            tension: 0.32,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#FFFFFF',
            pointBorderColor: '#6C3FEA',
            pointBorderWidth: 2.5,
            pointHoverBackgroundColor: '#FFD84D',
            pointHoverBorderColor: '#5125B8',
            pointHoverBorderWidth: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: '#191526',
            titleColor: '#FFFFFF',
            bodyColor: '#F3EEFF',
            borderColor: '#5125B8',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            displayColors: false,
            titleFont: {
              family: "'Manrope', sans-serif",
              size: 13,
              weight: '700',
            },
            bodyFont: {
              family: "'DM Sans', sans-serif",
              size: 13,
            },
            callbacks: {
              title: function (items) {
                const idx = items[0] ? items[0].dataIndex : 0;
                const pt = points[idx];
                return pt ? formatShortDate(pt.date) + ' (' + pt.date + ')' : '';
              },
              label: function (context) {
                const pt = points[context.dataIndex];
                if (!pt) return '';
                const sev = Number(pt.average_severity).toFixed(1);
                const entries = Number(pt.entry_count || 0);
                return [
                  'Average severity: ' + sev + ' / 10',
                  'Entries logged: ' + entries + (entries === 1 ? ' entry' : ' entries'),
                ];
              },
            },
          },
        },
        scales: {
          x: {
            grid: {
              display: false,
            },
            border: {
              color: '#EBE8F2',
            },
            ticks: {
              color: '#777386',
              font: {
                family: "'DM Sans', sans-serif",
                size: 12,
              },
              maxRotation: 0,
              autoSkipPadding: 14,
            },
          },
          y: {
            min: 1,
            max: 10,
            ticks: {
              stepSize: 1,
              color: '#777386',
              font: {
                family: "'DM Sans', sans-serif",
                size: 12,
              },
            },
            border: {
              display: false,
            },
            grid: {
              color: '#EBE8F2',
            },
          },
        },
      },
    });
  }

  /* ========================================================================
     Symptom Submission Form
     ======================================================================== */
  function updateSeverityUI() {
    const val = Number(el.severitySlider.value);
    const meta = getSeverityMeta(val);
    const pct = ((val - 1) / 9) * 100;

    el.severitySlider.style.setProperty('--slider-pct', pct + '%');
    el.severityValueDisplay.textContent = val + ' / 10';
    el.severityCategoryLabel.textContent = meta.label;
    el.severityCategoryLabel.className = 'severity-badge ' + meta.badgeClass;
  }

  function showFormFeedback(type, message) {
    el.formFeedback.textContent = message;
    el.formFeedback.className =
      'form-feedback ' + (type === 'success' ? 'is-success' : 'is-error');
    el.formFeedback.hidden = false;
  }

  function clearFormFeedback() {
    el.formFeedback.hidden = true;
    el.formFeedback.textContent = '';
  }

  function switchPatientFromInput() {
    const candidate = el.patientIdInput.value.trim();
    if (!candidate) {
      showFormFeedback('error', 'Please enter a valid patient ID.');
      el.patientIdInput.focus();
      return;
    }
    clearFormFeedback();
    if (candidate !== state.activePatientId) {
      loadPatientDashboard(candidate, { notifyOnSuccess: true });
    } else {
      loadPatientDashboard(candidate, { notifyOnSuccess: false });
    }
  }

  async function handleSymptomSubmit(event) {
    event.preventDefault();
    if (state.isSubmitting) return;

    clearFormFeedback();

    const patientId = el.patientIdInput.value.trim();
    const description = el.symptomDescInput.value.trim();
    const severity = parseInt(el.severitySlider.value, 10);

    if (!patientId) {
      showFormFeedback('error', 'Patient ID is required.');
      el.patientIdInput.focus();
      return;
    }

    if (!description) {
      showFormFeedback('error', 'Please enter a symptom description before saving.');
      el.symptomDescInput.focus();
      return;
    }

    if (!Number.isInteger(severity) || severity < 1 || severity > 10) {
      showFormFeedback('error', 'Severity must be a whole number between 1 and 10.');
      el.severitySlider.focus();
      return;
    }

    state.isSubmitting = true;
    el.saveSymptomBtn.disabled = true;
    el.saveBtnLabel.textContent = 'Saving Symptom...';

    try {
      await requestJson('/api/symptoms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          patient_id: patientId,
          symptom_description: description,
          severity: severity,
        }),
      });

      el.symptomDescInput.value = '';
      showFormFeedback('success', 'Symptom recorded for ' + patientId + '.');
      showToast(
        'success',
        'Symptom Saved',
        'Recorded symptom (severity ' + severity + '/10) for ' + patientId + '.'
      );

      await loadPatientDashboard(patientId, { notifyOnSuccess: false });
    } catch (err) {
      const msg =
        err && err.message ? err.message : 'Failed to save symptom. Please try again.';
      showFormFeedback('error', msg);
      showToast('error', 'Could Not Save Symptom', msg);
    } finally {
      state.isSubmitting = false;
      el.saveSymptomBtn.disabled = false;
      el.saveBtnLabel.textContent = 'Save Symptom';
    }
  }

  /* ========================================================================
     Client-Side PDF Report Generation (jsPDF)
     ======================================================================== */
  function buildSafeFilename(patientId) {
    const cleaned = String(patientId || 'patient')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return 'healthtrack_' + (cleaned || 'patient') + '_report.pdf';
  }

  async function generatePatientPdfReport() {
    if (state.isGeneratingPdf) return;

    const patientId = (el.patientIdInput.value.trim() || state.activePatientId).trim();
    if (!patientId) {
      showToast('error', 'Missing Patient ID', 'Enter a patient ID to generate a report.');
      return;
    }

    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast(
        'error',
        'PDF Generator Unavailable',
        'The PDF library could not be loaded. Please refresh and try again.'
      );
      return;
    }

    state.isGeneratingPdf = true;
    el.downloadPdfBtn.disabled = true;
    el.downloadPdfLabel.textContent = 'Generating Report...';

    try {
      const rawRecords = await requestJson(
        '/api/symptoms/' + encodeURIComponent(patientId)
      );
      const records = sortRecordsChronologically(rawRecords);

      const JsPDF = window.jspdf.jsPDF;
      const doc = new JsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 44;
      const contentWidth = pageWidth - margin * 2;
      const footerTopY = pageHeight - 48;

      const totalEntries = records.length;
      const avgSeverity =
        totalEntries > 0
          ? (
              records.reduce(function (sum, item) {
                return sum + Number(item.severity || 0);
              }, 0) / totalEntries
            ).toFixed(1) + ' / 10'
          : 'N/A';

      const generatedAt = formatDateTime(new Date().toISOString());

      // Header Banner
      doc.setFillColor(108, 63, 234); // #6C3FEA
      doc.rect(0, 0, pageWidth, 82, 'F');
      doc.setFillColor(255, 216, 77); // #FFD84D accent strip
      doc.rect(0, 82, pageWidth, 4, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('HealthTrack', margin, 36);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(243, 238, 255);
      doc.text('Patient Symptom Summary Report', margin, 56);

      doc.setFontSize(9.5);
      doc.text('Generated: ' + generatedAt, pageWidth - margin, 56, {
        align: 'right',
      });

      // Report Summary Box
      let y = 114;
      doc.setFillColor(248, 247, 252);
      doc.setDrawColor(235, 232, 242);
      doc.roundedRect(margin, y, contentWidth, 68, 8, 8, 'FD');

      const colW = contentWidth / 3;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(119, 115, 134);
      doc.text('PATIENT ID', margin + 16, y + 22);
      doc.text('TOTAL SYMPTOM ENTRIES', margin + colW + 16, y + 22);
      doc.text('AVERAGE SEVERITY', margin + colW * 2 + 16, y + 22);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(25, 21, 38);
      const patientIdLines = doc.splitTextToSize(patientId, colW - 24);
      doc.text(patientIdLines[0] || patientId, margin + 16, y + 45);
      doc.text(String(totalEntries), margin + colW + 16, y + 45);
      doc.setTextColor(81, 37, 184);
      doc.text(avgSeverity, margin + colW * 2 + 16, y + 45);

      y += 96;

      // Section Heading
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(81, 37, 184);
      doc.text('Chronological Symptom History', margin, y);
      y += 14;

      // Column Definitions (total = 507pt matching A4 contentWidth)
      const colWidths = {
        symptom: 200,
        severity: 105,
        timestamp: 140,
        id: 62,
      };

      function drawTableHeader(startY) {
        doc.setFillColor(243, 238, 255);
        doc.setDrawColor(235, 232, 242);
        doc.rect(margin, startY, contentWidth, 26, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(81, 37, 184);

        const textY = startY + 16;
        doc.text('Symptom Description', margin + 10, textY);
        doc.text('Severity', margin + colWidths.symptom + 10, textY);
        doc.text(
          'Date & Time',
          margin + colWidths.symptom + colWidths.severity + 10,
          textY
        );
        doc.text('Record ID', pageWidth - margin - 10, textY, {
          align: 'right',
        });

        return startY + 26;
      }

      if (totalEntries === 0) {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(235, 232, 242);
        doc.roundedRect(margin, y, contentWidth, 56, 6, 6, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(119, 115, 134);
        doc.text(
          'No symptom entries have been recorded for this patient.',
          margin + 16,
          y + 32
        );
      } else {
        y = drawTableHeader(y);

        records.forEach(function (record, index) {
          const descText = String(record.symptom_description || '')
            .replace(/\s+/g, ' ')
            .trim();
          const wrappedDesc = doc.splitTextToSize(
            descText || '—',
            colWidths.symptom - 20
          );
          const lineCount = Math.max(wrappedDesc.length, 1);
          const rowHeight = Math.max(30, lineCount * 13 + 14);

          if (y + rowHeight > footerTopY - 12) {
            doc.addPage();
            y = 48;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.setTextColor(81, 37, 184);
            doc.text(
              'HealthTrack — Symptom History (Continued) · ' + patientId,
              margin,
              y
            );
            y += 14;
            y = drawTableHeader(y);
          }

          if (index % 2 === 1) {
            doc.setFillColor(248, 247, 252);
            doc.rect(margin, y, contentWidth, rowHeight, 'F');
          }

          doc.setDrawColor(235, 232, 242);
          doc.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);

          const textStartY = y + 18;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.5);
          doc.setTextColor(25, 21, 38);
          doc.text(wrappedDesc, margin + 10, textStartY);

          const sevMeta = getSeverityMeta(record.severity);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(
            sevMeta.pdfRgb[0],
            sevMeta.pdfRgb[1],
            sevMeta.pdfRgb[2]
          );
          doc.text(
            Number(record.severity) + ' / 10 (' + sevMeta.label + ')',
            margin + colWidths.symptom + 10,
            textStartY
          );

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(119, 115, 134);
          doc.text(
            formatDateTime(record.timestamp),
            margin + colWidths.symptom + colWidths.severity + 10,
            textStartY
          );

          doc.text('#' + String(record.id), pageWidth - margin - 10, textStartY, {
            align: 'right',
          });

          y += rowHeight;
        });
      }

      // Add Footer to Every Page
      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p += 1) {
        doc.setPage(p);
        doc.setDrawColor(235, 232, 242);
        doc.line(margin, footerTopY, pageWidth - margin, footerTopY);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(119, 115, 134);
        doc.text(
          'This report contains patient-reported information and is not a medical diagnosis.',
          margin,
          footerTopY + 18
        );
        doc.text(
          'Page ' + p + ' of ' + totalPages,
          pageWidth - margin,
          footerTopY + 18,
          { align: 'right' }
        );
      }

      const filename = buildSafeFilename(patientId);
      doc.save(filename);

      showToast(
        'success',
        'Report Downloaded',
        'Saved ' + filename + ' with ' + totalEntries + ' recorded entries.'
      );
    } catch (err) {
      const msg =
        err && err.message
          ? err.message
          : 'Unable to retrieve patient records for the PDF report.';
      showToast('error', 'PDF Export Failed', msg);
    } finally {
      state.isGeneratingPdf = false;
      el.downloadPdfBtn.disabled = false;
      el.downloadPdfLabel.textContent = 'Download Patient Report (PDF)';
    }
  }

  /* ========================================================================
     Toast Notifications
     ======================================================================== */
  function showToast(type, title, message) {
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type === 'success' ? 'toast-success' : 'toast-error');

    const iconMarkup =
      type === 'success'
        ? '<svg class="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
        : '<svg class="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';

    toast.innerHTML =
      iconMarkup +
      '<div class="toast-body">' +
      '<div class="toast-title"></div>' +
      '<div class="toast-message"></div>' +
      '</div>' +
      '<button type="button" class="toast-close" aria-label="Dismiss notification">' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
      '</button>';

    toast.querySelector('.toast-title').textContent = title;
    toast.querySelector('.toast-message').textContent = message;

    const closeBtn = toast.querySelector('.toast-close');
    function dismiss() {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }

    closeBtn.addEventListener('click', dismiss);
    el.toastContainer.appendChild(toast);

    window.setTimeout(dismiss, 4500);
  }

  /* ========================================================================
     Navigation & Mobile Sidebar Drawer
     ======================================================================== */
  function openSidebar() {
    el.sidebar.classList.add('is-open');
    el.sidebarBackdrop.classList.add('is-visible');
    el.openSidebarBtn.setAttribute('aria-expanded', 'true');
  }

  function closeSidebar() {
    el.sidebar.classList.remove('is-open');
    el.sidebarBackdrop.classList.remove('is-visible');
    el.openSidebarBtn.setAttribute('aria-expanded', 'false');
  }

  function setActiveNav(key) {
    el.navItems.forEach(function (item) {
      item.classList.toggle('is-active', item.dataset.nav === key);
    });
  }

  function initSectionObserver() {
    if (!('IntersectionObserver' in window)) return;
    const sections = [
      { id: 'overview-section', key: 'overview' },
      { id: 'history-section', key: 'history' },
      { id: 'report-section', key: 'report' },
    ];

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            const match = sections.find(function (s) {
              return s.id === entry.target.id;
            });
            if (match) setActiveNav(match.key);
          }
        });
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: 0.05 }
    );

    sections.forEach(function (s) {
      const node = document.getElementById(s.id);
      if (node) observer.observe(node);
    });
  }

  /* ========================================================================
     Event Wiring & Initialization
     ======================================================================== */
  function bindEvents() {
    if (el.openSidebarBtn) {
      el.openSidebarBtn.addEventListener('click', function () {
        if (el.sidebar.classList.contains('is-open')) {
          closeSidebar();
        } else {
          openSidebar();
        }
      });
    }
    if (el.closeSidebarBtn) {
      el.closeSidebarBtn.addEventListener('click', closeSidebar);
    }
    if (el.sidebarBackdrop) {
      el.sidebarBackdrop.addEventListener('click', closeSidebar);
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && el.sidebar && el.sidebar.classList.contains('is-open')) {
        closeSidebar();
      }
    });

    el.navItems.forEach(function (item) {
      item.addEventListener('click', function () {
        setActiveNav(item.dataset.nav);
        closeSidebar();
      });
    });

    if (el.focusPatientBtn) {
      el.focusPatientBtn.addEventListener('click', function () {
        el.patientIdInput.focus();
        el.patientIdInput.select();
      });
    }

    if (el.focusSymptomInputBtn) {
      el.focusSymptomInputBtn.addEventListener('click', function () {
        el.symptomDescInput.focus();
        el.symptomDescInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }

    if (el.severitySlider) {
      el.severitySlider.addEventListener('input', updateSeverityUI);
    }
    if (el.symptomForm) {
      el.symptomForm.addEventListener('submit', handleSymptomSubmit);
    }

    if (el.loadPatientBtn) {
      el.loadPatientBtn.addEventListener('click', switchPatientFromInput);
    }
    if (el.patientIdInput) {
      el.patientIdInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          switchPatientFromInput();
        }
      });
      el.patientIdInput.addEventListener('change', function () {
        const nextId = el.patientIdInput.value.trim();
        if (nextId && nextId !== state.activePatientId) {
          loadPatientDashboard(nextId, { notifyOnSuccess: false });
        }
      });
    }

    function handleManualRefresh() {
      loadPatientDashboard(state.activePatientId, { notifyOnSuccess: true });
    }

    if (el.refreshAllBtn) el.refreshAllBtn.addEventListener('click', handleManualRefresh);
    if (el.refreshHistoryBtn) el.refreshHistoryBtn.addEventListener('click', handleManualRefresh);
    if (el.retryChartBtn) el.retryChartBtn.addEventListener('click', handleManualRefresh);
    if (el.retryHistoryBtn) el.retryHistoryBtn.addEventListener('click', handleManualRefresh);

    if (el.downloadPdfBtn) {
      el.downloadPdfBtn.addEventListener('click', generatePatientPdfReport);
    }
  }

  function init() {
    updateSeverityUI();
    bindEvents();
    initSectionObserver();
    loadPatientDashboard(state.activePatientId, { notifyOnSuccess: false });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
