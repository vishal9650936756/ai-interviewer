import io

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pypdf import PdfWriter

import resume_routes
from resume_matcher import clean_skills, drop_met_alternatives, find_known_skills, has_skill, score_resume


@pytest.mark.parametrize("text, skill, expected", [
    ("Built with React.js", "React", True),
    ("Built with React", "ReactJS", True),
    ("JavaScript developer", "Java", False),
    ("C++ and C#", "C", False),
    ("C, C++", "C", True),
    ("C++, Python.", "C++", True),
    ("React.js only", "JavaScript", False),
    ("Ready to go further", "Go", False),
    ("Languages: Go, Python", "Golang", True),
    ("the rest of the team", "REST API", False),
    ("Built RESTful APIs", "REST APIs", True),
    ("the next step", "Next.js", False),
    ("Data Structures &\nAlgorithms", "DSA", True),
    ("Python", "", False),
])
def test_has_skill(text, skill, expected):
    assert has_skill(text, skill) is expected


def test_clean_skills_removes_invented_and_repeated():
    assert clean_skills(["React", "React.js", "Docker", "SQL."], "We use React and SQL") == ["React", "SQL"]


def test_skill_cannot_be_required_and_preferred():
    assert clean_skills(["ReactJS", "AWS"], "React, ReactJS, AWS", already_seen=["React"]) == ["AWS"]


def test_known_skills_are_found_and_sorted():
    job = "Express interest early. Design REST APIs with Node.js. Study data structures.\nDocker is a plus."
    required, preferred = find_known_skills(job)
    assert sorted(required) == ["Node.js", "REST APIs", "data structures"]
    assert preferred == ["Docker"]


@pytest.mark.parametrize("resume, expected", [
    ("I use MongoDB", ["Git", "MongoDB"]),
    ("I use PostgreSQL", ["Git", "PostgreSQL"]),
    ("I use neither", ["Git", "MongoDB", "PostgreSQL"]),
])
def test_one_alternative_is_enough(resume, expected):
    job = "Git, and MongoDB or PostgreSQL"
    assert drop_met_alternatives(["Git", "MongoDB", "PostgreSQL"], resume, job) == expected


def test_required_skills_count_double():
    result = score_resume("Python and React", ["Python", "Docker"], ["React"])
    assert result == {"matchScore": 60, "matchedSkills": ["Python", "React"],
                      "missingRequired": ["Docker"], "missingPreferred": []}


def test_no_skills_is_an_error():
    with pytest.raises(ValueError):
        score_resume("Python", [], [])


app = FastAPI()
app.include_router(resume_routes.router)
client = TestClient(app)
JOB = "We need a developer who knows Python and Docker. React is a plus for this role."


def post(data, job=JOB):
    return client.post("/analyze-resume", files={"file": ("cv.pdf", data, "application/pdf")},
                       data={"job_description": job})


def blank_pdf(pages=1):
    writer, out = PdfWriter(), io.BytesIO()
    for _ in range(pages):
        writer.add_blank_page(200, 200)
    writer.write(out)
    return out.getvalue()


@pytest.mark.parametrize("data, job, status", [
    (b"not a pdf", JOB, 415),
    (b"%PDF-1.4 broken", JOB, 422),
    (blank_pdf(), JOB, 422),
    (blank_pdf(11), JOB, 422),
    (b"%PDF" + b"0" * (5 * 1024 * 1024), JOB, 413),
    (blank_pdf(), "too short", 422),
])
def test_bad_input_is_rejected(data, job, status):
    assert post(data, job).status_code == status


def test_full_analysis_with_fake_model(monkeypatch):
    monkeypatch.setattr(resume_routes, "extract_pdf_text", lambda data: "Python developer. Built a React app.")
    replies = iter(['{"required": ["Python", "Docker", "Rust"], "preferred": ["React"]}',
                    '{"questions": ["Q1", " ", "Q2"]}'])
    monkeypatch.setattr(resume_routes.ollama, "generate", lambda **kw: {"response": next(replies)})
    assert post(b"").json() == {"matchScore": 60, "matchedSkills": ["Python", "React"],
                                "missingRequired": ["Docker"], "missingPreferred": [], "questions": ["Q1", "Q2"]}


def test_model_problems_give_clear_errors(monkeypatch):
    monkeypatch.setattr(resume_routes, "extract_pdf_text", lambda data: "Python developer")
    monkeypatch.setattr(resume_routes.ollama, "generate", lambda **kw: {"response": "not json"})
    assert post(b"").status_code == 502

    def offline(**kw):
        raise ConnectionError
    monkeypatch.setattr(resume_routes.ollama, "generate", offline)
    assert post(b"").status_code == 503
