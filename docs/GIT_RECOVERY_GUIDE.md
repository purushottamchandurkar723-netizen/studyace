# Git History Cleanup & File Purge Guide

This guide describes how to completely purge large, accidental binary files from your repository's historical commits. This ensures that:
- Clones and fetches are extremely fast and utilize minimum bandwidth (important for students on mobile data connections).
- No orphaned files or zip packages (e.g. `studyace-–-cbse-class-10-real.zip`) are left dangling in the commit history.

---

## The Target File

The specific objective is to remove `studyace-–-cbse-class-10-real.zip` (approx. 2.4MB) completely from the root history.

---

## Option A: Using `git-filter-repo` (Recommended)

`git-filter-repo` is the modern, officially recommended tool for rewriting history.

### Step 1: Install `git-filter-repo`
On Mac (using Homebrew):
```bash
brew install git-filter-repo
```
On Ubuntu/Debian:
```bash
sudo apt-get install git-filter-repo
```
Alternatively, via Python:
```bash
pip install git-filter-repo
```

### Step 2: Fresh Clone
Always make a fresh, mirrored or normal clone before rewriting history:
```bash
git clone git@github.com:purushottamchandurkar723-netizen/Vidyapath-.git vidypath-purge
cd vidypath-purge
```

### Step 3: Run the Purge Command
Run the command targeting the specific file path:
```bash
git filter-repo --path "studyace-–-cbse-class-10-real.zip" --invert-paths
```
*Note: If the filename contains special characters (like en-dash), ensure to match the exact string or run it on files matching the pattern:*
```bash
git filter-repo --analyze
# Review output then purge all zip archives:
git filter-repo --path-glob "*.zip" --invert-paths
```

### Step 4: Force Push to Remote
Force-push the rewritten history to your remote main-line:
```bash
git push origin --force --all
git push origin --force --tags
```

---

## Option B: Using BFG Repo-Cleaner (Fastest Alternative)

BFG is a simpler, faster alternative to `git-filter-repo` written in Java.

### Step 1: Download BFG
Download the `.jar` from the [BFG Official Site](https://rtyley.github.io/bfg-repo-cleaner/) or install via package manager:
```bash
brew install bfg
```

### Step 2: Clone the Repository with `--mirror`
```bash
git clone --mirror git@github.com:purushottamchandurkar723-netizen/Vidyapath-.git
```

### Step 3: Run BFG to Delete the Large File
Identify the file name exactly or delete all zip archives:
```bash
bfg --delete-files "studyace-–-cbse-class-10-real.zip" Vidyapath-.git
# OR to strip all zip files:
bfg --delete-files "*.zip" Vidyapath-.git
```

### Step 4: Prune and Garbage Collect
Move into the mirror directory and force-clean the reflogs:
```bash
cd Vidyapath-.git
git reflog expire --expire=now --all && git gc --prune=now --aggressive
```

### Step 5: Force Push Back
```bash
git push --force
```

---

## Automated History Cleanup Script

Keep this script (`scripts/clean-history.sh`) handy in your local development workspace to execute the cleanup automatically.

Create a file named `scripts/clean-history.sh` locally with:
```bash
#!/usr/bin/env bash
set -euo pipefail

# Confirm we are in Git repo
if [ ! -d .git ]; then
  echo "Error: Must run from Git root directory." >&2
  exit 1
fi

echo "== VidyPath Git History Cleaner =="
echo "WARNING: This script rewrites git history. Ensure you have a backup clone!"
read -p "Are you sure you want to proceed? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
  echo "Aborted."
  exit 0
fi

# Modern git-filter-repo implementation
if command -v git-filter-repo &> /dev/null; then
  echo "Running git-filter-repo to clean large zip files..."
  git filter-repo --path-glob "*.zip" --invert-paths --force
else
  echo "Error: 'git-filter-repo' is not installed. Please install it first." >&2
  exit 1
fi

echo "--------------------------------------------------------"
echo "Cleanup completed successfully!"
echo "Run: 'git push origin --force --all' to apply to remote."
echo "--------------------------------------------------------"
```
