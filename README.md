# AI-Powered Resume Scanner

An AI-powered web application that analyzes resumes against job descriptions and provides useful insights to help candidates improve their resumes.

## Live Demo

https://ai-resume-analyzer-1-p4f8.onrender.com

## Project Overview

The AI Resume Scanner is a full-stack web application designed to help job seekers understand how well their resumes match a particular job description.

Users can upload their resumes in PDF or DOCX format and enter a job description. The application analyzes the resume, identifies matching and missing keywords, calculates a similarity score, and generates contextual AI-powered recommendations.

## Key Features

- User Registration and Login
- Resume Upload (PDF and DOCX)
- Job Description Analysis
- Resume and Job Description Matching
- ATS-style Similarity Score
- Matched Keyword Identification
- Missing Keyword Identification
- AI-Powered Resume Improvement Suggestions
- Contextual Recommendations Based on Job Descriptions
- Resume Analysis History
- Secure User Authentication

## Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Python
- Flask
- Flask-CORS
- Gunicorn

### Database
- SQLite

### AI and NLP
- Google Gemini API
- Scikit-learn
- TF-IDF
- Natural Language Processing

### Deployment and Tools
- Git
- GitHub
- Render
- Visual Studio Code

## How It Works

1. Create an account or log in.
2. Upload your resume in PDF or DOCX format.
3. Paste the target job description.
4. Click the Analyze Resume button.
5. The application extracts and processes the resume text.
6. It compares the resume with the job description.
7. The system displays the similarity score, matched keywords, and missing keywords.
8. AI generates recommendations to improve the resume.
9. Previous analysis results can be viewed through the history section.

## Project Structure

```text
ai_resume_scanner_complete/
│
├── backend/
│   ├── app.py
│   ├── models.py
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   ├── script.js
│   └── README.md
│
├── .gitignore
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/varsithaanand/ai-resume-analyzer.git
```

### 2. Navigate to the Backend Folder

```bash
cd ai_resume_scanner_complete/backend
```

Use the actual folder name created after cloning if it differs.

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

### 4. Install Dependencies

```bash
pip install -r requirements.txt
```

### 5. Configure Environment Variables

Create a `.env` file using `.env.example` as a reference.

Configure:

- SECRET_KEY
- FRONTEND_ORIGIN
- GEMINI_API_KEY (optional for live Gemini suggestions)

Never upload your `.env` file or expose API keys publicly.

### 6. Run the Backend

```bash
python app.py
```

### 7. Run the Frontend

Open the frontend folder using Visual Studio Code and run `index.html` using Live Server.

## Deployment

The project is deployed using Render.

- Backend: Render Web Service
- Frontend: Render Static Site

Live Website:

https://ai-resume-analyzer-1-p4f8.onrender.com

## Future Enhancements

- Support for additional resume formats.
- More advanced resume evaluation.
- Improved skill extraction.
- Resume template recommendations.
- Downloadable analysis reports.
- Integration with additional AI services.

## Disclaimer

The similarity percentage is an approximate text similarity score and should not be considered an official ATS score or a prediction of recruitment success.

## Author

Developed as a full-stack AI-based project.

GitHub: https://github.com/varsithaanand
