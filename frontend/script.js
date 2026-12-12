// AI Resume Scanner frontend JavaScript

 

// Matches the IDs in the supplied index.html.

 

// Backend API routes expected: /register, /login, /logout, /me,

 

// /scan, /history, and /history/<scan_id>.

 

 

 

const API_BASE = (

 

  document.querySelector('meta[name="api-base-url"]')?.content ||

 

  "http://127.0.0.1:5000"

 

).replace(/\/$/, "");

 

 

 

const TOKEN_KEY = "resumeScannerToken";

 

const $ = (id) => document.getElementById(id);

 

 

 

const loginOverlay = $("loginOverlay");

 

const authForm = $("authForm");

 

const authTitle = $("authTitle");

 

const authAlert = $("authAlert");

 

const loginEmail = $("loginEmail");

 

const loginPassword = $("loginPassword");

 

const loginSubmitBtn = $("loginSubmitBtn");

 

const toggleAuthMode = $("toggleAuthMode");

 

const mainAppContent = $("mainAppContent");

 

 

 

let authMode = "login";

 

let previousScore = null;

 

let latestScore = null;

 

 

 

function getToken() {

 

  return sessionStorage.getItem(TOKEN_KEY);

 

}

 

 

 

function showAuthMessage(message, isError = false) {

 

  if (!authAlert) return;

 

  authAlert.textContent = message || "";

 

  authAlert.style.color = isError ? "#ef4444" : "#10b981";

 

}

 

 

 

function setAuthMode(mode) {

 

  authMode = mode;

 

  authTitle.textContent =

 

    mode === "login" ? "A Resume Scanner Login" : "Create Your Account";

 

  loginSubmitBtn.textContent =

 

    mode === "login" ? "Authenticate Entry" : "Create Account";

 

  toggleAuthMode.textContent =

 

    mode === "login"

 

      ? "Don't have an account? Create one here"

 

      : "Already have an account? Login here";

 

  loginPassword.autocomplete =

 

    mode === "login" ? "current-password" : "new-password";

 

  showAuthMessage("");

 

}

 

 

 

function showLogin() {

 

  loginOverlay.style.display = "flex";

 

  mainAppContent.style.display = "none";

 

  setAuthMode("login");

 

}

 

 

 

function showApp(email) {

 

  loginOverlay.style.display = "none";

 

  mainAppContent.style.display = "flex";

 

  $("profileEmail").textContent = email || "Signed in";

 

  showView("scan");

 

  loadHistory();

 

}

 

 

 

async function apiRequest(path, options = {}) {

 

  const headers = new Headers(options.headers || {});

 

  const token = getToken();

 

 

 

  if (token) headers.set("Authorization", `Bearer ${token}`);

 

 

 

  const response = await fetch(`${API_BASE}${path}`, {

 

    ...options,

 

    headers

 

  });

 

 

 

  const contentType = response.headers.get("content-type") || "";

 

  let data = {};

 

  if (contentType.includes("application/json")) {

 

    data = await response.json();

 

  } else {

 

    const text = await response.text();

 

    if (text) data = { message: text };

 

  }

 

 

 

  if (!response.ok) {

 

    if (response.status === 401) {

 

      sessionStorage.removeItem(TOKEN_KEY);

 

      showLogin();

 

    }

 

    throw new Error(

 

      data.error || data.message || `Request failed (${response.status})`

 

    );

 

  }

 

  return data;

 

}

 

 

 

// Login and registration share the same form in the supplied HTML.

 

toggleAuthMode.addEventListener("click", (event) => {

 

  event.preventDefault();

 

  setAuthMode(authMode === "login" ? "register" : "login");

 

});

 

 

 

authForm.addEventListener("submit", async (event) => {

 

  event.preventDefault();

 

 

 

  const email = loginEmail.value.trim();

 

  const password = loginPassword.value;

 

 

 

  if (!email || !password) {

 

    showAuthMessage("Please enter your email and password.", true);

 

    return;

 

  }

 

 

 

  loginSubmitBtn.disabled = true;

 

  showAuthMessage(authMode === "login" ? "Signing in..." : "Creating account...");

 

 

 

  try {

 

    if (authMode === "register") {

 

      const result = await apiRequest("/register", {

 

        method: "POST",

 

        headers: { "Content-Type": "application/json" },

 

        body: JSON.stringify({ email, password })

 

      });

 

 

 

      setAuthMode("login");

 

      loginPassword.value = "";

 

      showAuthMessage(

 

        result.message || "Account created. Please log in."

 

      );

 

    } else {

 

      const result = await apiRequest("/login", {

 

        method: "POST",

 

        headers: { "Content-Type": "application/json" },

 

        body: JSON.stringify({ email, password })

 

      });

 

 

 

      if (!result.token) {

 

        throw new Error("Login response did not contain an authentication token.");

 

      }

 

 

 

      sessionStorage.setItem(TOKEN_KEY, result.token);

 

      showAuthMessage("");

 

      showApp(result.email || email);

 

    }

 

  } catch (error) {

 

    showAuthMessage(error.message, true);

 

  } finally {

 

    loginSubmitBtn.disabled = false;

 

  }

 

});

 

 

 

// Navigation

 

function showView(view) {

 

  $("scanView").style.display = view === "scan" ? "block" : "none";

 

  $("historyView").style.display = view === "history" ? "block" : "none";

 

  $("compareView").style.display = view === "compare" ? "block" : "none";

 

 

 

  $("navScan").classList.toggle("active", view === "scan");

 

  $("navHistory").classList.toggle("active", view === "history");

 

  $("navCompare").classList.toggle("active", view === "compare");

 

}

 

 

 

$("navScan").addEventListener("click", () => showView("scan"));

 

$("navHistory").addEventListener("click", () => {

 

  showView("history");

 

  loadHistory();

 

});

 

$("navCompare").addEventListener("click", () => showView("compare"));

 

 

 

// Logout button is not currently present in the supplied HTML.

 

// Add one later if you want a visible logout control.

 

async function logout() {

 

  try {

 

    await apiRequest("/logout", { method: "POST" });

 

  } catch (_) {

 

    // Clear local session even if the server logout endpoint is unavailable.

 

  }

 

  sessionStorage.removeItem(TOKEN_KEY);

 

  showLogin();

 

}
const logoutBtn = $("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
}
 

 

 

// Resume file selection and drag/drop

 

const dropZone = $("dropZone");

 

const resumeFile = $("resumeFile");

 

 

 

function updateFileLabel() {

 

  const file = resumeFile.files && resumeFile.files[0];

 

  const prompt = dropZone.querySelector(".drop-zone__prompt");

 

  if (prompt) {

 

    prompt.textContent = file

 

      ? `Selected: ${file.name}`

 

      : "Drag & drop resume file or click to browse";

 

  }

 

}

 

 

 

resumeFile.addEventListener("change", updateFileLabel);

 

 

 

["dragenter", "dragover"].forEach((eventName) => {

 

  dropZone.addEventListener(eventName, (event) => {

 

    event.preventDefault();

 

    dropZone.classList.add("drop-zone--over");

 

  });

 

});

 

 

 

["dragleave", "drop"].forEach((eventName) => {

 

  dropZone.addEventListener(eventName, (event) => {

 

    event.preventDefault();

 

    dropZone.classList.remove("drop-zone--over");

 

  });

 

});

 

 

 

dropZone.addEventListener("drop", (event) => {

 

  const files = event.dataTransfer?.files;

 

  if (!files || !files.length) return;

 

 

 

  const file = files[0];

 

  const allowed = /\.(pdf|docx)$/i.test(file.name);

 

  if (!allowed) {

 

    setResultMessage("Please select a PDF or DOCX file.", true);

 

    return;

 

  }

 

 

 

  const transfer = new DataTransfer();

 

  transfer.items.add(file);

 

  resumeFile.files = transfer.files;

 

  updateFileLabel();

 

});

 

 

 

function setResultMessage(message, isError = false) {

 

  $("resultMessage").textContent = message || "";

 

  $("resultMessage").style.color = isError ? "#ef4444" : "";

 

}

 

 

 

// Scan

 

$("scanBtn").addEventListener("click", async () => {

 

  const file = resumeFile.files && resumeFile.files[0];

 

  const jobDescription = $("jobDescription").value.trim();

 

 

 

  if (!file) {

 

    setResultMessage("Please choose a PDF or DOCX resume.", true);

 

    return;

 

  }

 

  if (!jobDescription) {

 

    setResultMessage("Please enter the target job description.", true);

 

    return;

 

  }

 

  if (!/\.(pdf|docx)$/i.test(file.name)) {

 

    setResultMessage("Only PDF and DOCX files are supported.", true);

 

    return;

 

  }

 

  if (file.size > 8 * 1024 * 1024) {

 

    setResultMessage("The resume must be 8 MB or smaller.", true);

 

    return;

 

  }

 

 

 

  const formData = new FormData();

 

  formData.append("resume", file);

 

  formData.append("job_description", jobDescription);

 

 

 

  const button = $("scanBtn");

 

  button.disabled = true;

 

  button.textContent = "Analyzing...";

 

  setResultMessage("Reading your resume and comparing it with the job description...");

 

 

 

  try {

 

    const result = await apiRequest("/scan", {

 

      method: "POST",

 

      body: formData

 

    });

 

    renderResults(result);

 

    setResultMessage("Analysis completed successfully.");

 

    await loadHistory();

 

  } catch (error) {

 

    setResultMessage(error.message, true);

 

  } finally {

 

    button.disabled = false;

 

    button.textContent = "Analyze Alignment Metrics";

 

  }

 

});

 

 

 

function renderResults(result) {

 

  const score = Number(

 

    result.match_percentage ??

 

    result.match_score ??

 

    result.score ??

 

    0

 

  );

 

 

 

  // Display current score

 

  const scoreDisplay = document.querySelector(".score-display");

 

  if (scoreDisplay) {

 

    scoreDisplay.textContent = `${score.toFixed(1)}%`;

 

  }

 

 

 

  // Update circular progress

 

  const ring = document.querySelector(".radial-progress-wrapper");

 

  if (ring) {

 

    const safeScore = Math.max(0, Math.min(100, score));

 

    ring.style.background =

 

      `conic-gradient(#a855f7 ${safeScore}%, #0f172a ${safeScore}%)`;

 

  }

 

 

 

  // Display result message

 

  $("resultMessage").textContent =

 

    result.message || "Resume analysis completed.";

 

 

 

  // Save the first scan as the initial baseline for this signed-in user

 

  const email = ($("profileEmail")?.textContent || "default-user")

 

    .trim()

 

    .toLowerCase();

 

  const baselineKey = `resumeScannerInitialBaseline:${email}`;

 

 

 

  let baselineScore = localStorage.getItem(baselineKey);

 

  if (baselineScore === null) {

 

    baselineScore = String(score);

 

    localStorage.setItem(baselineKey, baselineScore);

 

  }

 

 

 

  // Display initial baseline and latest score

 

  const oldScore = document.querySelector(".score-old");

 

  const newScore = document.querySelector(".score-new");

 

 

 

  if (oldScore) {

 

    oldScore.textContent = `${Number(baselineScore).toFixed(1)}%`;

 

  }

 

  if (newScore) {

 

    newScore.textContent = `${score.toFixed(1)}%`;

 

  }

 

 

 

  // Missing keywords

 

  const missingContainer = $("missingKeywordsContainer");

 

  missingContainer.replaceChildren();

 

 

 

  const missing = result.missing_keywords || [];

 

  if (!missing.length) {

 

    missingContainer.textContent = "No missing keywords were identified.";

 

  } else {

 

    missing.forEach((word) => {

 

      const tag = document.createElement("span");

 

      tag.className = "keyword-tag";

 

      tag.textContent = word;

 

      missingContainer.appendChild(tag);

 

    });

 

  }

 

 

 

  // Structural audit

 

  const auditList = $("auditListContainer");

 

  auditList.replaceChildren();

 

 

 

  const audit = result.structural_audit || result.audit || {};

 

  const auditLabels = {

 

    word_count_status: "Word count",

 

    has_experience: "Experience section",

 

    has_education: "Education section",

 

    has_skills: "Skills section"

 

  };

 

 

 

  Object.entries(auditLabels).forEach(([key, label]) => {

 

    const item = document.createElement("li");

 

    item.className = "audit-item";

 

 

 

    const value = audit[key] ?? "Not checked";

 

    const name = document.createElement("span");

 

    const status = document.createElement("span");

 

 

 

    name.textContent = label;

 

    status.textContent =

 

      typeof value === "boolean"

 

        ? (value ? "Present" : "Missing")

 

        : String(value);

 

 

 

    status.className =

 

      value === true || value === "Pass" || value === "Good"

 

        ? "status-pass"

 

        : "status-fail";

 

 

 

    item.append(name, status);

 

    auditList.appendChild(item);

 

  });

 

 

 

  // AI suggestions

 

  const suggestionsContainer = $("aiSuggestionsContainer");

 

  suggestionsContainer.replaceChildren();

 

 

 

  const suggestions = result.ai_suggestions || result.suggestions || [];

 

  if (!suggestions.length) {

 

    suggestionsContainer.textContent =

 

      "No AI suggestions were returned for this scan.";

 

  } else {

 

    suggestions.forEach((suggestion) => {

 

      const item = document.createElement("div");

 

      item.className = "ai-bullet";

 

      item.textContent = suggestion;

 

      suggestionsContainer.appendChild(item);

 

    });

 

  }

 

 

 

  // Show deep analysis panel

 

  $("deepAnalysisPanel").style.display = "grid";

 

}

 

 

 

// History

 

async function loadHistory() {

 

  const body = $("historyTableBody");

 

  body.replaceChildren();

 

 

 

  try {

 

    const response = await apiRequest("/history");

 

    const records = Array.isArray(response)

 

      ? response

 

      : (response.history || response.scans || []);

 

 

 

    if (!records.length) {

 

      const row = document.createElement("tr");

 

      const cell = document.createElement("td");

 

      cell.colSpan = 5;

 

      cell.textContent = "No scan history available yet.";

 

      row.appendChild(cell);

 

      body.appendChild(row);

 

      return;

 

    }

 

 

 

    records.forEach((record) => {

 

      const row = document.createElement("tr");

 

      const date = record.date || record.created_at || record.timestamp || "";

 

      const title = record.job_title || record.target_role || "Resume Match";

 

      const score = Number(

 

        record.match_score ?? record.match_percentage ?? record.score ?? 0

 

      );

 

      const fileName = record.file_name || record.filename || "Resume";

 

 

 

      [date, title, `${score.toFixed(1)}%`, fileName].forEach((value) => {

 

        const cell = document.createElement("td");

 

        cell.textContent = value;

 

        row.appendChild(cell);

 

      });

 

 

 

      const actions = document.createElement("td");

 

 

 

      const viewButton = document.createElement("button");

 

      viewButton.type = "button";

 

      viewButton.className = "table-action-btn";

 

      viewButton.textContent = "View";

 

      viewButton.addEventListener("click", () => viewHistory(record.id));

 

 

 

      const deleteButton = document.createElement("button");

 

      deleteButton.type = "button";

 

      deleteButton.className = "table-action-btn";

 

      deleteButton.textContent = "Delete";

 

      deleteButton.style.marginLeft = "0.5rem";

 

      deleteButton.addEventListener("click", () => deleteHistory(record.id));

 

 

 

      actions.append(viewButton, deleteButton);

 

      row.appendChild(actions);

 

      body.appendChild(row);

 

    });

 

  } catch (error) {

 

    const row = document.createElement("tr");

 

    const cell = document.createElement("td");

 

    cell.colSpan = 5;

 

    cell.textContent = `Could not load history: ${error.message}`;

 

    row.appendChild(cell);

 

    body.appendChild(row);

 

  }

 

}

 

 

 

async function viewHistory(scanId) {

 

  if (scanId === undefined || scanId === null) {

 

    setResultMessage("This history record has no ID.", true);

 

    return;

 

  }

 

  try {

 

    const result = await apiRequest(`/history/${encodeURIComponent(scanId)}`);

 

    renderResults(result.scan || result);

 

    showView("scan");

 

  } catch (error) {

 

    setResultMessage(error.message, true);

 

  }

 

}

 

 

 

async function deleteHistory(scanId) {

 

  if (scanId === undefined || scanId === null) return;

 

  if (!window.confirm("Delete this scan from your history?")) return;

 

 

 

  try {

 

    await apiRequest(`/history/${encodeURIComponent(scanId)}`, {

 

      method: "DELETE"

 

    });

 

    await loadHistory();

 

  } catch (error) {

 

    window.alert(error.message);

 

  }

 

}

 

 

 

// Restore an existing login session when the page opens.

 

async function restoreSession() {

 

  if (!getToken()) {

 

    showLogin();

 

    return;

 

  }

 

 

 

  try {

 

    const profile = await apiRequest("/me");

 

    showApp(profile.email);

 

  } catch (_) {

 

    sessionStorage.removeItem(TOKEN_KEY);

 

    showLogin();

 

  }

 

}

 

 

 

restoreSession();