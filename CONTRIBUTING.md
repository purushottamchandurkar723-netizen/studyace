# Contributing to VidyPath

We welcome contributions from engineers, educators, and the open-source community to improve VidyPath for CBSE students. Please review this guide to understand how to contribute.

---

## 1. Code of Conduct

By participating in this project, you agree to abide by our code guidelines and the [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

---

## 2. Our Development Principles

- **No Over-Engineering**: We focus strictly on the user's intent. Do not add unrequested features or modules to "playground-ify" or extend the core application's scope.
- **Strict Styling Guidelines**:
  - Always use **Tailwind CSS** utility classes directly instead of native inline custom styling or dedicated CSS sheets.
  - Do not introduce custom theme selectors unless requested; preserve the high-precision orange-accented palette.
- **DOM Stability & Quality Guidelines**:
  - Ensure any new interactive HTML elements (like checklists, input boxes, modal triggers, and buttons) include unique, identifiable `id` attributes.
  - Prioritize standard functional components and React 18+ Hook structures.

---

## 3. Pull Request Submission Checklist

Follow these steps to propose code modifications:

### Step 1: Branch Creation
Create a branch using clear, descriptive prefixes:
- `feature/new-practice-module`
- `bugfix/profile-tracker-render`
- `security/sanitize-inputs`

### Step 2: Verification Controls
Before pushing your branch, execute the local linter and ensure the assets compile seamlessly:
```bash
# Run lint checks
npm run lint

# Run compile tests
npm run build
```
PRs that fail compiler output will be automatically rejected by CI/CD.

### Step 3: Document Environment Variables
If your change requires a new environment variable, define it strictly with a blank template line inside `.env.example`. Never commit the actual values!

### Step 4: Submission
Submit your pull request targeting our `main` branch. Provide a comprehensive summary within the template. Be sure to reference any connected issue tracker numbers.

---

## 4. Reporting Issues or Requesting Features

- **Security Concerns**: If the issue deals with security disclosures or leakages, **do NOT** open a public issue. See [`SECURITY.md`](./SECURITY.md) for how to notify us securely.
- **Bugs & Improvements**: Fill out the provided bug report issue templates inside `.github/ISSUE_TEMPLATE/` with comprehensive environment data, browser specifics, and step-by-step reproduction inputs.
