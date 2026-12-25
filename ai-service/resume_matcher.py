"""Skill matching and scoring. Plain Python with no AI, so every score can be explained."""
import re

# Different ways people write the same skill. The first name in each group is only a label.
ALIAS_GROUPS = [
    ["javascript", "js", "es6"],
    ["typescript", "ts"],
    ["react", "react.js", "reactjs"],
    ["node", "node.js", "nodejs"],
    ["express", "express.js", "expressjs"],
    ["vue", "vue.js", "vuejs"],
    ["angular", "angular.js", "angularjs"],
    ["next.js", "nextjs"],
    ["mongodb", "mongo"],
    ["postgresql", "postgres"],
    ["rest api", "rest apis", "restful api", "restful apis", "rest"],
    ["data structures and algorithms", "data structures & algorithms", "data structures", "dsa"],
    ["object-oriented programming", "object oriented programming", "oop", "oops"],
    ["dbms", "database management systems", "database management system"],
    ["operating systems", "operating system", "os"],
    ["machine learning", "ml"],
    ["natural language processing", "nlp"],
    ["amazon web services", "aws"],
    ["google cloud platform", "google cloud", "gcp"],
    ["kubernetes", "k8s"],
    ["ci/cd", "ci cd", "continuous integration"],
    ["scikit-learn", "sklearn", "scikit learn"],
    ["go", "golang"],
]
ALIASES = {name: group for group in ALIAS_GROUPS for name in group}

# These are also ordinary words or letters, so they must match with exact capitals.
CASE_SENSITIVE = {"go": "Go", "r": "R", "c": "C", "rest": "REST", "os": "OS"}

# A safety net for common skills the AI may overlook. Matched with exact capitals to avoid ordinary words.
KNOWN_SKILLS = [
    "Python", "Java", "JavaScript", "TypeScript", "C++", "C#", "PHP", "Kotlin", "SQL", "HTML", "CSS",
    "React", "React.js", "Node.js", "Express.js", "Angular", "Vue.js", "Next.js", "Redux", "Tailwind CSS",
    "Django", "Flask", "FastAPI", "Spring Boot", "GraphQL", "Socket.io", "JWT",
    "REST API", "REST APIs", "RESTful API", "RESTful APIs",
    "MySQL", "PostgreSQL", "MongoDB", "Redis", "Git", "GitHub", "Docker", "Kubernetes", "Linux", "Postman",
    "AWS", "Azure", "GCP", "Google Cloud", "CI/CD", "Jenkins", "Terraform", "Kafka",
    "PyTorch", "TensorFlow", "Scikit-learn", "Pandas", "NumPy", "Machine Learning", "machine learning", "NLP",
    "data structures", "Data structures", "Data Structures", "OOP", "DBMS",
]
PREFERRED_CUE = re.compile(r"\b(a plus|bonus|nice[- ]to[- ]have|good[- ]to[- ]have|preferred|desirable)\b", re.IGNORECASE)

REQUIRED_WEIGHT = 2
PREFERRED_WEIGHT = 1


def _contains(text, term):
    """True if term appears as a whole word: 'Java' must not match 'JavaScript', nor 'C' match 'C++'."""
    exact = CASE_SENSITIVE.get(term)
    pattern = r"(?<![\w.+#])" + re.escape(exact or term) + r"(?![\w+#])"
    return re.search(pattern, text, 0 if exact else re.IGNORECASE) is not None


def has_skill(text, skill):
    text = re.sub(r"\s+", " ", text)
    key = re.sub(r"\s+", " ", skill).strip().lower()
    return bool(key) and any(_contains(text, term) for term in ALIASES.get(key, [key]))


def clean_skills(skills, job_description, already_seen=()):
    """Drop duplicates and any skill the AI invented, meaning it is not in the job description."""
    seen = {ALIASES.get(s.lower(), [s.lower()])[0] for s in already_seen}
    result = []
    for skill in skills:
        skill = re.sub(r"\s+", " ", skill).strip(" .,;:-")
        label = ALIASES.get(skill.lower(), [skill.lower()])[0]
        if skill and label not in seen and has_skill(job_description, skill):
            seen.add(label)
            result.append(skill)
    return result


def find_known_skills(job_description):
    """Find KNOWN_SKILLS in the text. Returns (required, preferred), judged by the sentence each is in."""
    required, preferred = [], []
    for sentence in re.split(r"[.;!?]\s|\n", job_description):
        target = preferred if PREFERRED_CUE.search(sentence) else required
        target += [s for s in KNOWN_SKILLS if re.search(r"(?<![\w.+#])" + re.escape(s) + r"(?![\w+#])", sentence)]
    return required, preferred


def drop_met_alternatives(skills, resume_text, job_description):
    """For 'MongoDB or PostgreSQL', having one is enough, so the other is not counted as missing."""
    def are_alternatives(a, b):
        pair = rf"{re.escape(a)}\s+or\s+{re.escape(b)}|{re.escape(b)}\s+or\s+{re.escape(a)}"
        return re.search(rf"(?<!\w)(?:{pair})(?!\w)", job_description, re.IGNORECASE)

    found = [s for s in skills if has_skill(resume_text, s)]
    return [s for s in skills if s in found or not any(are_alternatives(s, f) for f in found)]


def score_resume(resume_text, required, preferred):
    """Score = weight of the skills found / weight of all skills. Required skills count double."""
    weights = [(s, REQUIRED_WEIGHT) for s in required] + [(s, PREFERRED_WEIGHT) for s in preferred]
    if not weights:
        raise ValueError("No skills to score")
    matched = [s for s, _ in weights if has_skill(resume_text, s)]
    earned = sum(w for s, w in weights if s in matched)
    return {
        "matchScore": round(100 * earned / sum(w for _, w in weights)),
        "matchedSkills": matched,
        "missingRequired": [s for s in required if s not in matched],
        "missingPreferred": [s for s in preferred if s not in matched],
    }
