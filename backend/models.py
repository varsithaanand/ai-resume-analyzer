from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, timezone
import json

db = SQLAlchemy()

class UserAccount(db.Model):
    __tablename__ = 'user_accounts'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password = db.Column(db.String(150), nullable=False)
    
    # Establish a relationship back to their own private scans
    scans = db.relationship('ScanHistory', backref='owner', lazy=True, cascade="all, delete-orphan")

class ScanHistory(db.Model):
    __tablename__ = 'scan_history'
    id = db.Column(db.Integer, primary_key=True)
    # The magic line: ties this scan explicitly to a user ID cell
    user_id = db.Column(db.Integer, db.ForeignKey('user_accounts.id'), nullable=False)
    
    scan_date = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    job_title = db.Column(db.String(150), default="Software Engineer")
    match_score = db.Column(db.Float, nullable=False)
    file_name = db.Column(db.String(200), nullable=False)
    
    missing_keywords_json = db.Column(db.Text, nullable=False)
    structural_audit_json = db.Column(db.Text, nullable=False)
    ai_suggestions_json = db.Column(db.Text, nullable=False)

    @property
    def missing_keywords(self): 
        return json.loads(self.missing_keywords_json) if self.missing_keywords_json else []
        
    @property
    def structural_audit(self): 
        return json.loads(self.structural_audit_json) if self.structural_audit_json else {}
        
    @property
    def ai_suggestions(self): 
        return json.loads(self.ai_suggestions_json) if self.ai_suggestions_json else []