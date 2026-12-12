# AI-Powered Resume Scanner & ATS Optimization Pipeline

A full-stack web application that evaluates resumes against job descriptions using Natural Language Processing (TF-IDF & Cosine Similarity) and Google Gemini AI. Designed as an interactive resume optimization coach, it calculates alignment scores, highlights missing technical keywords, audits resume structure, and tracks progress across multiple iterations.

---

## Features

- **Multi-Format Resume Parsing:** Extracts and cleans text from both `.pdf` (`pdfplumber`) and `.docx` (`python-docx`) files.
- **Mathematical Match Scoring:** Computes an exact alignment percentage (`0%–100%`) between a candidate's resume and a target job description using `scikit-learn` TF-IDF vectorization and Cosine Similarity.
- **Skill Gap & Keyword Detection:** Identifies high-priority technical keywords present in the job description that are missing from the resume.
- **Structural & Formatting Audit:** Checks optimal word count (`300–1,000` words) and verifies core resume sections (Experience, Education, Skills).
- **AI-Powered Bullet Recommendations:** Integrates with Google's Gemini API (`gemini-2.5-flash`) to generate three concise, actionable recommendations tailored to the missing keywords and role.
- **Before/After Progress Tracking:** Locks in an initial baseline scan score and compares subsequent revisions to measure improvement visually.
- **Multi-User Isolation & Scan History:** Supports user registration and login, isolating each user's scan history and metrics in SQLite via `X-User-Email` session headers.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+) |
| **Backend** | Python, Flask, Flask-CORS |
| **NLP & AI** | `scikit-learn`, `google-generativeai`, `pdfplumber`, `python-docx` |
| **Database** | SQLite, SQLAlchemy ORM |

---

## Project Structure

```text
AI-powered-Resume-Scanner/
├── .gitignore
├── README.md
├── backend/
│   ├── app.py              # Flask REST API, NLP pipeline, and Gemini integration
│   ├── models.py           # SQLAlchemy models (UserAccount & ScanHistory)
│   └── requirements.txt    # Python dependencies
└── frontend/
    ├── index.html          # Main dashboard and authentication UI
    ├── style.css           # Styling, layout, and progress dials
    └── script.js           # Client-side API calls, file uploads, and state handling
