// The database design, as one SQL script. Run on every start; every statement is IF NOT EXISTS.
export default String.raw`-- SkillSync v2 schema (SQLite). Run automatically by server/db.js.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt          TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS roles (
  id          INTEGER PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  summary     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skills (
  id          INTEGER PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL CHECK (category IN ('language','frontend','backend','data','devops','practice')),
  est_hours   INTEGER NOT NULL CHECK (est_hours > 0),
  summary     TEXT NOT NULL
);

-- Which skill should be learned before which (a DAG).
CREATE TABLE IF NOT EXISTS skill_prereqs (
  skill_id  INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  prereq_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY (skill_id, prereq_id),
  CHECK (skill_id <> prereq_id)
);

CREATE TABLE IF NOT EXISTS learning_resources (
  id        INTEGER PRIMARY KEY,
  skill_id  INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  title     TEXT NOT NULL,
  url       TEXT NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('read','watch','practice','build')),
  est_hours INTEGER NOT NULL CHECK (est_hours > 0)
);
CREATE INDEX IF NOT EXISTS idx_resources_skill ON learning_resources(skill_id);

CREATE TABLE IF NOT EXISTS job_postings (
  id         INTEGER PRIMARY KEY,
  role_id    INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  company    TEXT NOT NULL,
  location   TEXT NOT NULL,
  remote     INTEGER NOT NULL DEFAULT 0 CHECK (remote IN (0,1)),
  salary_min INTEGER,
  salary_max INTEGER,
  posted_at  TEXT NOT NULL,
  CHECK (salary_max IS NULL OR salary_min IS NULL OR salary_max >= salary_min)
);
CREATE INDEX IF NOT EXISTS idx_postings_role_date ON job_postings(role_id, posted_at);

CREATE TABLE IF NOT EXISTS posting_skills (
  posting_id INTEGER NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  skill_id   INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY (posting_id, skill_id)
);
CREATE INDEX IF NOT EXISTS idx_posting_skills_skill ON posting_skills(skill_id);

-- 0 = never used, 1 = aware, 2 = can follow a tutorial, 3 = can build alone, 4 = can teach it
CREATE TABLE IF NOT EXISTS user_skills (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id   INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  level      INTEGER NOT NULL CHECK (level BETWEEN 0 AND 4),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, skill_id)
);

CREATE TABLE IF NOT EXISTS roadmaps (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id    INTEGER NOT NULL REFERENCES roles(id),
  title      TEXT NOT NULL,
  weeks      INTEGER NOT NULL CHECK (weeks BETWEEN 1 AND 26),
  hours_per_week INTEGER NOT NULL CHECK (hours_per_week BETWEEN 2 AND 40),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_roadmaps_user ON roadmaps(user_id);

CREATE TABLE IF NOT EXISTS roadmap_weeks (
  id         INTEGER PRIMARY KEY,
  roadmap_id INTEGER NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
  week_no    INTEGER NOT NULL,
  title      TEXT NOT NULL,
  goal       TEXT NOT NULL,
  UNIQUE (roadmap_id, week_no)
);

CREATE TABLE IF NOT EXISTS roadmap_tasks (
  id           INTEGER PRIMARY KEY,
  week_id      INTEGER NOT NULL REFERENCES roadmap_weeks(id) ON DELETE CASCADE,
  skill_id     INTEGER REFERENCES skills(id),
  title        TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('read','watch','practice','build')),
  url          TEXT,
  est_hours    INTEGER NOT NULL CHECK (est_hours > 0),
  done         INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_tasks_week ON roadmap_tasks(week_id);

CREATE TABLE IF NOT EXISTS activity_log (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  ref_id     INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_activity_user_day ON activity_log(user_id, created_at);

-- ---------------------------------------------------------------------------
-- Triggers: keep derived data consistent inside the database itself.
-- ---------------------------------------------------------------------------

-- Completing or un-completing a task stamps it, touches the roadmap and logs activity.
CREATE TRIGGER IF NOT EXISTS trg_task_done_stamp
AFTER UPDATE OF done ON roadmap_tasks
WHEN OLD.done <> NEW.done
BEGIN
  UPDATE roadmap_tasks
     SET completed_at = CASE WHEN NEW.done = 1 THEN datetime('now') END
   WHERE id = NEW.id;

  UPDATE roadmaps
     SET updated_at = datetime('now')
   WHERE id = (SELECT roadmap_id FROM roadmap_weeks WHERE id = NEW.week_id);

  INSERT INTO activity_log (user_id, kind, ref_id)
  SELECT r.user_id, CASE WHEN NEW.done = 1 THEN 'task_done' ELSE 'task_undone' END, NEW.id
    FROM roadmap_weeks w JOIN roadmaps r ON r.id = w.roadmap_id
   WHERE w.id = NEW.week_id;
END;

-- Saving a skill level always refreshes its timestamp.
CREATE TRIGGER IF NOT EXISTS trg_user_skill_touch
AFTER UPDATE OF level ON user_skills
BEGIN
  UPDATE user_skills SET updated_at = datetime('now')
   WHERE user_id = NEW.user_id AND skill_id = NEW.skill_id;
END;

-- ---------------------------------------------------------------------------
-- Views: reporting logic lives in SQL, the API just reads it.
-- ---------------------------------------------------------------------------

-- How often each skill appears in postings for each role.
CREATE VIEW IF NOT EXISTS v_role_skill_demand AS
WITH role_totals AS (
  SELECT role_id, COUNT(*) AS total FROM job_postings GROUP BY role_id
)
SELECT p.role_id,
       ps.skill_id,
       COUNT(*)                                   AS postings,
       rt.total                                   AS role_total,
       ROUND(100.0 * COUNT(*) / rt.total, 1)      AS demand_pct
  FROM posting_skills ps
  JOIN job_postings p ON p.id = ps.posting_id
  JOIN role_totals rt ON rt.role_id = p.role_id
 GROUP BY p.role_id, ps.skill_id;

-- Progress per roadmap and per week.
CREATE VIEW IF NOT EXISTS v_roadmap_progress AS
SELECT r.id AS roadmap_id,
       COUNT(t.id)                                        AS tasks_total,
       COALESCE(SUM(t.done), 0)                           AS tasks_done,
       COALESCE(SUM(t.est_hours), 0)                      AS hours_total,
       COALESCE(SUM(CASE WHEN t.done = 1 THEN t.est_hours END), 0) AS hours_done,
       CASE WHEN COUNT(t.id) = 0 THEN 0
            ELSE ROUND(100.0 * SUM(t.done) / COUNT(t.id)) END      AS percent
  FROM roadmaps r
  LEFT JOIN roadmap_weeks w ON w.roadmap_id = r.id
  LEFT JOIN roadmap_tasks t ON t.week_id = w.id
 GROUP BY r.id;

CREATE VIEW IF NOT EXISTS v_week_progress AS
SELECT w.id AS week_id, w.roadmap_id,
       COUNT(t.id) AS tasks_total,
       COALESCE(SUM(t.done), 0) AS tasks_done
  FROM roadmap_weeks w
  LEFT JOIN roadmap_tasks t ON t.week_id = w.id
 GROUP BY w.id;
`;
