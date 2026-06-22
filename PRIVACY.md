# Privacy Policy & Student Data Compliance

**Effective Date:** June 15, 2026

VidyPath is a learning platform serving CBSE Class 10 candidates. This Privacy Policy outlines how student information, progress logs, study plans, and diagnostic test records are gathered, processed, and safeguarded.

---

## 1. Compliance Mandates

We align our storage structure and access controls with international security guidelines and local educational mandates:
* **Educational Data Sovereignty**: All session tracking records reside inside sandbox databases with strict Firestore access constraints.
* **COPPA & Minor Protection**: Consistent with children's online privacy protection standards, we do not intentionally collection, request, or index sensitive personal identifiers. No phone numbers, physical locations, or formal identification records are stored.

---

## 2. Core Data We Collect (And Why)

To provide adaptive study calendars and doubt-solving assistance, VidyPath processes these limited categories of information:

| Data Type | Sourced From | Purpose | Retention |
| --------- | ------------ | ------- | --------- |
| **Authentication Records** | Sign Up Form (Firebase Auth) | Account recovery & synchronization across student devices. | Until account stands deleted. |
| **Syllabus Progress Logs**| Chapter Hub / Smart Practice | Determines mastery percentage (weak, average, strong) and tracks formulas. | Local or Firebase Auth synced. |
| **Active Revision Plan**  | Fast-Track Calendar | Schedules and structures high-weightage daily mock test topics. | Local or Firebase Auth synced. |
| **Mistakes Retrieval Log** | Board Diagnostic Quizzes | Preserves problematic board questions for active review loops. | Local and secure cloud sync. |

---

## 3. Storage and Data Control Guarantees

We ensure complete, verified control over your study information:

### Privacy by Default
- Guest sessions run **exclusively client-side** inside the browser's `localStorage`. No data leaves your machine until you make a conscious decision to register an account.
- Upon signing up, guest metadata merges securely into your Firebase account behind server-enforced authentication policies.

### No Sharing or Monetization
- **Strict Anti-Ad Policy**: VidyPath is completely free of third-party advertisements.
- **Zero Third-Party Scraping**: We do not share, sell, lease, or lease-to-own student records with test prep conglomerates, private institutions, or commercial study services.

### Right to Erasure (Delete My Data)
Students have absolute ownership over their study records. If at any point you wish to clear your academic logs, click **Delete Account / Clear Local Progress** in your Profile screen. This:
1. Instantly purges local storage cache keys.
2. Deletes your Firebase Authentication profile and executes recursive deletions on all nested database records.

---

## 4. Inquiries

For question or feedback dealing with database safety, please contact our team at [privacy@vidypath.edu](mailto:privacy@vidypath.edu).
