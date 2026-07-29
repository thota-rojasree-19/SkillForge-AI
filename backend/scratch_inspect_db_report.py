import sqlite3
import json

db_path = r"c:\Users\sreer\OneDrive\Desktop\Aggroso\backend\aggroso.db"
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

print("=== 1. TABLES IN DATABASE ===")
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = [r[0] for r in cursor.fetchall()]
print("Tables found:", tables)

print("\n=== 2. TABLE SCHEMAS & FOREIGN KEYS ===")
for t in tables:
    if t.startswith("sqlite_"):
        continue
    print(f"\nTable: {t}")
    cursor.execute(f"PRAGMA table_info({t});")
    cols = cursor.fetchall()
    for col in cols:
        print(f"  Column: {col[1]} ({col[2]}) {'[PK]' if col[5] else ''}")
    cursor.execute(f"PRAGMA foreign_key_list({t});")
    fks = cursor.fetchall()
    for fk in fks:
        print(f"  FK: {fk[3]} -> {fk[2]}.{fk[4]}")

print("\n=== 3. USERS TABLE DATA ===")
cursor.execute("SELECT id, email, role, created_at FROM users;")
users = cursor.fetchall()
user_map = {}
for u in users:
    uid, email, role, created_at = u
    user_map[uid] = {"id": uid, "email": email, "role": role, "created_at": created_at}
    print(f"User: ID={uid}, Email={email}, Role={role}")

print("\n=== 4. SKILLS TABLE DATA ===")
cursor.execute("SELECT id, name, description, category, status, created_by, created_at FROM skills;")
skills = cursor.fetchall()

print(f"Total skills in DB: {len(skills)}")
for s in skills:
    sid, sname, sdesc, scat, sstat, sowner, screated = s
    owner_email = user_map.get(sowner, {}).get("email", f"UNKNOWN_OWNER ({sowner})")
    
    # Get latest version
    cursor.execute("SELECT version, created_at FROM skill_versions WHERE skill_id = ? ORDER BY created_at DESC LIMIT 1;", (sid,))
    ver_row = cursor.fetchone()
    ver_str = ver_row[0] if ver_row else "N/A"
    
    print(f"Skill: ID={sid}, Name={sname}, Status={sstat}, Version={ver_str}, Owner={owner_email} ({sowner}), Created={screated}")

print("\n=== 5. USER-SPECIFIC SKILL METRICS ===")
user_skills_summary = {}

for u in users:
    uid, email, role, _ = u
    cursor.execute("SELECT name, status FROM skills WHERE created_by = ?;", (uid,))
    u_skills = cursor.fetchall()
    
    draft_c = sum(1 for s in u_skills if s[1].lower() == 'draft')
    pending_c = sum(1 for s in u_skills if s[1].lower() == 'pending')
    approved_c = sum(1 for s in u_skills if s[1].lower() == 'approved')
    
    # Check published skills table for user
    cursor.execute("SELECT count(*) FROM published_skills WHERE published_by = ?;", (uid,))
    pub_c = cursor.fetchone()[0]
    
    user_skills_summary[uid] = {
        "email": email,
        "role": role,
        "total": len(u_skills),
        "draft": draft_c,
        "pending": pending_c,
        "approved": approved_c,
        "published": pub_c,
        "skill_names": [s[0] for s in u_skills]
    }
    
    print(f"\nUser: {email} (Role: {role}, ID: {uid})")
    print(f"  Total Skills: {len(u_skills)}")
    print(f"  Draft Skills: {draft_c}")
    print(f"  Pending Skills: {pending_c}")
    print(f"  Approved Skills: {approved_c}")
    print(f"  Published Skills: {pub_c}")
    print(f"  Skills: {', '.join([s[0] for s in u_skills]) if u_skills else 'None'}")

print("\n=== 6. ORPHAN SKILLS / DISCREPANCY ANALYSIS ===")
known_user_ids = set(user_map.keys())
cursor.execute("SELECT id, name, status, created_by FROM skills;")
all_skills = cursor.fetchall()

orphan_skills = [s for s in all_skills if s[3] not in known_user_ids]
print(f"Orphan Skills (owner ID not in users table): {len(orphan_skills)}")
for s in orphan_skills:
    print(f"  Orphan Skill: ID={s[0]}, Name={s[1]}, Status={s[2]}, OwnerID={s[3]}")

cursor.execute("SELECT status, count(*) FROM skills GROUP BY status;")
status_counts = cursor.fetchall()
print("\nSkills grouped by status across entire DB:", status_counts)

cursor.execute("SELECT count(*) FROM published_skills;")
total_published = cursor.fetchone()[0]
print(f"Total PublishedSkills entries: {total_published}")

sum_user_approved = sum(u["approved"] for u in user_skills_summary.values())
total_approved_in_db = sum(1 for s in all_skills if s[2].lower() == 'approved')

print(f"\nSum of user approved skills: {sum_user_approved}")
print(f"Total approved skills in DB: {total_approved_in_db}")

if sum_user_approved != total_approved_in_db:
    print(f"DISCREPANCY DETECTED! Difference: {total_approved_in_db - sum_user_approved}")
else:
    print("NO DISCREPANCY: Sum of user approved skills equals total approved skills in DB.")

conn.close()
