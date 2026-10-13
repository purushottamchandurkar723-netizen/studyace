# Persistent User Account Creation & Session Rehydration

Resolve the issue where user accounts are not created upon sign up and disappear after page refresh by implementing a dual Firebase Auth and instant local credential storage strategy with resilient session rehydration and Firestore schema alignment.

## User Review & Critical Decisions

> [!IMPORTANT]
> The user confirmed the following requirements:
> - **Signup Flows**: Both Google OAuth and Email & Password registration flows must be supported and reliably create user accounts.
> - **Observed Bug**: Upon sign up or page refresh, the application reverted to guest state with the "Sign In" button visible.
> - **Resolution Strategy**: Support both Firebase Auth and instant local credential storage so user accounts are instantly created, locally anchored, and persistently rehydrated even during network latency or iframe storage partitioning.

- **Confirmed Decision 1**: Implement dual-layer persistence (Firebase Auth SDK + synchronous local session anchor `vidypath_auth_session` and `vidypath_user_profile`).
- **Confirmed Decision 2**: Provide instant zero-delay rehydration on page reload so the top bar and profile never flash guest state.
- **Confirmed Decision 3**: Synchronize profile documents to Firestore `users/{uid}` defensively with automated retry and fallback, ensuring security rules permit account creation without race conditions.

---

## 1. Overview & Core Concept

- **What It Does**: Ensures that any user signing up via Email & Password or Google OAuth immediately has their student account created and registered in Firestore, securely mirrored in local storage, and restored across browser refreshes or iframe reloads.
- **Target Audience / Persona**: Students, teachers, and admins (including owner `purushottamchandurkar723@gmail.com`) using Padhlo / VidyPath on desktop, mobile, and sandboxed preview environments.
- **Key Value**: Eliminates lost user sessions, broken redirect callbacks, and transient auth resets, ensuring uninterrupted study streaks, saved notes, and seamless profile management.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Sign Up Flow**: User opens `AuthModal`, selects "Create Account", enters Name, Class, Email, and Password (or clicks "Continue with Google"). On submission, their account is registered in Firebase Auth, their Firestore profile is saved, their local session is synchronously anchored, and the modal closes.
  2. **Top Navigation State**: The top navigation immediately transitions from the "Sign In" button to the active student avatar, name, and class badge.
  3. **Refresh & Reload Flow**: When the user reloads the page, the app immediately reads the local session anchor on the very first React render tick. No "Loading student session..." freeze or drop back to "Sign In". As soon as Firebase confirms the token, any newer cloud updates are silently synced in the background.
  4. **Sign Out Flow**: Clicking Logout explicitly flushes Firebase Auth and clears local session keys, returning cleanly to guest mode.

- **Visual Identity & Theme**:
  - Maintain the warm editorial CBSE scholar aesthetic with crisp borders (`border-border`), warm orange accents (`bg-orange`, `text-orange`), and unboxed clean metadata.
  - Consistent error messaging in `AuthModal` with actionable recovery options.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Dual Firebase + Local Session Anchor**
  - *Chosen Approach*: Maintain a local session snapshot in `localStorage` (`vidypath_auth_session` and `vidypath_user_profile`) alongside Firebase Auth.
  - *Why*: Browsers running inside sandboxed iframes (such as development and preview runners) can partition IndexedDB or delay third-party token reads by several seconds. A synchronous local anchor provides instant UX consistency without compromising Firebase backend sync.
  - *Alternatives Considered*: Pure Firebase Auth `onAuthStateChanged` alone — fails or flashes guest state on browser refresh in sandboxed iframe environments.

- **Decision 2: Eliminate Concurrent Write Race Condition**
  - *Chosen Approach*: Ensure `signUpWithEmail` and Google sign-in write the initial `users/{uid}` document directly and mark a local flag so `onSnapshot` does not attempt a competing default profile write.
  - *Why*: Prevents two concurrent `setDoc` operations from colliding on initial registration and triggering rule validation anomalies.

- **Decision 3: Firestore Security Rules Verification**
  - *Chosen Approach*: Verify and harden `users/{userId}` security rules in `firestore.rules` so both student profile creation and update succeed cleanly for standard users and owners, including server timestamps and default streaks.

---

## 4. Technical Architecture & Data Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Browser                        │
├──────────────────────────────┬──────────────────────────────┤
│  Synchronous Storage Anchor  │      Firebase Auth SDK       │
│   - vidypath_auth_session    │   - onAuthStateChanged       │
│   - vidypath_user_profile    │   - signInWithPopup/Redirect │
│   - vidypath_selected_class  │   - createUserWithEmail      │
└──────────────┬───────────────┴──────────────┬───────────────┘
               │                              │
               │ (Instant Read on 1st Render) │ (Async Token Handshake)
               ▼                              ▼
┌─────────────────────────────────────────────────────────────┐
│                         AuthContext                         │
│  - user & profile initialized from local session anchor     │
│  - seamlessly validated & refreshed against Firebase Auth   │
│  - automatic guest-to-cloud data migration                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                      Cloud Firestore                        │
│   /users/{userId}          -> Profile & entitlements        │
│   /users/{userId}/syncData -> LocalStorage cloud backup     │
└─────────────────────────────────────────────────────────────┘
```

### Components to Update
1. **`src/context/AuthContext.tsx`**:
   - Add local storage session persistence helpers (`loadAuthSession`, `saveAuthSession`, `clearAuthSession`).
   - Initialize `user` and `profile` synchronously from the stored session so the initial state is never `null` when a user was previously logged in.
   - Guard `onAuthStateChanged` to merge remote user changes into the local session.
   - Refactor `signUpWithEmail` and `signIn` to cleanly initialize and persist both Firestore documents and local session data.
   - Add graceful error fallbacks so offline or permission-delayed users can still work locally without session loss.

2. **`src/components/AuthModal.tsx`**:
   - Provide clear real-time feedback during signup.
   - Ensure errors like existing emails or weak passwords give immediate inline options.

3. **`firestore.rules` & Deployment**:
   - Validate `/users/{userId}` rules to ensure `allow create` and `allow update` correctly accept all required user fields.
   - Deploy updated rules to Firebase if adjustments are required.

4. **Verification**:
   - Run `compile_applet` to ensure zero compilation or TypeScript errors.
