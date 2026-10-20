# Implementation Plan: Mandatory Authentication, Class Selection Gate, and 2-Device Concurrency Limit

This plan outlines the architecture and execution steps to enforce mandatory user registration/login before entering the app, followed by a dedicated class selection onboarding step, and an automated multi-device session limiter (maximum 2 active devices per account with automatic FIFO logout of the oldest device upon third device sign-in).

---

## 1. User Review Required

> [!IMPORTANT]
> **Key Operational Decisions to Confirm:**
> 1. **Device Identification**: We will generate and persist a cryptographically secure `deviceId` in `localStorage` per browser/device.
> 2. **Session Eviction UX**: When a 3rd device signs in with the same account, the 1st (oldest) device will immediately receive a real-time Firestore notification via `onSnapshot`, display a clean "Session Expired / Logged Out on Another Device" alert, and cleanly reset to the login screen.
> 3. **Owner Exemption**: Platform administrators/owners (`purushottamchandurkar723@gmail.com`) can either adhere to the 2-device rule or have an exemption if testing across multiple preview windows. By default, the 2-device rule will apply globally with graceful session handling.

---

## 2. Proposed Architectural & Code Changes

### A. Mandatory Authentication Gate (`src/App.tsx`, `src/components/AuthModal.tsx`)
- **Block Guest Browsing**: Update `App.tsx` so that when `!user`, the learning desk and dashboard screens are not rendered.
- **Non-dismissable Auth Modal**: Pass `allowClose={false}` or `isMandatory={true}` to `AuthModal` when unauthenticated, removing the close (X) button and backdrop dismissal.
- **Maintain Full Support**: Keep both Google Sign-Up and Email/Password sign-up/login available with standard validation and email verification.

### B. Post-Registration Class Onboarding Gate (`src/components/ClassOnboardingGate.tsx`, `src/App.tsx`)
- **Class Gate Step**: After authenticating and confirming email (or via Google sign-in), check if the student has selected their class and completed onboarding (`profile.isOnboarded` / `profile.class`).
- **Streamlined Selection**: Render a focused, distraction-free class selection interface:
  - CBSE Class 10 (Secondary Board)
  - CBSE Class 9 (Foundational Secondary)
  - CBSE Class 8 (Middle School Core)
- **Transition to Normal Desk**: Upon selecting their class, update the user profile in Firestore and local session, set `isOnboarded: true`, and smoothly transition into the normal application desk.

### C. Multi-Device Concurrency Management (Max 2 Devices, FIFO Eviction)
- **Device Session Service (`src/services/deviceSessionService.ts`)**:
  - `getOrCreateDeviceId()`: Generates and persists a unique `deviceId` per browser instance.
  - Detects device label (e.g., "Chrome on Windows", "Safari on iPhone", "Mobile Browser").
- **Firestore Schema & Rules (`firestore.rules`, `firebase-blueprint.json`)**:
  - Store an `activeDevices` array in the `users/{userId}` document:
    ```typescript
    interface ActiveDeviceSession {
      deviceId: string;
      deviceLabel: string;
      createdAt: string;
      lastActiveAt: string;
    }
    ```
  - Maximum length of `activeDevices`: 2.
- **FIFO Eviction Logic (`registerDeviceSession`)**:
  - When a user logs in on a device:
    1. Read existing `activeDevices` array from Firestore / server.
    2. Filter out any matching current `deviceId` (to refresh timestamp).
    3. If remaining devices count $\ge 2$, remove the oldest item (FIFO).
    4. Append the current device and save (ensuring at most 2 devices remain).
- **Real-Time Eviction Listener (`src/context/AuthContext.tsx`)**:
  - Maintain a live Firestore `onSnapshot` listener on the user's `activeDevices` list.
  - If the current device's `deviceId` is removed (because a 3rd device logged in), trigger `handleRemoteSessionEviction()`:
    - Clear local authentication session.
    - Set user state to `null`.
    - Display an explicit notice: *"Logged out: Your account was signed in on another device. Padhlo allows a maximum of 2 simultaneous devices."*
- **Backend Sync (`server.ts`)**:
  - Synchronize active device tokens in `/api/auth/register`, `/api/auth/login`, and `/api/auth/session` to guarantee server-side consistency.

---

## 3. Verification & Testing Plan

### Automated Build & Lint Verification:
1. `npm run lint`: Ensure zero TypeScript errors across `AuthContext`, `App`, `AuthModal`, and new device services.
2. `npm run build`: Verify production bundle compilation.

### Manual / Browser Verification:
1. **Mandatory Gate Test**:
   - Open app in incognito / fresh session without login. Verify dashboard is blocked and only the account creation / login gate is accessible.
2. **Class Selection Gate Test**:
   - Create a fresh account. Confirm that right after signup, the class selector screen is presented before the home desk appears.
   - Select "CBSE Class 10" and verify it enters the normal desk with Class 10 syllabus pre-loaded.
3. **2-Device Concurrency & 3rd Device FIFO Eviction Test**:
   - Device A (Window 1): Log in with student account. Verify device 1 registered.
   - Device B (Window 2 / second browser): Log in with same account. Both Window 1 and Window 2 remain active (2 devices).
   - Device C (Window 3 / third browser profile): Log in with same account. Verify Device A (Window 1) immediately gets evicted and logs out with the session limit message, while Device B and Device C remain active.
