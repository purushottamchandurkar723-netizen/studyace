# Security Policy

At VidyPath, safeguarding Class 10 CBSE student data and providing a highly secure learning workspace are our highest operational mandates. This document outlines our security posture, branch protection protocols, and instructions for reporting vulnerabilities.

## 1. Supported Versions

We actively maintain and provide security patches for the following versions:

| Version | Supported          |
| ------- | ------------------ |
| v6.0.x  | :white_check_mark: |
| v2.5.x  | :white_check_mark: |
| < v2.5  | :x:                |

## 2. Our Security Posture

- **Privacy-First Architecture**: We strictly run all LLM operations, including Google Gemini API interactions, server-side via Node/Express proxy routes. No API secrets are ever exposed in client-side bundles.
- **Durable Identity Controls**: Student profile records, active revision progress, and tracking data are secured via Firestore Rules with explicit owner-matching checks.
- **Vulnerability Minimization**: Direct schema evaluations, enum parameter white-lists, and client input trimming prevent database poisoning or state manipulation.

## 3. Reporting a Vulnerability

If you discover a security vulnerability in VidyPath, please **do NOT** open a public GitHub issue. Public disclosures increase risk for active student accounts.

Instead, please report vulnerabilities by following our secure disclosure pipeline:

1. **Email the Security Team**: Send a detailed, encrypted report to [security@vidypath.edu](mailto:security@vidypath.edu) (or the corresponding organization contact).
2. **Include Key Metrics**:
   - Technical description of the issue.
   - Minimal steps or automated PoC (Proof of Concept) payload to reproduce.
   - Impact assessment (e.g., potential unauthorized reads, privilege mutation).
3. **Response Timeline**:
   - **Triage**: Within 24-48 hours.
   - **Resolution & Release**: Vulnerability remediation is prioritized and resolved within 7 calendar days depending on critical severity class.

We support responsible, coordinated vulnerability disclosure. We ask that researchers do not publish any write-up or release details until the fix has been completely rolled out code-base wide.

## 4. Automatic branch & Code Protection

All pull requests and commits in of this repository must conform to our core branch safety guidelines:
1. **Never Commit Hard-Coded Keys**: Any credential (e.g. `GEMINI_API_KEY`, `FIREBASE_API_KEY`) must live strictly inside local `.env` and be passed at run-time.
2. **Review Integrity**: Code changes require double-approval review before squash-merging to main-line.
