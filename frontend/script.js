// Global API Configuration Vector
const API_BASE = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    initDragAndDrop();
    initAuthentication();
    
    // Check if user session email is already preserved in memory
    const savedEmail = localStorage.getItem("userEmail");
    if (savedEmail) {
        bypassLogin(savedEmail);
    }
});

// === AUTHENTICATION SYSTEM FRAMEWORK ===
function initAuthentication() {
    const authForm = document.getElementById("authForm");
    const toggleAuthMode = document.getElementById("toggleAuthMode");
    const authTitle = document.getElementById("authTitle");
    const loginSubmitBtn = document.getElementById("loginSubmitBtn");
    const authAlert = document.getElementById("authAlert");
    
    let isLoginMode = true;

    toggleAuthMode.addEventListener("click", (e) => {
        e.preventDefault();
        isLoginMode = !isLoginMode;
        authAlert.innerText = "";
        
        if (isLoginMode) {
            authTitle.innerText = "A Resume Scanner Login";
            loginSubmitBtn.innerText = "Authenticate Entry";
            toggleAuthMode.innerText = "Don't have an account? Create one here";
        } else {
            authTitle.innerText = "Create New Account";
            loginSubmitBtn.innerText = "Register Credentials";
            toggleAuthMode.innerText = "Already registered? Return to Login";
        }
    });

    loginSubmitBtn.addEventListener("click", async () => {
        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value.trim();
        
        if (!email || !password) {
            authAlert.innerText = "Please complete all validation parameters.";
            return;
        }

        const endpoint = isLoginMode ? `${API_BASE}/login` : `${API_BASE}/register`;
        authAlert.style.color = "#a855f7";
        authAlert.innerText = "Processing secure network handshake...";

        try {
            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });
            const data = await response.json();

            if (!response.ok || data.status === "error") {
                authAlert.style.color = "#ef4444";
                authAlert.innerText = data.message || "Authentication checkpoint rejected.";
                return;
            }

            if (isLoginMode) {
                // 🛠️ FIX: Safely anchor the confirmed session profile tracking email inside local storage indices
                localStorage.setItem("userEmail", data.email);
                bypassLogin(data.email);
            } else {
                authAlert.style.color = "#10b981";
                authAlert.innerText = "Registration complete! Pivoting to login channel.";
                setTimeout(() => toggleAuthMode.click(), 1500);
            }
        } catch (err) {
            authAlert.style.color = "#ef4444";
            authAlert.innerText = "Gateway offline. Verify local backend hosting loop.";
        }
    });
}

function bypassLogin(email) {
    document.getElementById("profileEmail").innerText = email;
    document.getElementById("loginOverlay").style.display = "none";
    document.getElementById("mainAppContent").style.display = "flex";
    
    // Automatically query historical indexes isolated to this account path
    loadScanHistory();
}

// === STABLE NAVIGATION TAB SELECTORS ===
function initNavigation() {
    const buttons = document.querySelectorAll(".nav-btn");
    const panels = document.querySelectorAll(".view-panel");

    buttons.forEach(btn => {
        btn.addEventListener("click", () => {
            buttons.forEach(b => b.classList.remove("active"));
            panels.forEach(p => p.style.display = "none");

            btn.classList.add("active");
            
            if (btn.id === "navScan") {
                document.getElementById("scanView").style.display = "block";
            } else if (btn.id === "navHistory") {
                document.getElementById("historyView").style.display = "block";
                loadScanHistory();
            } else if (btn.id === "navCompare") {
                document.getElementById("compareView").style.display = "block";
            }
        });
    });
}

// === INTERACTIVE DRAG & DROP TRACKING ===
let uploadedFileReference = null;

function initDragAndDrop() {
    const dropZone = document.getElementById("dropZone");
    const fileInput = document.getElementById("resumeFile");
    const promptText = dropZone.querySelector(".drop-zone__prompt");

    dropZone.addEventListener("click", () => fileInput.click());

    fileInput.addEventListener("change", () => {
        if (fileInput.files.length) updateDropZoneLabel(fileInput.files[0]);
    });

    ["dragover", "drop"].forEach(event => {
        document.addEventListener(event, e => e.preventDefault());
    });

    dropZone.addEventListener("dragover", () => dropZone.classList.add("drop-zone--over"));
    ["dragleave", "dragend"].forEach(ev => {
        dropZone.addEventListener(ev, () => dropZone.classList.remove("drop-zone--over"));
    });

    dropZone.addEventListener("drop", (e) => {
        dropZone.classList.remove("drop-zone--over");
        if (e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            updateDropZoneLabel(e.dataTransfer.files[0]);
        }
    });

    function updateDropZoneLabel(file) {
        uploadedFileReference = file;
        promptText.innerHTML = `Selected parameter reference: <strong style="color: #a855f7;">${file.name}</strong>`;
    }

    // Connect core scanning analyzer pipeline trigger
    document.getElementById("scanBtn").addEventListener("click", runResumeDeepAnalysis);
    
    
    
}

// === CORE ENGINE RUNTIME CORE INTEGRATION ===
async function runResumeDeepAnalysis() {
    const jdText = document.getElementById("jobDescription").value.trim();
    const scanBtn = document.getElementById("scanBtn");
    
    if (!jdText) {
        alert("Please feed operational requirements parameters into job description interface.");
        return;
    }
    if (!uploadedFileReference) {
        alert("Please drop or browse a matching candidate asset before running optimization script.");
        return;
    }

    const formData = new FormData();
    formData.append("resume", uploadedFileReference);
    formData.append("job_description", jdText);

    scanBtn.disabled = true;
    scanBtn.innerText = "Running Deep Scan Analytics...";

    try {
        // 🛠️ FIX: Attach user profile authentication identity vector header
        const userEmail = localStorage.getItem("userEmail");
        const response = await fetch(`${API_BASE}/scan`, {
            method: "POST",
            headers: { "X-User-Email": userEmail },
            body: formData
        });

        if (!response.ok) throw new Error("Processing framework exception.");
        const data = await response.json();

        // Update radial dial metrics display
        const score = data.match_percentage;
        document.querySelector(".score-display").innerText = `${score}%`;
        
        const wrapper = document.querySelector(".radial-progress-wrapper");
        if (score >= 70) wrapper.style.borderColor = "#10b981";
        else if (score >= 40) wrapper.style.borderColor = "#f59e0b";
        else wrapper.style.borderColor = "#ef4444";

        document.getElementById("resultMessage").innerText = "Semantic compliance indexing complete. Review metrics framework layout below.";

        // --- Dynamic Before / After Progress Tracking Logic ---
        const currentScore = data.match_percentage;
        
        // Try to retrieve a previously saved baseline score for this specific session
        let baselineScore = localStorage.getItem("baselineScore");
        
        if (!baselineScore) {
            // First time scanning? Set the current score as the permanent baseline initial value
            localStorage.setItem("baselineScore", currentScore);
            baselineScore = currentScore;
        }
        
        // Render the values: Initial is your first attempt, New is your latest upload progress!
        document.querySelector(".score-old").innerText = `${parseFloat(baselineScore)}%`;
        document.querySelector(".score-new").innerText = `${currentScore}%`;

        // Expand deep component blocks
        renderDeepAnalysisPanels(data);
        
        
        
    } catch (err) {
        alert("Pipeline error: " + err.message);
    } finally {
        scanBtn.disabled = false;
        scanBtn.innerText = "Analyze Alignment Metrics";
    }
}

function renderDeepAnalysisPanels(data) {
    document.getElementById("deepAnalysisPanel").style.display = "grid";

    // 1. Keyword Tags
    const tagsContainer = document.getElementById("missingKeywordsContainer");
    tagsContainer.innerHTML = "";
    if (data.missing_keywords.length === 0) {
        tagsContainer.innerHTML = "<p class='suggestion-placeholder'>No vocabulary gaps tracked.</p>";
    } else {
        data.missing_keywords.forEach(kw => {
            const span = document.createElement("span");
            span.className = "keyword-tag";
            span.innerText = kw;
            tagsContainer.appendChild(span);
        });
    }

    // 2. Structural Audit Checks
    const auditContainer = document.getElementById("auditListContainer");
    auditContainer.innerHTML = "";
    const audits = [
        { label: "Structural Volume Check", val: data.structural_audit.word_count_status, pass: data.structural_audit.word_count_status.includes("Optimal") },
        { label: "Employment Framework Vector", val: data.structural_audit.has_experience, pass: data.structural_audit.has_experience === "Yes" },
        { label: "Educational Qualifications Directory", val: data.structural_audit.has_education, pass: data.structural_audit.has_education === "Yes" },
        { label: "Technology Catalog Inventory Matrix", val: data.structural_audit.has_skills, pass: data.structural_audit.has_skills === "Yes" }
    ];

    audits.forEach(item => {
        const li = document.createElement("li");
        li.className = "audit-item";
        li.innerHTML = `<span>${item.label}</span><span class="${item.pass ? 'status-pass' : 'status-fail'}">${item.val}</span>`;
        auditContainer.appendChild(li);
    });

    // 3. AI Suggestions List Builder
    const aiContainer = document.getElementById("aiSuggestionsContainer");
    aiContainer.innerHTML = "";
    if (data.ai_suggestions.length === 0) {
        aiContainer.innerHTML = "<p class='suggestion-placeholder'>No refinement recommendations generated.</p>";
    } else {
        data.ai_suggestions.forEach(bullet => {
            const div = document.createElement("div");
            div.className = "ai-bullet";
            div.innerText = bullet;
            aiContainer.appendChild(div);
        });
    }
}

// === REGISTRY INDEX MANAGEMENT LAYERS ===
async function loadScanHistory() {
    const tbody = document.getElementById("historyTableBody");
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Querying registry rows...</td></tr>`;

    try {
        // 🛠️ FIX: Pass user profile verification header to retrieve isolated records
        const userEmail = localStorage.getItem("userEmail");
        const res = await fetch(`${API_BASE}/history`, {
            headers: { "X-User-Email": userEmail }
        });
        const data = await res.json();

        tbody.innerHTML = "";
        if (data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No records linked to this session card profile yet.</td></tr>`;
            return;
        }

        data.forEach(row => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${row.date}</td>
                <td><strong>${row.job_title}</strong></td>
                <td style="font-weight:bold; color:${row.match_score >= 70 ? 'var(--accent-green)' : row.match_score >= 40 ? 'var(--accent-amber)' : 'var(--accent-red)'}">${row.match_score}%</td>
                <td style="color:var(--text-muted); font-size:0.85rem;">${row.file_name}</td>
                <td>
                    <button class="table-action-btn" onclick="purgeRegistryRow(${row.id})">Delete/button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--accent-red);">Failed loading account history indices.</td></tr>`;
    }
}

async function purgeRegistryRow(scanId) {
    if (!confirm("Are you sure you want to permanently delete this scan record from your personal history?")) return;
    
    try {
        // 🛠️ FIX: Include active tracking email header to handle multi-tenant constraints smoothly
        const userEmail = localStorage.getItem("userEmail");
        const response = await fetch(`${API_BASE}/history/${scanId}`, {
            method: "DELETE",
            headers: { "X-User-Email": userEmail }
        });
        if (response.ok) {
            loadScanHistory();
        } else {
            alert("Unable to remove index row entry.");
        }
    } catch (err) {
        alert("Network fault during relational purge cycle.");
    }
}

