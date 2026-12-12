import json
import os
import re
from datetime import datetime, timezone
from functools import wraps

import docx
import google.generativeai as genai
import pdfplumber
from flask import Flask, jsonify, request
from flask_cors import CORS
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from models import db, UserAccount, ScanHistory

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
ALLOWED_EXTENSIONS = {"pdf", "docx"}
MAX_CONTENT_LENGTH = 8 * 1024 * 1024
TOKEN_MAX_AGE_SECONDS = 8 * 60 * 60

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_CONTENT_LENGTH
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
    "DATABASE_URL", "sqlite:///app.db"
).replace("postgres://", "postgresql://", 1)
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

secret_key = os.environ.get("SECRET_KEY")
if not secret_key:
    # Local development fallback only. Set a stable SECRET_KEY in production.
    secret_key = "local-development-only-change-this-secret"
app.config["SECRET_KEY"] = secret_key

db.init_app(app)

frontend_origins = [
    origin.strip()
    for origin in os.environ.get(
        "FRONTEND_ORIGIN",
        "http://127.0.0.1:5500,http://localhost:5500"
    ).split(",")
    if origin.strip()
]
CORS(
    app,
    resources={r"/*": {"origins": frontend_origins}},
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "DELETE", "OPTIONS"],
)

token_serializer = URLSafeTimedSerializer(app.config["SECRET_KEY"], salt="resume-scanner-auth")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

with app.app_context():
    db.create_all()


def create_auth_token(user):
    return token_serializer.dumps({"user_id": user.id})


def get_current_user():
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None

    token = auth_header.split(" ", 1)[1].strip()
    if not token:
        return None

    try:
        payload = token_serializer.loads(token, max_age=TOKEN_MAX_AGE_SECONDS)
        user_id = payload.get("user_id")
        if not user_id:
            return None
        return db.session.get(UserAccount, int(user_id))
    except (BadSignature, SignatureExpired, ValueError, TypeError):
        return None


def login_required(view_function):
    @wraps(view_function)
    def wrapped(*args, **kwargs):
        user = get_current_user()
        if user is None:
            return jsonify({"error": "Authentication required. Please log in again."}), 401
        request.current_user = user
        return view_function(*args, **kwargs)
    return wrapped


def extract_text_from_pdf(file_storage):
    file_storage.stream.seek(0)
    pages_text = []
    with pdfplumber.open(file_storage.stream) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                pages_text.append(page_text)
    return "\n".join(pages_text)


def extract_text_from_docx(file_storage):
    file_storage.stream.seek(0)
    document = docx.Document(file_storage.stream)
    paragraphs = [paragraph.text for paragraph in document.paragraphs]
    table_text = []
    for table in document.tables:
        for row in table.rows:
            table_text.extend(cell.text for cell in row.cells)
    return "\n".join(paragraphs + table_text)


def clean_and_tokenize(text):
    words = re.findall(r"\b[a-z0-9+#.]{2,}\b", text.lower())
    it_skills = {
        "python", "java", "javascript", "typescript", "flask", "django", "fastapi",
        "react", "node", "nodejs", "postgresql", "mysql", "nosql", "sql", "docker",
        "aws", "azure", "git", "github", "restful", "api", "apis", "microservices",
        "html5", "css3", "html", "css", "agile", "scrum", "devops", "testing",
        "security", "jwt", "oauth", "linux", "networking", "kubernetes", "mongodb",
        "c", "cpp", "c++", "c#", "cloud", "oracle", "spring", "hibernate"
    }
    return [word for word in words if word in it_skills]


def generate_live_gemini_suggestions(resume_text, job_description, missing_keywords):
    """Create resume-specific suggestions without inventing candidate experience."""
    keywords = list(dict.fromkeys(missing_keywords or []))[:3]

    # Useful, honest fallback when Gemini is not configured or unavailable.
    fallback = [
        f"If you have genuinely used {keyword}, add one specific project, task, or result showing how you applied it."
        for keyword in keywords
    ]
    if not GEMINI_API_KEY:
        return fallback or [
            "Compare each required skill with your projects and add concrete evidence only where it is true."
        ]

    try:
        model = genai.GenerativeModel("gemini-2.5-flash")
        prompt = f"""
Act as a careful, evidence-based resume reviewer. Analyze THIS resume against THIS job description.
Return exactly three different, actionable suggestions for improving this particular resume.

Rules:
- Make each suggestion specific to details actually present in the resume or job description.
- Refer to an actual project, skill, section, or requirement when one is available.
- Do not repeat the same advice using different words.
- Avoid generic advice such as 'improve your resume' or 'add more keywords'.
- Never claim the candidate has a skill, experience, certification, or achievement that is not stated.
- If a missing skill is not evidenced in the resume, phrase it conditionally: only add it if the candidate genuinely has that experience.
- Give a concrete edit the candidate can make, not broad motivation.
- Each suggestion should be one or two concise sentences.

Missing keywords detected by the scanner: {", ".join(keywords) if keywords else "None detected"}

RESUME TEXT:
{resume_text[:3500]}

TARGET JOB DESCRIPTION:
{job_description[:3500]}

Return only three numbered suggestions, with no introduction or conclusion.
"""
        response = model.generate_content(
            prompt,
            generation_config={"temperature": 0.75, "max_output_tokens": 350},
        )
        response_text = getattr(response, "text", "") or ""
        suggestions = []
        seen = set()
        for line in response_text.splitlines():
            cleaned = re.sub(r"^\s*(?:[-*•]|\d+[.)])\s*", "", line).strip()
            if not cleaned:
                continue
            normalized = re.sub(r"\W+", " ", cleaned.lower()).strip()
            if normalized and normalized not in seen:
                seen.add(normalized)
                suggestions.append(cleaned)
        if suggestions:
            return suggestions[:3]
        return fallback or ["Review the job requirements and add truthful, specific evidence from your experience."]
    except Exception as error:
        app.logger.warning("Gemini suggestions unavailable: %s", error)
        return fallback or ["Review the job requirements and add truthful, specific evidence from your experience."]


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({"error": "File is too large. Maximum upload size is 8 MB."}), 413


@app.get("/health")
def health():
    return jsonify({"status": "ok", "service": "AI Resume Scanner"})


@app.post("/register")
def handle_register():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return jsonify({"status": "error", "message": "Email and password are required."}), 400
    if len(email) > 150 or "@" not in email:
        return jsonify({"status": "error", "message": "Please enter a valid email address."}), 400
    if len(password) < 8:
        return jsonify({"status": "error", "message": "Password must be at least 8 characters."}), 400

    if UserAccount.query.filter_by(email=email).first():
        return jsonify({"status": "error", "message": "An account with this email already exists."}), 409

    user = UserAccount(email=email, password=generate_password_hash(password))
    db.session.add(user)
    db.session.commit()
    return jsonify({"status": "success", "message": "Account created. Please log in."}), 201


@app.post("/login")
def handle_login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    user = UserAccount.query.filter_by(email=email).first()
    valid_password = False

    if user:
        try:
            valid_password = check_password_hash(user.password, password)
        except (ValueError, TypeError):
            valid_password = False

        # One-time compatibility for accounts created before password hashing was added.
        # A successful legacy login immediately replaces the stored plain-text value.
        if not valid_password and user.password == password:
            user.password = generate_password_hash(password)
            db.session.commit()
            valid_password = True

    if not user or not valid_password:
        return jsonify({"status": "error", "message": "Invalid email or password."}), 401

    return jsonify({
        "status": "success",
        "email": user.email,
        "token": create_auth_token(user),
        "message": "Login successful."
    })


@app.get("/me")
@login_required
def current_profile():
    return jsonify({"email": request.current_user.email})


@app.post("/logout")
def logout():
    # Tokens are short-lived and stored only in the browser session.
    # The frontend removes its token when the user logs out.
    return jsonify({"status": "success", "message": "Logged out on this device."})


@app.post("/scan")
@login_required
def scan_resume():
    if "resume" not in request.files or "job_description" not in request.form:
        return jsonify({"error": "Please provide a resume and job description."}), 400

    resume_file = request.files["resume"]
    job_description = request.form.get("job_description", "").strip()
    original_filename = resume_file.filename or ""
    safe_filename = secure_filename(original_filename)

    if not safe_filename:
        return jsonify({"error": "Please choose a valid resume file."}), 400
    extension = safe_filename.rsplit(".", 1)[-1].lower() if "." in safe_filename else ""
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify({"error": "Unsupported file. Please upload PDF or DOCX."}), 400
    if not job_description:
        return jsonify({"error": "Please enter the job description."}), 400

    try:
        if extension == "pdf":
            resume_text = extract_text_from_pdf(resume_file)
        else:
            resume_text = extract_text_from_docx(resume_file)

        if not resume_text.strip():
            return jsonify({"error": "No readable text found. Please use a text-based PDF or DOCX."}), 400

        vectorizer = TfidfVectorizer(stop_words="english")
        try:
            matrix = vectorizer.fit_transform([job_description, resume_text])
            score = round(float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0]) * 100, 2)
        except ValueError:
            score = 0.0

        job_skills = clean_and_tokenize(job_description)
        resume_skills = set(clean_and_tokenize(resume_text))
        missing_keywords = list(dict.fromkeys(
            skill for skill in job_skills if skill not in resume_skills
        ))[:12]

        word_count = len(resume_text.split())
        lower_resume = resume_text.lower()
        structural_audit = {
            "word_count_status": "Optimal" if 300 <= word_count <= 1000 else f"Review ({word_count} words)",
            "has_experience": "Yes" if re.search(r"\b(experience|employment|work history)\b", lower_resume) else "Review section",
            "has_education": "Yes" if re.search(r"\b(education|degree|university|college)\b", lower_resume) else "Review section",
            "has_skills": "Yes" if re.search(r"\b(skills|technologies|expertise|competencies)\b", lower_resume) else "Review section"
        }

        suggestions = generate_live_gemini_suggestions(
            resume_text, job_description, missing_keywords
        )

        first_line = job_description.splitlines()[0].strip() if job_description.splitlines() else ""
        job_title = re.sub(r"^(position|title)\s*:\s*", "", first_line, flags=re.IGNORECASE)
        if not job_title or len(job_title) > 150:
            job_title = "Resume Match"

        scan = ScanHistory(
            user_id=request.current_user.id,
            job_title=job_title,
            match_score=score,
            file_name=safe_filename,
            missing_keywords_json=json.dumps(missing_keywords),
            structural_audit_json=json.dumps(structural_audit),
            ai_suggestions_json=json.dumps(suggestions),
        )
        db.session.add(scan)
        db.session.commit()

        return jsonify({
            "scan_id": scan.id,
            "match_percentage": score,
            "missing_keywords": missing_keywords,
            "structural_audit": structural_audit,
            "ai_suggestions": suggestions,
        })
    except Exception:
        db.session.rollback()
        app.logger.exception("Resume scan failed")
        return jsonify({"error": "The resume could not be processed. Check the file and try again."}), 500


@app.get("/history")
@login_required
def get_history():
    scans = (
        ScanHistory.query
        .filter_by(user_id=request.current_user.id)
        .order_by(ScanHistory.scan_date.desc())
        .all()
    )
    return jsonify([{
        "id": scan.id,
        "date": scan.scan_date.strftime("%Y-%m-%d %H:%M"),
        "job_title": scan.job_title,
        "match_score": scan.match_score,
        "file_name": scan.file_name,
    } for scan in scans])


@app.get("/history/<int:scan_id>")
@login_required
def get_single_scan(scan_id):
    scan = ScanHistory.query.filter_by(
        id=scan_id, user_id=request.current_user.id
    ).first_or_404()
    return jsonify({
        "id": scan.id,
        "match_percentage": scan.match_score,
        "missing_keywords": scan.missing_keywords,
        "structural_audit": scan.structural_audit,
        "ai_suggestions": scan.ai_suggestions,
    })


@app.delete("/history/<int:scan_id>")
@login_required
def delete_scan(scan_id):
    scan = ScanHistory.query.filter_by(
        id=scan_id, user_id=request.current_user.id
    ).first_or_404()
    db.session.delete(scan)
    db.session.commit()
    return jsonify({"status": "success", "message": "Scan history deleted."})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5000)), debug=False)
