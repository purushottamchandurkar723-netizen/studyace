# Implementation Plan: Transition to Exclusive Email & Password Authentication

Transition StudyAce authentication to use standard Email and Password exclusively, removing Google Sign-In buttons and flows from the user interface.

## User Decisions
- **Authentication Method:** Use Email and Password exclusively in the UI.
- **Account Policy:** Require all students to sign in or register with Email and Password.

## Proposed Changes

### 1. Update `src/components/AuthModal.tsx`
- Remove the "Continue with Google" button and associated loading/disabled states from both the Sign In and Sign Up tabs.
- Remove the "or continue with" divider text and horizontal separators.
- Adjust spacing, header copy, and autofocus to ensure a smooth, clean registration and login experience for students.
- Retain clear error reporting for invalid email, weak password, or missing fields.

### 2. Streamline `src/context/AuthContext.tsx`
- Retain the proven `createUserWithEmailAndPassword` and `signInWithEmailAndPassword` authentication handlers and profile sync.
- Ensure all student profiles created via email registration populate required Firestore fields (`name`, `class`, `school`, `level`, `time`, `role`, `plan`).

### 3. Verification & Testing
- Run `lint_applet` to confirm zero TypeScript compilation errors.
- Run `compile_applet` to ensure successful production build.
- Test both the Sign In and Sign Up forms in the modal to ensure immediate validation, fast submission, and redirect to the dashboard upon successful authentication.
