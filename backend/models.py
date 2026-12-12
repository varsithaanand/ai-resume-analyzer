from datetime import datetime, timezone
import json

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class UserAccount(db.Model):
    __tablename__ = "user_accounts"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    password = db.Column(db.String(255), nullable=False)

    scans = db.relationship(
        "ScanHistory",
        backref="owner",
        lazy=True,
        cascade="all, delete-orphan",
    )


class ScanHistory(db.Model):
    __tablename__ = "scan_history"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user_accounts.id"),
        nullable=False,
        index=True,
    )
    scan_date = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    job_title = db.Column(db.String(150), default="Resume Match")
    match_score = db.Column(db.Float, nullable=False)
    file_name = db.Column(db.String(200), nullable=False)
    missing_keywords_json = db.Column(db.Text, nullable=False, default="[]")
    structural_audit_json = db.Column(db.Text, nullable=False, default="{}")
    ai_suggestions_json = db.Column(db.Text, nullable=False, default="[]")

    @property
    def missing_keywords(self):
        return json.loads(self.missing_keywords_json or "[]")

    @property
    def structural_audit(self):
        return json.loads(self.structural_audit_json or "{}")

    @property
    def ai_suggestions(self):
        return json.loads(self.ai_suggestions_json or "[]")
