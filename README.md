# VidyPath 🎓

VidyPath is an AI-powered, high-precision learning companion built specifically for Class 10 CBSE Board candidates. It supports students through active study tracking, continuous practice sheets, flashcard cycles, a formula builder, and contextual doubt solving—helping them seamlessly organize their study path, track their daily progress, and achieve board readiness.

## 📊 Quick Overview & Core Features

- **Personalized Chapter Hub**: Complete coverage of CBSE Class 10 chapters (Science, Math, Social Science) with corresponding video curation, master state indicators, and formulas.
- **Fast-Track Board Planner**: Tailored calendar and study loops with custom difficulty parameters (weak, average, strong) to help cover high-weightage topics in a structured manner.
- **AI Doubt Solver**: Directly line questions to the server-side LLM backend configured under strict guardrails to prevent hallucination and align on syllabus standards.
- **Mistake Retrieval Book**: Track and re-practice previous incorrect answers using an active retrieval framework.
- **Mock Tests & Diagnostics**: Full mock CBSE paper simulations with exact timing controls and real-time score analytics.

---

## 🔒 Security Configuration & Student Data Standard

As an educational software portal handling high school student records, VidyPath incorporates strict compliance guardrails:

1. **Zero Client Secrets**: Production AI requests run through a Netlify Function and Netlify AI Gateway. Local development can use a server-side Gemini key. No runtime credentials are included in the client bundle.
2. **Identity Isolation & Firebase Rules**: All Firestore read and write actions are checked by secure, ownership-aware Firestore security policies (`firestore.rules`). An authenticated student cannot read, edit, or delete another student's progress record or notebook documents under any scenario.
3. **Sanitized Inputs & Safe Query Buffers**: To mitigate document pollution and ID poisoning, inputs are sanitized prior to Firestore writes.
4. **Offline and Sync Security**: Guest sessions operate purely inside sandboxed local storage, with an automated option to securely migrate cached progress to Firestore immediately upon signup.

---

## 🛠️ Local Installation & Development Setup

Follow these steps to run VidyPath locally in your workstation:

### Prerequisite Checklist
- **Node.js**: v18.x or newer (v20+ recommended)
- **NPM Package Manager**: v10.x or newer

### 1. Clone the Repository
```bash
git clone https://github.com/purushottamchandurkar723-netizen/Vidyapath-.git
cd Vidyapath-
```

### 2. Install Project Dependencies
VidyPath uses dynamic bundling with Vite and Express. Run the installer:
```bash
npm install
```

### 3. Setup Local Environment Variables
Create a local `.env` configuration file in the project's root folder:
```bash
cp .env.example .env
```
Open `.env` in your editor and provide your server-side API key:
```env
GEMINI_API_KEY="your_actual_gemini_api_key_here"
```
*(Remember to never commit this `.env` file to your tracking tree).*

### 4. Run Development Server
Boot the Express + Vite server locally:
```bash
npm run dev
```
The application will launch and bind to [http://localhost:3000](http://localhost:3000).

### 5. Production Compiles & Start
To compile production-ready assets and execute standalone CJS bundles:
```bash
# Build Vite Client and Bundle Backend Server with esbuild
npm run build

# Start stand-alone Node production server
npm run start
```

---

## 🏗️ Project Architecture & Technical Mandates

The project utilizes a highly efficient, dual-layered SPA and full-stack structure:
- **Client UI SPA (`/src`)**: Configured with React, Tailwind CSS, Lucide icons, and Motion micro-animations.
- **Production AI API (`/netlify/functions`)**: Runs through Netlify Functions and AI Gateway so `/api/chat` works securely after deployment.
- **Local Backend Server (`/server.ts`)**: Provides the Express + Vite development environment and local API routes.
- **Data Model Management**: Initialized via Firebase Blueprint with local-first automated synchronization.

---

## 🤝 Community & Contribution Code

Contributions from educators, engineers, and standard-makers are highly encouraged! 

1. Ensure all code passes standard lint controls (`npm run lint`).
2. Add unique descriptive `id` attributes to any added interactive elements.
3. Prior to creating a pull request, read our [`CONTRIBUTING.md`](./CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) files.
4. For vulnerability disclosures, consult [`SECURITY.md`](./SECURITY.md).

---

## 📄 License

This repository is licensed under the terms of the MIT License. See details in [`LICENSE`](./LICENSE).
