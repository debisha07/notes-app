from datetime import datetime, timezone

from flask import Flask, abort, jsonify, render_template, request
from flask_sqlalchemy import SQLAlchemy

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///notes.db"  
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024
db = SQLAlchemy(app)


def now():
    return datetime.now(timezone.utc)


class Note(db.Model):
    __tablename__ = "notes"
    note_id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.Text, nullable=False)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=now)
    updated_at = db.Column(db.DateTime, nullable=False, default=now, onupdate=now)


with app.app_context():
    db.create_all()


def read_note():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400)
    content, title = data.get("content"), data.get("title", "")
    if not isinstance(content, str) or not content.strip() or not isinstance(title, str):
        abort(400)
    title = title.strip() or content.strip().splitlines()[0]
    return title[:60], content


@app.get("/")
def home():
    return render_template("index.html")


@app.get("/notes")
def list_notes():
    notes = Note.query.order_by(Note.updated_at.desc()).all()
    return jsonify([{"id": n.note_id, "title": n.title} for n in notes])


@app.get("/notes/<int:note_id>")
def get_note(note_id):
    note = db.get_or_404(Note, note_id)
    return jsonify(id=note.note_id, title=note.title, content=note.content)


@app.post("/notes")
def create_note():
    title, content = read_note()
    note = Note(title=title, content=content)
    db.session.add(note)
    db.session.commit()
    return jsonify(id=note.note_id, title=note.title), 201


@app.put("/notes/<int:note_id>")
def update_note(note_id):
    note = db.get_or_404(Note, note_id)
    note.title, note.content = read_note()
    db.session.commit()
    return jsonify(id=note.note_id, title=note.title)


@app.delete("/notes/<int:note_id>")
def delete_note(note_id):
    db.session.delete(db.get_or_404(Note, note_id))
    db.session.commit()
    return "", 204


if __name__ == "__main__":
    app.run()