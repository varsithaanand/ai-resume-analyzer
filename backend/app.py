from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import pdfplumber
import docx
import re
import json
import os
from datetime import datetime
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import google.generativeai as genai

from models import db, UserAccount, ScanHistory


app = Flask(__name__)
CORS(app)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///app.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db.init_app(app)

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "YOUR_FALLBACK_KEY_IF_NOT_SET")
genai.configure(api_key=GEMINI_API_KEY)

with app.app_context():
    db.create_all()
    if not UserAccount.query.filter_by(email="admin@resumescanner.com").first():
        default_user = UserAccount(email="admin@resumescanner.com", password="password123")
        db.session.add(default_user)
        db.session.commit()

# --- Helper function to verify current active user session context safely ---
def get_current_user_context():
    email = request.headers.get('X-User-Email')
    if not email:
        return None
    return UserAccount.query.filter_by(email=email.strip().lower()).first()

def extract_text_from_pdf(file):
    text = ""
    file.seek(0)
    with pdfplumber.open(file) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    return text

def extract_text_from_docx(file):
    file.seek(0)
    doc = docx.Document(file)
    text = [para.text for para in doc.paragraphs]
    return "\n".join(text)

def clean_and_tokenize(text):
    words = re.findall(r'\b[a-z0-9]{2,}\b', text.lower())
    it_skills = {
        'python', 'javascript', 'flask', 'django', 'fastapi', 'react', 'node', 'nodejs',
        'postgresql', 'mysql', 'nosql', 'sql', 'docker', 'aws', 'azure', 'git', 'github',
        'restful', 'apis', 'api', 'microservices', 'html5', 'css3', 'html', 'css', 
        'agile', 'scrum', 'ci/cd', 'devops', 'testing', 'security', 'jwt', 'oauth'
    }
    return [w for w in words if w in it_skills]

def generate_live_gemini_suggestions(resume, job_desc, gaps):
    if not GEMINI_API_KEY or GEMINI_API_KEY == "YOUR_FALLBACK_KEY_IF_NOT_SET":
        return [f"Add standard architectures containing '{m}' to balance missing gaps." for m in gaps[:3]]
    try:
        model = genai.GenerativeModel('gemini-2.5-flash')
        prompt = f"""
        You are an expert ATS optimization engine. Review this Candidate Resume against the Job Description.
        Identify how the candidate can integrate these specific missing skill keywords: {', '.join(gaps[:4])}.
        Provide exactly 3 highly actionable, professional bullet point recommendations detailing how to rephrase or add experience to align perfectly. Do not use markdown bolding or characters other than letters and standard punctuation. Keep each bullet point brief and concise under 25 words.
        Resume Text Snippet: {resume[:1200]}
        Job Description Text Snippet: {job_desc[:1200]}
        """
        response = model.generate_content(prompt)
        lines = [line.strip().replace('* ', '') for line in response.text.split('\n') if line.strip()]
        return lines[:3]
    except Exception as e:
        print(f"Gemini Fallback Triggered: {e}")
        return [f"Incorporate industry standard architectures utilizing '{m}'." for m in gaps[:3]]

@app.route('/register', methods=['POST'])
def handle_register():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '').strip()
    
    if not email or not password:
        return jsonify({"status": "error", "message": "Email and password are required fields."}), 400
        
    existing_user = UserAccount.query.filter_by(email=email).first()
    if existing_user:
        return jsonify({"status": "error", "message": "An account with this email already exists."}), 400
        
    new_user = UserAccount(email=email, password=password)
    db.session.add(new_user)
    db.session.commit()
    return jsonify({"status": "success", "message": "Account created successfully! You can now log in."})

@app.route('/login', methods=['POST'])
def handle_login():
    data = request.get_json() or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '').strip()
    
    user = UserAccount.query.filter_by(email=email).first()
    if user and user.password == password:
        return jsonify({"status": "success", "email": user.email})
        
    return jsonify({"status": "error", "message": "Invalid email credentials or incorrect password."}), 401

@app.route('/scan', methods=['POST'])
def scan_resume():
    user = get_current_user_context()
    if not user:
        return jsonify({"error": "Unauthorized session profile tracking state."}), 401
        
    if 'resume' not in request.files or 'job_description' not in request.form:
        return jsonify({"error": "Missing resume file or job description text."}), 400
    
    resume_file = request.files['resume']
    job_description = request.form['job_description']
    filename = resume_file.filename.lower()
    
    try:
        if filename.endswith('.pdf'):
            resume_text = extract_text_from_pdf(resume_file)
        elif filename.endswith('.docx'):
            resume_text = extract_text_from_docx(resume_file)
        else:
            return jsonify({"error": "Unsupported format. Use PDF or DOCX."}), 400
            
        if not resume_text.strip():
            return jsonify({"error": "Could not extract text from file."}), 400

        documents = [job_description, resume_text]
        vectorizer = TfidfVectorizer(stop_words='english')
        tfidf_matrix = vectorizer.fit_transform(documents)
        similarity_matrix = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])
        match_percentage = round(float(similarity_matrix[0][0]) * 100, 2)

        jd_skills = clean_and_tokenize(job_description)
        resume_skills = set(clean_and_tokenize(resume_text))
        skill_counts = {}
        for skill in jd_skills:
            if skill not in resume_skills:
                skill_counts[skill] = skill_counts.get(skill, 0) + 1
        sorted_missing = sorted(skill_counts.items(), key=lambda x: x[1], reverse=True)
        missing_keywords = [skill for skill, count in sorted_missing][:12]

        word_count = len(resume_text.split())
        structural_audit = {
            "word_count_status": "Optimal" if 300 <= word_count <= 1000 else f"Suboptimal ({word_count} words)",
            "has_experience": "Yes" if re.search(r'(experience|history|employment|work)', resume_text.lower()) else "Missing header",
            "has_education": "Yes" if re.search(r'(education|degree|university|college)', resume_text.lower()) else "Missing header",
            "has_skills": "Yes" if re.search(r'(skills|technologies|expertise|competencies)', resume_text.lower()) else "Missing header"
        }

        ai_suggestions = generate_live_gemini_suggestions(resume_text, job_description, missing_keywords)

        extracted_title = "Software Engineer Match"
        first_line = job_description.strip().split('\n')[0]
        if len(first_line) < 50:
            extracted_title = first_line.replace("Position:", "").replace("Title:", "").strip()

        new_scan = ScanHistory(
            user_id=user.id, # Saves the scan to the specific logged-in user profile
            job_title=extracted_title,
            match_score=match_percentage,
            file_name=resume_file.filename,
            missing_keywords_json=json.dumps(missing_keywords),
            structural_audit_json=json.dumps(structural_audit),
            ai_suggestions_json=json.dumps(ai_suggestions)
        )
        db.session.add(new_scan)
        db.session.commit()

        return jsonify({
            "match_percentage": match_percentage,
            "missing_keywords": missing_keywords,
            "structural_audit": structural_audit,
            "ai_suggestions": ai_suggestions
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/history', methods=['GET'])
def get_history():
    user = get_current_user_context()
    if not user:
        return jsonify({"error": "Unauthorized access."}), 401
        
    # Isolate queries: Only extract rows belonging to this user account
    scans = ScanHistory.query.filter_by(user_id=user.id).order_by(ScanHistory.scan_date.desc()).all()
    return jsonify([{
        "id": s.id,
        "date": s.scan_date.strftime("%Y-%m-%d %H:%M"),
        "job_title": s.job_title,
        "match_score": s.match_score,
        "file_name": s.file_name
    } for s in scans])

@app.route('/history/<int:scan_id>', methods=['GET'])
def get_single_scan(scan_id):
    user = get_current_user_context()
    if not user:
        return jsonify({"error": "Unauthorized access."}), 401
        
    scan = ScanHistory.query.filter_by(id=scan_id, user_id=user.id).first_or_404()
    return jsonify({
        "match_percentage": scan.match_score,
        "missing_keywords": json.loads(scan.missing_keywords_json) if scan.missing_keywords_json else [],
        "structural_audit": json.loads(scan.structural_audit_json) if scan.structural_audit_json else {},
        "ai_suggestions": json.loads(scan.ai_suggestions_json) if scan.ai_suggestions_json else []
    })

@app.route('/history/<int:scan_id>', methods=['DELETE'])
def delete_scan(scan_id):
    user = get_current_user_context()
    if not user:
        return jsonify({"error": "Unauthorized access."}), 401
    try:
        scan = ScanHistory.query.filter_by(id=scan_id, user_id=user.id).first_or_404()
        db.session.delete(scan)
        db.session.commit()
        return jsonify({"message": "Record removed safely out of relational indices."})
    except Exception as e:
        return jsonify({"error": str(e)}), 500



if __name__ == '__main__':
    app.run(debug=True, port=5000)