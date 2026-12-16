"""Copies every uploaded file out of Supabase Storage into ./files/<bucket>/<path>.

Run by .github/workflows/backup.yml after the database dump.
  * "media" (photos, logos, master plans) is public: downloaded without a key.
  * "documents" (private partner files) needs the SUPABASE_SERVICE_ROLE_KEY GitHub
    secret; without it those files are skipped (and the run says so).
The file list comes from the database (storage.objects), using SUPABASE_DB_URL.
"""
import os
import subprocess
import sys
import urllib.parse
import urllib.request

db_url = os.environ["DB_URL"]
key = os.environ.get("SERVICE_KEY", "").strip()
psql = os.environ.get("PSQL", "psql")

# The project id is in the database user name: postgres.<project-ref>
ref = urllib.parse.urlparse(db_url).username.split(".", 1)[1]
base = f"https://{ref}.supabase.co/storage/v1/object"

rows = subprocess.run(
    [psql, db_url, "-At", "-F", "\t", "-c",
     "select bucket_id, name from storage.objects "
     "where name not like '%.emptyFolderPlaceholder' order by 1, 2"],
    check=True, capture_output=True, text=True,
).stdout.splitlines()

copied = skipped = 0
failed = []
for row in rows:
    bucket, name = row.split("\t", 1)
    path = urllib.parse.quote(name)
    if bucket == "media":
        req = urllib.request.Request(f"{base}/public/media/{path}")
    elif key:
        req = urllib.request.Request(f"{base}/authenticated/{urllib.parse.quote(bucket)}/{path}")
        req.add_header("apikey", key)
        if key.startswith("eyJ"):  # older JWT-style keys also need this header
            req.add_header("Authorization", f"Bearer {key}")
    else:
        skipped += 1
        continue
    out = os.path.join("files", bucket, name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    try:
        with urllib.request.urlopen(req, timeout=60) as r, open(out, "wb") as f:
            f.write(r.read())
        copied += 1
    except Exception as e:  # keep going; report at the end
        failed.append(f"{bucket}/{name}: {e}")

print(f"Copied {copied} files.")
if skipped:
    print(f"::warning::Skipped {skipped} private files: add the SUPABASE_SERVICE_ROLE_KEY secret to back them up too.")
for f in failed:
    print(f"::error::Could not copy {f}")
sys.exit(1 if failed else 0)
