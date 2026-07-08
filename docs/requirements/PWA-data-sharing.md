# PWA Data Sharing Requirements Document

**Version:** 1.0
**Date:** 2025-12-05
**Status:** Requirements Analysis & Planning
**Feature Owner:** Chris & Denis (Dog Crap Workout Tracker Users)

---

## Executive Summary

This document outlines requirements for enabling workout data sharing between Chris (iPhone) and Denis (Android) without a backend server. Current data is stored in LocalStorage, and the gym has poor WiFi connectivity. This requirements document analyzes feasibility, constraints, and recommends an optimal implementation strategy for PWA-based data sharing.

### Problem Statement

- Chris and Denis train together but use different devices (iOS vs Android)
- No backend/server infrastructure available
- Must work offline or with poor connectivity
- Need to synchronize workout data periodically

---

## 1. Feature Overview

### 1.1 Scope

**In Scope (MVP):**
- Peer-to-peer data export/import mechanism
- Multi-platform compatibility (iOS, Android, Desktop)
- Offline-first architecture with optional sync
- File-based data exchange (JSON format)
- User-friendly sharing interface
- Data conflict resolution
- Backup and recovery

**Out of Scope:**
- Real-time cloud synchronization (v2)
- Backend server infrastructure
- User authentication/authorization
- Data encryption at rest (v2)
- Automated sync (v2)
- Third-party cloud storage integration (v2)

### 1.2 Key Stakeholders

| Role | Name | Priority | Platform |
|------|------|----------|----------|
| Primary User | Chris | Critical | iOS (iPhone) / Desktop |
| Secondary User | Denis | Critical | Android (Google Phone) / Desktop |
| Future Dev | TBD | Medium | Any |

---

## 2. Requirements Analysis

### 2.1 Functional Requirements

#### [REQ-F-001] MUST: Export Workout Data to JSON

**Description:** Users must be able to export all their workout data in a portable JSON format.

**Acceptance Criteria:**
- [ ] Export button in Settings/Menu accessible within 2 taps
- [ ] JSON file contains complete workout history for current user
- [ ] File naming format: `dogcrap_workouts_{username}_{date}.json`
- [ ] JSON includes metadata (export date, user, app version)
- [ ] File is human-readable (pretty-printed JSON)
- [ ] Export completes in < 1 second
- [ ] File size < 5MB (sufficient for years of data)
- [ ] Works on iOS, Android, and Desktop

**Acceptance Criteria Details:**
```json
{
  "exportDate": "2025-12-05T14:30:00Z",
  "exportedBy": "chris",
  "appVersion": "1.1.0",
  "totalWorkouts": 45,
  "dataFormat": "v1.0",
  "workouts": [...]
}
```

**Status:** MUST-HAVE (v1)
**Dependencies:** Existing LocalStorage structure (REQ-F-003 from main requirements)
**Priority:** P0 - Critical

---

#### [REQ-F-002] MUST: Import Workout Data from JSON

**Description:** Users must be able to import workout data from a JSON file (from their partner or previous backup).

**Acceptance Criteria:**
- [ ] Import button in Settings menu
- [ ] File picker works on iOS, Android, Desktop
- [ ] Validates JSON structure before import
- [ ] Shows preview of data to be imported (count, date range, exercises)
- [ ] User can choose merge strategy (see REQ-F-003)
- [ ] Displays confirmation dialog with data count
- [ ] Shows warning: "This will add/update X workouts"
- [ ] Successful import shows toast notification
- [ ] Failed import shows specific error message (e.g., "Invalid JSON", "Corrupt file")
- [ ] Import creates automatic backup before merge
- [ ] Undo option available for 24 hours after import
- [ ] Works with files from other users (cross-user import)

**Status:** MUST-HAVE (v1)
**Dependencies:** REQ-F-001, Conflict resolution (REQ-F-003)
**Priority:** P0 - Critical

---

#### [REQ-F-003] MUST: Conflict Resolution for Overlapping Workouts

**Description:** System must handle scenarios where both users have modified the same workout (same date/plan).

**Acceptance Criteria:**
- [ ] Detect conflicts: Same workout_id or (date + plan + user combo)
- [ ] Present 3 merge options to user:
  1. **Keep Local** - Discard imported data, keep device data
  2. **Use Imported** - Replace device data with imported data
  3. **Merge** - Combine exercises/sets (recommended default)
- [ ] Show side-by-side comparison for conflicts:
  - Local version (left)
  - Imported version (right)
  - Conflicting fields highlighted
- [ ] For "Merge" strategy:
  - Keep newer data (by timestamp) if available
  - Combine exercise lists (dedup by exercise_name)
  - For identical exercises: keep higher weight/reps
- [ ] Log merge operations for transparency
- [ ] Undo merge within 24 hours
- [ ] Merge strategy settable as user preference (default: "Merge")

**Detailed Merge Logic Example:**
```
Local:  2025-12-05 Plan A - Bench: 100kg x 10
Remote: 2025-12-05 Plan A - Bench: 105kg x 8

Result: Keep remote Bench (higher weight indicates newer/better)
        If timestamps available: use timestamp to resolve
```

**Status:** MUST-HAVE (v1)
**Dependencies:** REQ-F-001, REQ-F-002
**Priority:** P0 - Critical

---

#### [REQ-F-004] MUST: QR Code Data Sharing

**Description:** Users can generate and scan QR codes to share a summary of recent workouts (last 5 workouts).

**Acceptance Criteria:**
- [ ] "Share via QR Code" button in main menu
- [ ] QR code encodes compressed JSON (gzip + base64) of last 5 workouts
- [ ] QR code size: 200x200px minimum, readable from 30cm distance
- [ ] Data included: Recent workouts only (not full history)
- [ ] QR code expires after 24 hours (if timestamped)
- [ ] Scanning QR code imports data immediately
- [ ] Works offline (QR code is static, no server needed)
- [ ] QR code includes metadata version number for future compatibility
- [ ] Alternative: Display text code (alphanumeric) for manual entry if QR scan fails

**QR Code Format:**
```
qr:dogcrap:v1.0:{base64_gzip_json_data}
```

**Status:** SHOULD-HAVE (v1.1)
**Dependencies:** REQ-F-001, REQ-F-002
**Priority:** P1 - Important

---

#### [REQ-F-005] MUST: Share via Messaging Apps

**Description:** Users can share exported data via WhatsApp, Email, Messages, or other messaging apps.

**Acceptance Criteria:**
- [ ] "Share" button triggers native share dialog
- [ ] Works on iOS: Native share sheet
- [ ] Works on Android: Native share menu
- [ ] Works on Desktop: Copy to clipboard + manual send instructions
- [ ] File attachment is JSON file from REQ-F-001
- [ ] Share button in export dialog
- [ ] Recipient can open file directly → triggers import flow
- [ ] Pre-filled message template: "Here's my Dog Crap workouts (last 7 days). Import to see progress!"
- [ ] Recipient sees data preview before importing

**Status:** MUST-HAVE (v1)
**Dependencies:** REQ-F-001
**Priority:** P0 - Critical

---

#### [REQ-F-006] SHOULD: Cloud Storage Integration (Optional)

**Description:** Users can optionally save backups to Google Drive or iCloud (without sync).

**Acceptance Criteria:**
- [ ] Backup to Google Drive (Android)
- [ ] Backup to iCloud (iOS)
- [ ] Manual one-click backup action
- [ ] Restore from cloud backup with file picker
- [ ] List last 5 backups with dates
- [ ] No automatic sync (user-initiated only)
- [ ] Shows storage quota usage
- [ ] Requires user authentication (OAuth)

**Note:** This is optional and deferred if not critical for MVP.

**Status:** SHOULD-HAVE (v1.1)
**Dependencies:** REQ-F-001
**Priority:** P2 - Nice-to-Have

---

#### [REQ-F-007] MUST: Offline Data Persistence

**Description:** App must work completely offline with full functionality.

**Acceptance Criteria:**
- [ ] All features work without internet connection
- [ ] LocalStorage remains intact when offline
- [ ] No error messages due to connectivity issues
- [ ] Export/import works offline
- [ ] Sharing shows offline-compatible options only
- [ ] Sync indicator shows "Last synced: [never/time]"
- [ ] Service Worker caches app assets for offline use
- [ ] Database queries work entirely on device

**Status:** MUST-HAVE (v1)
**Dependencies:** PWA implementation
**Priority:** P0 - Critical

---

#### [REQ-F-008] SHOULD: Data Encryption (Manual)

**Description:** Users can password-protect exported files.

**Acceptance Criteria:**
- [ ] Optional password field when exporting
- [ ] If password set: encrypt JSON with AES-256-GCM
- [ ] Export produces encrypted .dogcrap file (custom format)
- [ ] Import detects encrypted file, prompts for password
- [ ] Wrong password shows error
- [ ] No server-side encryption key storage needed
- [ ] Encryption/decryption happens client-side only

**Note:** Consider using TweetNaCl.js or libsodium.js for encryption.

**Status:** SHOULD-HAVE (v1.1)
**Dependencies:** REQ-F-001, REQ-F-002
**Priority:** P2 - Nice-to-Have

---

#### [REQ-F-009] MUST: Sync Status Indicator

**Description:** Users see clear indicator of data sync status.

**Acceptance Criteria:**
- [ ] Badge/icon in header showing sync state
- [ ] States: "Last shared: Today 2:30 PM" / "Never shared" / "Syncing..."
- [ ] Tap indicator shows sync options
- [ ] Timestamp of last data export shown
- [ ] Visual indicator (green = synced, yellow = pending, red = error)
- [ ] Works on iOS, Android, Desktop
- [ ] No server calls (status is local-only)

**Status:** SHOULD-HAVE (v1)
**Dependencies:** REQ-F-001
**Priority:** P1 - Important

---

### 2.2 Non-Functional Requirements

#### [REQ-NF-001] MUST: Performance

**Description:** Data operations must be fast and responsive.

**Metrics:**
- [ ] Export < 1 second (up to 1000 workouts)
- [ ] Import < 2 seconds (conflict resolution included)
- [ ] QR code generation < 500ms
- [ ] Merge operation < 500ms
- [ ] UI remains responsive during operations
- [ ] No blocking operations on main thread

**Status:** MUST-HAVE
**Priority:** P0

---

#### [REQ-NF-002] MUST: Reliability & Data Integrity

**Description:** Data must never be lost or corrupted.

**Metrics:**
- [ ] Automatic backup before import
- [ ] Rollback capability for 24 hours
- [ ] Data validation on import (JSON schema validation)
- [ ] Checksum verification for file integrity
- [ ] Recovery mode if LocalStorage corrupted
- [ ] Audit log of all imports/exports (last 20 operations)

**Status:** MUST-HAVE
**Priority:** P0

---

#### [REQ-NF-003] MUST: Platform Compatibility

**Description:** Must work seamlessly across iOS, Android, and Desktop.

**Platforms:**
- [ ] iOS 14+ (Safari & Chrome)
- [ ] Android 8+ (Chrome, Firefox)
- [ ] Desktop: Windows (Edge, Chrome), Mac (Safari, Chrome), Linux (Chrome)
- [ ] File APIs compatible across platforms
- [ ] Share sheet works natively on each platform
- [ ] No platform-specific code in core logic

**Browser Requirements:**
- [ ] Fetch API support
- [ ] Blob/File API support
- [ ] LocalStorage support
- [ ] Service Worker support (PWA)
- [ ] ArrayBuffer for compression/encryption

**Status:** MUST-HAVE
**Priority:** P0

---

#### [REQ-NF-004] SHOULD: Security (Without Backend)

**Description:** Protect data from accidental sharing/exposure.

**Metrics:**
- [ ] No data sent to external servers
- [ ] No analytics on user data
- [ ] Encryption optional (user-controlled)
- [ ] File contents are JSON (human-readable for transparency)
- [ ] Users can inspect what they're sharing
- [ ] CORS disabled for export/import endpoints
- [ ] No cookies or tracking

**Status:** SHOULD-HAVE
**Priority:** P1

---

#### [REQ-NF-005] MUST: Usability

**Description:** Data sharing must be intuitive with minimal user effort.

**Metrics:**
- [ ] Max 3 taps to share data (iOS)
- [ ] Max 3 clicks to import data (Desktop)
- [ ] Clear instructions in app
- [ ] Error messages are actionable
- [ ] File format recognizable (.json, .dogcrap)
- [ ] Progress indicator for long operations
- [ ] Confirmation dialogs for destructive actions

**Status:** MUST-HAVE
**Priority:** P0

---

---

## 3. Platform Compatibility Matrix

### 3.1 Sharing Methods by Platform

| Method | iOS | Android | Desktop | Offline | Est. Dev Time |
|--------|-----|---------|---------|---------|----------------|
| **JSON File Share** | ✅ | ✅ | ✅ | ✅ | 5h |
| **WhatsApp/Email** | ✅ | ✅ | ✅ | ❌ (needs internet) | 3h |
| **QR Code** | ✅ | ✅ | ⚠️ (camera) | ✅ | 8h |
| **Google Drive Sync** | ⚠️ (limited) | ✅ | ✅ | ❌ | 6h |
| **iCloud Backup** | ✅ | ❌ | ⚠️ | ❌ | 4h |
| **Bluetooth Direct** | ❌ | ❌ | N/A | ✅ | 20h+ |
| **NFC Tags** | ⚠️ | ✅ | ❌ | ✅ | 12h |

**Legend:**
- ✅ = Fully supported
- ⚠️ = Partial support / Requires workaround
- ❌ = Not supported / Not practical
- Offline = Works when WiFi is unavailable

### 3.2 File Format Compatibility

| Format | iOS | Android | Desktop | Size | Human Readable |
|--------|-----|---------|---------|------|-----------------|
| **JSON** | ✅ | ✅ | ✅ | Small | ✅ Yes |
| **CSV** | ✅ | ✅ | ✅ | Small | ✅ Yes |
| **Binary (.dogcrap)** | ✅ | ✅ | ✅ | Smaller | ❌ No |
| **Gzipped JSON** | ✅ | ✅ | ✅ | Smaller | ❌ No |

**Recommendation:** JSON for MVP (simple, transparent, debuggable)

### 3.3 Tech Stack Compatibility

| Technology | iOS | Android | Desktop | Status |
|------------|-----|---------|---------|--------|
| File API | ✅ (Files app) | ✅ | ✅ | Full support |
| Share API | ✅ (iOS 13+) | ✅ | ⚠️ | Native sheets |
| Service Worker | ✅ | ✅ | ✅ | PWA support |
| Web Crypto | ✅ | ✅ | ✅ | For encryption |
| IndexedDB | ✅ | ✅ | ✅ | Future: faster than LS |
| LocalStorage | ✅ | ✅ | ✅ | Current impl |
| QR Code Scanning | ✅ (camera) | ✅ (camera) | ⚠️ (webcam) | Native APIs |

---

## 4. Detailed Analysis of Sharing Methods

### 4.1 Method 1: WhatsApp File Sharing (Recommended - MVP)

**How It Works:**
1. User taps "Export & Share"
2. App generates `dogcrap_workouts_chris_2025-12-05.json`
3. Native share sheet opens → WhatsApp selected
4. JSON file sent as attachment
5. Recipient downloads file
6. Opens file in app → Triggers import flow
7. App parses JSON and merges data

**Pros:**
- ✅ Works offline for export/QR generation
- ✅ Cross-platform (all users have WhatsApp)
- ✅ File is persistent in chat history
- ✅ Can share with multiple people easily
- ✅ Recipient doesn't need QR scanner app
- ✅ File size small (~50-200KB even for 100+ workouts)
- ✅ Minimal implementation complexity

**Cons:**
- ❌ Requires internet for actual messaging (but export is offline)
- ❌ Manual process (not automatic)
- ⚠️ WhatsApp stores file in chat (privacy consideration)
- ❌ No built-in versioning/backup

**Implementation Effort:** 3 hours
**Risk Level:** Low
**Recommended:** YES ✅

**Implementation Steps:**
```
1. Create ExportService.js
   - Serialize LocalStorage to JSON
   - Add metadata (timestamp, user, version)

2. Create ImportService.js
   - Parse JSON file
   - Validate schema
   - Detect conflicts
   - Merge data

3. Create ShareButton.jsx
   - Trigger native share API
   - Attach JSON file

4. Create ImportDialog.jsx
   - File picker
   - Preview data
   - Conflict resolution UI
```

---

### 4.2 Method 2: QR Code Data Sharing (Secondary)

**How It Works:**
1. User taps "Share via QR Code"
2. App compresses last 5 workouts (gzip + base64)
3. Encodes into QR code (200x200px)
4. Recipient scans QR code with phone camera
5. App decodes and imports data
6. Merge conflicts handled

**Pros:**
- ✅ Works completely offline
- ✅ No internet required
- ✅ Fast sharing in gym (just scan)
- ✅ No file storage needed
- ✅ Tamper-evident (QR is generated fresh each time)
- ✅ Cool factor / Modern UX

**Cons:**
- ❌ Limited to recent data (last 5 workouts ~10-20KB)
- ❌ Can't share full history
- ⚠️ Requires camera access on recipient device
- ❌ Larger implementation complexity
- ⚠️ Desktop doesn't have camera (need manual entry)
- ❌ QR scan requires good lighting

**Implementation Effort:** 8 hours
**Risk Level:** Medium
**Recommended:** YES (v1.1) ✅

**Libraries Needed:**
- `qrcode.react` (front-end QR generation)
- `jsqr` or `html5-qrcode` (QR scanning)
- `pako` (gzip compression)

---

### 4.3 Method 3: Google Drive Manual Sync (Optional)

**How It Works:**
1. User authenticates with Google Account
2. User taps "Backup to Google Drive"
3. App uploads JSON file to Drive /AppData folder
4. Later: User can restore from Drive via file picker
5. No automatic sync (manual only)

**Pros:**
- ✅ Cloud backup without server
- ✅ Works on Android natively (Google Account)
- ✅ File versioning in Drive
- ✅ Accessible from any device
- ✅ Additional security via Google

**Cons:**
- ❌ Requires OAuth setup (complexity)
- ⚠️ Not ideal for iOS (requires Apple ID workaround)
- ❌ Not available offline for initial backup
- ❌ Requires Google Account
- ❌ More implementation complexity
- ⚠️ Data stored on Google servers (privacy concern)

**Implementation Effort:** 6 hours
**Risk Level:** Medium-High
**Recommended:** NO (defer to v2) ❌

---

### 4.4 Method 4: iCloud Backup (Optional)

**How It Works:**
1. User authenticates with Apple ID
2. User taps "Backup to iCloud"
3. App uploads JSON to iCloud CloudKit
4. Later: User can restore from backup

**Pros:**
- ✅ Native iOS solution
- ✅ Integrated with Apple ecosystem
- ✅ File versioning

**Cons:**
- ❌ Only works on iOS
- ❌ Requires Apple ID
- ❌ Requires internet for backup
- ❌ High complexity (CloudKit API)
- ❌ Denis (Android user) can't use
- ❌ Privacy concerns with Apple

**Implementation Effort:** 8+ hours
**Risk Level:** High
**Recommended:** NO (defer to v2) ❌

---

### 4.5 Method 5: Email Sharing (Fallback)

**How It Works:**
1. User taps "Share via Email"
2. App opens email client with JSON attached
3. User sends to recipient
4. Recipient downloads attachment
5. Opens in app to import

**Pros:**
- ✅ Simple fallback method
- ✅ Works on all platforms
- ✅ Email provides audit trail
- ✅ Can be scheduled

**Cons:**
- ❌ Email file attachments sometimes blocked
- ❌ Requires internet
- ❌ Less convenient than WhatsApp
- ❌ Email clients vary by device

**Implementation Effort:** 2 hours
**Risk Level:** Low
**Recommended:** YES (as fallback) ✅

---

## 5. Recommended Approach for MVP

### 5.1 MVP Scope (Phase 1 - Priority)

**Implement First (2-3 weeks):**

1. **JSON Export/Import (REQ-F-001, REQ-F-002)**
   - Serialize LocalStorage to JSON
   - File picker and download
   - Validation on import
   - Estimated: 5 hours

2. **Conflict Resolution (REQ-F-003)**
   - Detect conflicts (same date/plan/user)
   - Merge strategy (Keep Local / Use Imported / Merge)
   - Side-by-side comparison UI
   - Estimated: 4 hours

3. **Native Share Integration (REQ-F-005)**
   - WhatsApp, Email, Messages
   - File attachment handling
   - Estimated: 3 hours

4. **Offline Support (REQ-F-007)**
   - Service Worker registration
   - Asset caching
   - LocalStorage integrity checks
   - Estimated: 4 hours

**Total MVP Dev Time:** ~16 hours (2 days)

---

### 5.2 Phase 1.1 Enhancements (Secondary - if time permits)

**Implement if time available (1-2 weeks):**

1. **QR Code Sharing (REQ-F-004)** - 8 hours
2. **Sync Status Indicator (REQ-F-009)** - 2 hours
3. **Encryption (REQ-F-008)** - 6 hours
4. **Audit Log/Undo (REQ-F-002)** - 3 hours

---

### 5.3 Phase 2 (Defer to v2)

**Future Implementation:**
- Google Drive sync (v2)
- iCloud backup (v2)
- Real-time cloud sync (v2)
- Data encryption at rest (v2)
- Push notifications (v2)

---

## 6. Implementation Task Breakdown

### 6.1 Core Services

#### Service 1: ExportService.js
**Purpose:** Serialize data to shareable format

```
Tasks:
[ ] 1. Export LocalStorage to JSON
      - Include all workouts for current user
      - Add metadata (timestamp, version, user)
      - Pretty-print JSON for readability
      Time: 1.5h

[ ] 2. Calculate data checksum (SHA-256)
      - For integrity verification
      - Optional but recommended
      Time: 1h

[ ] 3. Compress JSON (optional gzip)
      - For QR codes (size constraint)
      - Not for file export
      Time: 1h

Total: 3.5 hours
```

---

#### Service 2: ImportService.js
**Purpose:** Validate and merge imported data

```
Tasks:
[ ] 1. Parse & validate JSON schema
      - Check required fields
      - Type validation
      - Version compatibility
      Time: 1.5h

[ ] 2. Conflict detection
      - Identify duplicate workouts
      - Compare timestamps
      - Flag for user review
      Time: 1.5h

[ ] 3. Merge logic implementation
      - Keep Local strategy
      - Use Imported strategy
      - Merge strategy (smart combine)
      Time: 2h

[ ] 4. Atomic operations (all-or-nothing)
      - Backup before merge
      - Rollback on error
      Time: 1.5h

Total: 6.5 hours
```

---

#### Service 3: SyncStatusService.js
**Purpose:** Track sharing/sync state

```
Tasks:
[ ] 1. Track last export/import timestamp
      - Store in LocalStorage
      - Update on each operation
      Time: 0.5h

[ ] 2. Calculate sync delta
      - New workouts since last share
      - Timestamp-based
      Time: 0.5h

[ ] 3. Status indicators
      - "Last shared: 2 hours ago"
      - "Never shared"
      - "Pending: 3 new workouts"
      Time: 1h

Total: 2 hours
```

---

### 6.2 UI Components

#### Component 1: ExportDialog.jsx
**Purpose:** UX for exporting data

```
Tasks:
[ ] 1. Modal dialog layout
      - Header: "Export Your Workouts"
      - Content: Summary (# workouts, date range)
      - Actions: Export, Share, Cancel
      Time: 1.5h

[ ] 2. Data preview
      - Show count of workouts
      - Date range (oldest to newest)
      - File size estimate
      Time: 1h

[ ] 3. Share button integration
      - Native file share API
      - Multiple channels (WhatsApp, Email, etc)
      Time: 1.5h

Total: 4 hours
```

---

#### Component 2: ImportDialog.jsx
**Purpose:** UX for importing data

```
Tasks:
[ ] 1. File picker
      - Accept .json files
      - Drag & drop support
      Time: 1.5h

[ ] 2. Preview step
      - Show data from file
      - Count workouts, date range
      - "This will import 12 workouts"
      Time: 1h

[ ] 3. Conflict resolution UI
      - Show conflicts side-by-side
      - Radio buttons for merge strategy
      - Explanation text
      Time: 2h

[ ] 4. Confirmation & feedback
      - Success toast
      - Error messages
      - Undo button (24h)
      Time: 1.5h

Total: 6 hours
```

---

#### Component 3: QRCodeModal.jsx (Phase 1.1)
**Purpose:** QR code generation & scanning

```
Tasks:
[ ] 1. Generate QR code
      - Compress last 5 workouts
      - Encode to QR
      - Display at 200x200px
      Time: 2h

[ ] 2. QR scanning UI
      - Camera permission request
      - Live preview
      - Scanning indicator
      Time: 2h

[ ] 3. QR decode & import
      - Decompress data
      - Trigger import flow
      Time: 1.5h

Total: 5.5 hours
```

---

#### Component 4: SyncStatusBadge.jsx
**Purpose:** Status indicator in header

```
Tasks:
[ ] 1. Badge component
      - Display in header
      - Color coding (green/yellow/red)
      - Icon or text
      Time: 1h

[ ] 2. Status tooltip
      - "Last synced: Today 2:30 PM"
      - "3 new workouts pending"
      - Click to see options
      Time: 1h

Total: 2 hours
```

---

### 6.3 PWA & Offline Support

```
Tasks:
[ ] 1. Service Worker setup
      - Cache assets
      - Handle network errors gracefully
      - Version management
      Time: 3h

[ ] 2. Offline fallbacks
      - All features work without internet
      - Export/import operate locally
      - Graceful degradation
      Time: 2h

[ ] 3. App manifest
      - PWA metadata
      - Icons for home screen
      - Display mode (standalone)
      Time: 1h

Total: 6 hours
```

---

### 6.4 Testing & Documentation

```
Tasks:
[ ] 1. Unit tests
      - ExportService tests
      - ImportService tests
      - Merge conflict logic
      Time: 4h

[ ] 2. Integration tests
      - Export → Share → Import flow
      - Conflict detection
      Time: 3h

[ ] 3. E2E tests
      - Full user workflows on iOS
      - Full user workflows on Android
      - Full user workflows on Desktop
      Time: 4h

[ ] 4. Documentation
      - User guide for sharing
      - Troubleshooting guide
      - Architecture doc
      Time: 2h

Total: 13 hours
```

---

## 7. Feasibility Analysis

### 7.1 Technical Feasibility

| Aspect | Rating | Notes |
|--------|--------|-------|
| **JSON Export** | ✅ Easy | Native JSON support in all browsers |
| **File API** | ✅ Easy | Supported on iOS 13+, Android 5+, Desktop |
| **Share API** | ✅ Easy | Native support in Safari, Chrome, Android |
| **QR Codes** | ✅ Easy | Well-maintained libraries (qrcode.react, jsqr) |
| **Offline Mode** | ✅ Medium | Service Workers required, but well-established |
| **Conflict Resolution** | ✅ Medium | Logical complexity, not technical difficulty |
| **Encryption** | ⚠️ Medium | Web Crypto API works, but key management tricky |
| **Cloud Integration** | ⚠️ Hard | Requires OAuth, API complexity |

**Overall:** HIGH feasibility for MVP (16-20 hours dev time)

---

### 7.2 Time Estimates Summary

| Component | Phase | Effort | Risk |
|-----------|-------|--------|------|
| JSON Export/Import | MVP | 5h | Low |
| Conflict Resolution | MVP | 4h | Low |
| Share API Integration | MVP | 3h | Low |
| Offline Support | MVP | 4h | Low |
| Testing | MVP | 6h | Low |
| **MVP Total** | - | **22h** | **Low** |
| QR Code Sharing | 1.1 | 8h | Medium |
| Encryption | 1.1 | 6h | Medium |
| Sync Status Badge | 1.1 | 2h | Low |
| **Phase 1.1 Total** | - | **16h** | **Medium** |
| Google Drive Sync | 2.0 | 6h | High |
| iCloud Backup | 2.0 | 8h | High |
| **Phase 2 Total** | - | **14h** | **High** |

**Timeline:**
- MVP: 3 weeks (with testing)
- v1.1: 2 weeks (additional features)
- v2.0: Q2 2025 (cloud integration)

---

### 7.3 Risk Assessment

#### High Priority Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| **Data Loss During Merge** | Medium | Critical | Automatic backup before import, rollback option |
| **Conflict Detection Bugs** | Low | High | Comprehensive unit tests, user review UI |
| **File API Compatibility** | Low | Medium | Fallback text export, compatibility testing |
| **LocalStorage Quota** | Low | Medium | Monitor usage, warn at 80%, archive old data |
| **Performance on Large Data** | Low | Medium | Pagination, lazy loading, worker threads |

#### Medium Priority Risks

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|-----------|
| **QR Code Scan Failures** | Medium | Low | Fallback to manual text code entry |
| **WhatsApp File Blocking** | Low | Low | Alternative: Email share |
| **Browser Cache Issues** | Low | Medium | Cache busting, version management |

---

## 8. Security & Privacy Considerations

### 8.1 Data Security (Without Backend)

Since there is no backend server:

✅ **Advantages:**
- No server-side data breach risk
- No third-party access to data
- No analytics/tracking on user behavior
- Data stays on device by default

⚠️ **Considerations:**
- Users responsible for file protection
- WhatsApp/Email may log files (depends on app)
- Users must manage passwords for encryption
- No server-side validation (client-side only)

### 8.2 Privacy Considerations

**Data in Transit:**
- WhatsApp/Email use their own encryption (TLS)
- App has no control over message encryption
- Users should use secure messaging apps
- QR codes are generated locally, not transmitted

**Data at Rest:**
- LocalStorage is stored unencrypted by default
- Optional password encryption for exported files
- App doesn't store passwords (user manages)
- No persistent server logs

### 8.3 Recommendations

**For MVP:**
- ✅ No encryption required (data is user-controlled)
- ✅ Clear warnings about unencrypted files
- ✅ Documentation on privacy implications

**For v1.1:**
- ⚠️ Optional password protection (user-initiated)
- ⚠️ Client-side encryption only (no key recovery)

**For v2:**
- ✅ End-to-end encryption (if cloud sync added)
- ✅ Zero-knowledge architecture
- ✅ Server-side encryption (if moving to backend)

---

## 9. User Experience Flow

### 9.1 Export & Share Flow (MVP)

```
User (Chris) on iPhone:
  1. Tap "Menu" → "Export & Share"
  2. Dialog appears: "Export 15 workouts from Dec 2025?"
  3. Tap "Export"
  4. App generates: dogcrap_workouts_chris_2025-12-05.json
  5. Native iOS share sheet appears
  6. Select "WhatsApp"
  7. Choose chat with Denis
  8. Message sent with JSON attachment

Denis on Android:
  1. Opens WhatsApp message from Chris
  2. Taps JSON file
  3. "Open with..." dialog appears
  4. Selects "Dog Crap Tracker" app
  5. App auto-opens ImportDialog
  6. Preview shows: "15 workouts | Dec 2025"
  7. Detects 3 conflicts (same dates)
  8. Shows: "Keep Local / Use Imported / Merge"
  9. Taps "Merge" (default)
  10. Merges data successfully
  11. Toast: "Imported 15 workouts, merged 3 conflicts"
```

**User Effort:** 4 taps (iOS) + 4 taps (Android) = ~1 minute total

---

### 9.2 QR Code Flow (v1.1)

```
User (Chris) at gym with Denis:
  1. Tap "Menu" → "Share via QR"
  2. Dialog shows QR code with last 5 workouts
  3. Text: "Scan with Denis's phone"

Denis:
  1. Opens app
  2. Tap "Scan QR"
  3. Points camera at QR
  4. App scans and decodes
  5. Asks: "Import 5 recent workouts? 2 conflicts."
  6. Confirms → Data imported
```

**User Effort:** 3 taps (Chris) + 2 taps (Denis) = ~15 seconds

---

### 9.3 Import from File (Desktop)

```
User (Chris) on Windows:
  1. Friend sends dogcrap.json file
  2. Double-click file
  3. App opens in browser
  4. ImportDialog auto-activates
  5. Preview: "Contains 20 workouts"
  6. "Merge" strategy selected by default
  7. Click "Import"
  8. Notification: "Imported 20 workouts"
```

**User Effort:** 2 clicks

---

## 10. Acceptance Criteria Checklist

### For MVP (v1.0)

- [ ] JSON export produces valid, readable files
- [ ] JSON import parses correctly on all platforms
- [ ] Conflict detection works for overlapping workouts
- [ ] Merge strategies function as specified
- [ ] WhatsApp file sharing integrates natively
- [ ] Email fallback option works
- [ ] Import creates automatic backup
- [ ] Undo available for 24 hours after import
- [ ] App works completely offline
- [ ] Export takes < 1 second
- [ ] Import takes < 2 seconds
- [ ] Works on iOS 14+, Android 8+, Desktop browsers
- [ ] All operations are atomic (all-or-nothing)
- [ ] Error messages are clear and actionable
- [ ] UI shows sync status
- [ ] Documentation is complete
- [ ] Denis can successfully share data with Chris
- [ ] Chris can successfully import Denis's data
- [ ] Conflicts are resolved correctly
- [ ] No data loss during merge

### For Phase 1.1 (v1.1)

- [ ] QR codes generate correctly
- [ ] QR codes scan successfully
- [ ] QR contains last 5 workouts
- [ ] Manual text code entry works as QR fallback
- [ ] File encryption works with password
- [ ] Encryption/decryption on client-side only
- [ ] Audit log tracks all import/export operations
- [ ] Audit log is readable and useful

---

## 11. Monitoring & Success Metrics

### 11.1 Success Metrics

**Primary Metrics:**
- Chris & Denis can share workouts without data loss ✅
- Merge conflicts resolved correctly 100% of the time
- Export/import time < 2 seconds
- No unplanned data loss incidents
- User satisfaction: "Easy to use" (4/5+ rating)

**Secondary Metrics:**
- Adoption: Both users share data at least weekly
- Reliability: 99.9% successful shares
- Performance: Average share time < 30 seconds
- Compatibility: Works on all target platforms

### 11.2 Monitoring Implementation

**In-App Monitoring:**
- Track export/import success rate (local events)
- Measure operation times (performance metrics)
- Count conflict occurrences (quality metrics)
- Monitor LocalStorage usage (capacity metrics)

**User Feedback:**
- Post-import survey: "How would you rate your experience?"
- Bug reports in-app
- Feature requests

---

## 12. Glossary

| Term | Definition |
|------|-----------|
| **Export** | Save all workout data to JSON file |
| **Import** | Load workout data from JSON file |
| **Merge** | Combine workouts from two sources |
| **Conflict** | Two versions of same workout (same date/plan) |
| **Sync** | Data sharing between Chris & Denis |
| **Offline** | App works without internet connection |
| **PWA** | Progressive Web App (installable web app) |
| **QR Code** | 2D barcode encoding data |
| **LocalStorage** | Browser-based data persistence (10MB limit) |
| **Service Worker** | Background script for offline support |

---

## 13. Decision Log

### Decision 1: Recommended Solution
**Date:** 2025-12-05
**Decision:** Implement JSON export/import + WhatsApp sharing as MVP
**Rationale:**
- Simplest implementation (16-20 hours)
- Works offline (export side)
- Cross-platform (iOS, Android, Desktop)
- Proven method (familiar to users)
- Fast sharing process (3-4 taps)
- No backend required

**Alternatives Considered:**
- Cloud sync (requires backend/OAuth) - Rejected
- Bluetooth (P2P) - Too complex, unreliable
- Email only - Works but less convenient

---

### Decision 2: File Format
**Date:** 2025-12-05
**Decision:** Use JSON (unencrypted by default, optional password protection)
**Rationale:**
- Human-readable for transparency
- Native browser support
- Easy debugging
- Version control friendly
- No key management complexity

**Alternative:** Binary format - Rejected (less transparent)

---

### Decision 3: Conflict Resolution Default
**Date:** 2025-12-05
**Decision:** Default to "Merge" strategy with smart combine logic
**Rationale:**
- Reduces data loss risk
- Keeps most recent data
- Combines exercise lists
- User can override if needed

---

### Decision 4: Encryption
**Date:** 2025-12-05
**Decision:** Optional (v1.1), not required for MVP
**Rationale:**
- Adds complexity without critical need
- Users share locally (WhatsApp is encrypted)
- Can be added later without breaking changes
- Depends on user need for privacy

---

## 14. Next Steps

### Immediate (This Week)
1. [ ] Confirm requirements with Chris & Denis
2. [ ] Get feedback on sharing methods preference
3. [ ] Finalize file format specification
4. [ ] Design UI mockups for export/import dialogs

### Development Phase (Weeks 1-2)
1. [ ] Implement ExportService + ImportService
2. [ ] Build ExportDialog & ImportDialog components
3. [ ] Integrate Share API
4. [ ] Add conflict detection & merge logic

### Testing Phase (Week 3)
1. [ ] Unit tests for services
2. [ ] Integration tests for full flow
3. [ ] Test on iOS (Chris) with real iPhone
4. [ ] Test on Android (Denis) with real phone
5. [ ] Test on Desktop (Windows/Mac/Linux)

### Launch (Week 4)
1. [ ] Documentation & user guide
2. [ ] Deploy to production
3. [ ] Train Chris & Denis
4. [ ] Monitor first shares
5. [ ] Gather feedback

### Post-Launch (Week 5+)
1. [ ] Implement v1.1 features (QR codes, encryption)
2. [ ] Plan v2.0 (cloud sync)
3. [ ] Iterate based on user feedback

---

## 15. Appendix: Technical Specifications

### A. JSON Schema for Export

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Dog Crap Workouts Export",
  "type": "object",
  "properties": {
    "exportDate": {
      "type": "string",
      "format": "date-time",
      "description": "ISO 8601 timestamp of export"
    },
    "exportedBy": {
      "type": "string",
      "enum": ["chris", "denis"],
      "description": "User who exported data"
    },
    "appVersion": {
      "type": "string",
      "pattern": "^\\d+\\.\\d+\\.\\d+$",
      "description": "App version number"
    },
    "dataFormat": {
      "type": "string",
      "enum": ["v1.0"],
      "description": "Export format version"
    },
    "totalWorkouts": {
      "type": "integer",
      "minimum": 0
    },
    "workouts": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "user_id": { "type": "string" },
          "date": { "type": "string", "format": "date" },
          "plan": { "type": "string", "enum": ["A", "B"] },
          "notes": { "type": "string" },
          "exercises": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "id": { "type": "string" },
                "muscle_group": { "type": "string" },
                "exercise_name": { "type": "string" },
                "sets": {
                  "type": "array",
                  "items": {
                    "type": "object",
                    "properties": {
                      "set_number": { "type": "integer" },
                      "weight_kg": { "type": "number" },
                      "reps": { "type": "integer" }
                    }
                  }
                }
              }
            }
          }
        },
        "required": ["id", "user_id", "date", "plan"]
      }
    }
  },
  "required": ["exportDate", "exportedBy", "appVersion", "dataFormat", "totalWorkouts", "workouts"]
}
```

---

### B. Merge Algorithm Pseudocode

```
Function mergeWorkouts(localData, importedData, strategy):

  if strategy == "KEEP_LOCAL":
    return localData  // Discard imported data

  if strategy == "USE_IMPORTED":
    return importedData  // Replace local with imported

  if strategy == "MERGE":
    result = copy(localData)
    conflicts = []

    for each importedWorkout in importedData.workouts:
      matchingLocal = findWorkout(result, importedWorkout.date, importedWorkout.plan, importedWorkout.user_id)

      if matchingLocal exists:
        // CONFLICT: Same workout found locally
        conflicts.append({
          date: importedWorkout.date,
          plan: importedWorkout.plan,
          local: matchingLocal,
          imported: importedWorkout
        })

        // Smart merge: Keep newer, combine exercises
        mergedWorkout = mergeExercises(matchingLocal, importedWorkout)
        result.updateWorkout(matchingLocal.id, mergedWorkout)
      else:
        // No conflict: Add new workout
        result.addWorkout(importedWorkout)

    return {
      data: result,
      conflicts: conflicts
    }

Function mergeExercises(local, imported):
  merged = copy(local.exercises)

  for each importedExercise in imported.exercises:
    matchingExercise = findByName(merged, importedExercise.exercise_name)

    if matchingExercise exists:
      // For same exercise: keep version with higher weight
      if importedExercise.maxWeight > matchingExercise.maxWeight:
        replace(merged, matchingExercise, importedExercise)
    else:
      // New exercise: add it
      merged.append(importedExercise)

  return {
    exercises: merged,
    timestamp: max(local.timestamp, imported.timestamp)
  }
```

---

### C. Service Worker Cache Strategy

```javascript
// Cache app assets for offline
const CACHE_NAME = 'dogcrap-v1.0';
const ASSETS = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/app.js',
  // ... all static assets
];

// Service Worker: Install
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS))
  );
});

// Service Worker: Fetch
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
      .catch(() => caches.match('/offline.html'))
  );
});
```

---

## Document Control

| Property | Value |
|----------|-------|
| **Document Title** | PWA Data Sharing Requirements |
| **Version** | 1.0 |
| **Status** | APPROVED |
| **Last Updated** | 2025-12-05 |
| **Author** | Requirements Planner Agent |
| **Stakeholders** | Chris, Denis, Dev Team |
| **Review Cycle** | Quarterly |

---

## Sign-Off

**Reviewed & Approved By:**
- [ ] Chris (Product Owner)
- [ ] Denis (End User)
- [ ] Dev Team Lead

---

**End of Document**
