# Branch Protection Policy & Configuration Guide

This document outlines the required Branch Protection parameters that must be activated on the VidyPath github repository main branch (`main` or `master`) to prevent direct merges, protect minor student security credentials, and ensure structural code reviews.

---

## 🔒 Mandatory Branch Rules Checklist

Please navigate to your repository dashboard on GitHub:
**`Settings > Branches > Add branch protection rule`**

Set the channel pattern to `main` (or matching production branch name) and enable these core configurations:

### 1. Require a Pull Request Before Merging
- [x] **Active**: This blocks direct commits (`git push origin main` or admin direct commits).
- [x] **Require Approvals**: Set minimum approvals to **`1`** (recommended `2` for distributed code-bases).
- [x] **Dismiss stale pull request approvals when new commits are pushed**: If a contributor pushes additional commits to an already approved PR, all approvals are automatically revoked, requiring fresh review.

### 2. Require Status Checks to Pass Before Merging
- [x] **Active**: Guarantees code compiles and passes syntax checks before merging is permitted.
- [x] **Require branches to be up to date before merging**: Prevents merge conflicts and drift by enforcing that the PR branch incorporates the absolute latest commits from `main`.
- [x] **Status Checks to Require**:
  - `Lint and Type Check (npm run lint)`
  - `Security & Build Check (npm run build)`

### 3. Require Signed Commits
- [x] **Active**: Enforces cryptographic GPG verification on commits, preventing source-spoofing attacks.

### 4. Do Not Allow Bypassing Above Settings
- [x] **Include Administrators**: Forces high-privilege repository admins and organization owners to adhere strictly to the review loop and compliance checks.

---

## 🛠️ Automated Setup via GitHub API (Admin Script)

If you are a repository administrator running GitHub CLI (`gh`), you can configure the main branch rules instantly:

Create or execute this script under `scripts/setup-branch-protection.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail

# Confirm gh is installed
if ! command -v gh &> /dev/null; then
  echo "Error: GitHub CLI ('gh') is required and not found." >&2
  exit 1
fi

echo "Deploying branch protection parameters..."

gh api -X PUT /repos/purushottamchandurkar723-netizen/Vidyapath-/branches/main/protection \
  -H "Accept: application/vnd.github+json" \
  --input - <<EOF
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "VidyPath Security Scanning Workflow",
      "Lint and Type Checks"
    ]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": true,
    "required_approving_review_count": 1
  },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false
}
EOF

echo "✓ Branch protection rule configured successfully on branch 'main'!"
```
