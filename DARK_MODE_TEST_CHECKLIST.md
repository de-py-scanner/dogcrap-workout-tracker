# Dark Mode Toggle - Manual Test Checklist

**Feature**: Dark/Light Mode Theme Toggle
**Date**: 2024-12-04
**Tester**: Chris/Denis
**Build**: v1.1 (Dark Mode Feature)

---

## ✅ Automated Test Results

**Test File**: `src/context/ThemeContext.test.jsx`
**Status**: ✅ **ALL 13 TESTS PASSED**
**Duration**: 114ms

### Test Coverage:
- ✅ Theme Initialization (3 tests)
- ✅ Theme Toggle Functionality (3 tests)
- ✅ LocalStorage Persistence (3 tests)
- ✅ Document Class Management (2 tests)
- ✅ Edge Cases (2 tests)

---

## Manual Testing Checklist

### TC-001: Initial Load - Light Mode Default
**Priority**: High
**Preconditions**: Clear browser localStorage

**Steps**:
1. Open browser DevTools (F12)
2. Go to Application/Storage tab
3. Delete all localStorage items
4. Navigate to http://localhost:5175
5. Observe the default theme

**Expected Result**:
- App displays in **light mode**
- Background is light gray
- Text is dark
- Cards are white

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-002: Toggle to Dark Mode
**Priority**: High
**Preconditions**: App loaded in light mode

**Steps**:
1. Navigate to Settings page
2. Locate "Appearance" section at the top
3. Click the dark mode toggle switch
4. Observe the theme change

**Expected Result**:
- Toggle switch animates from left (☀️) to right (🌙)
- Background changes to dark gray (`bg-gray-900`)
- Text changes to light colors
- Cards change to dark gray (`bg-gray-800`)
- Header gradient adjusts to darker tones
- Transition is smooth (200ms)

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-003: Toggle Back to Light Mode
**Priority**: High
**Preconditions**: App in dark mode

**Steps**:
1. In Settings, click the dark mode toggle again
2. Observe the theme change

**Expected Result**:
- Toggle switch animates from right (🌙) to left (☀️)
- Background changes back to light gray
- Text changes back to dark colors
- Cards change back to white
- Transition is smooth

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-004: Theme Persistence After Refresh
**Priority**: High
**Preconditions**: App in dark mode

**Steps**:
1. Enable dark mode via Settings
2. Refresh the browser page (F5 or Ctrl+R)
3. Observe the theme after reload

**Expected Result**:
- App loads in **dark mode**
- Theme preference is remembered
- Toggle switch shows dark mode state (🌙 on right)

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-005: LocalStorage Verification
**Priority**: Medium
**Preconditions**: None

**Steps**:
1. Open DevTools → Application/Storage → Local Storage
2. Set app to dark mode
3. Check localStorage key `dogcrap_theme`
4. Toggle to light mode
5. Check localStorage again

**Expected Result**:
- Dark mode: `dogcrap_theme = "dark"`
- Light mode: `dogcrap_theme = "light"`
- Value updates immediately on toggle

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-006: Theme Across All Pages
**Priority**: High
**Preconditions**: App in dark mode

**Steps**:
1. Enable dark mode
2. Navigate through all pages:
   - Dashboard
   - + New Workout
   - History
   - Analytics
   - Competition
   - Settings

**Expected Result**:
- All pages display with dark theme consistently
- No white "flashes" or inconsistent colors
- Headers, cards, and text all match dark theme
- Icons and emojis remain visible

**Actual Result**:
Page | Dark Theme Applied
-----|-------------------
Dashboard | ⬜ YES / ⬜ NO
New Workout | ⬜ YES / ⬜ NO
History | ⬜ YES / ⬜ NO
Analytics | ⬜ YES / ⬜ NO
Competition | ⬜ YES / ⬜ NO
Settings | ⬜ YES / ⬜ NO

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-007: Multiple Toggles
**Priority**: Medium
**Preconditions**: App loaded

**Steps**:
1. Toggle dark mode ON
2. Toggle dark mode OFF
3. Toggle dark mode ON again
4. Toggle dark mode OFF again
5. Repeat 5 times rapidly

**Expected Result**:
- Theme switches correctly every time
- No UI glitches or delays
- No console errors
- localStorage updates correctly
- Toggle animation works smoothly

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-008: Document Class Verification
**Priority**: Low
**Preconditions**: None

**Steps**:
1. Open DevTools → Elements/Inspector
2. Select `<html>` element
3. Toggle dark mode ON
4. Check `class` attribute on `<html>`
5. Toggle dark mode OFF
6. Check again

**Expected Result**:
- Dark mode: `<html class="dark">`
- Light mode: `<html>` (no class) or `<html class="">`

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-009: Visual Contrast Check
**Priority**: High
**Preconditions**: App in dark mode

**Steps**:
1. Enable dark mode
2. Check text readability across all components
3. Verify button contrast
4. Check border visibility

**Expected Result**:
- All text is clearly readable
- No pure black on pure white (or vice versa)
- Sufficient contrast ratios (WCAG AA)
- Borders visible but subtle
- Color indicators (red/green/blue) still distinguishable

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

### TC-010: Settings Toggle UI
**Priority**: Medium
**Preconditions**: Settings page open

**Steps**:
1. Navigate to Settings
2. Observe the dark mode toggle switch
3. Hover over the toggle
4. Click to toggle
5. Check animation

**Expected Result**:
- Toggle switch is clearly visible
- Label "Dark Mode" is visible
- Description text is visible
- Switch has smooth animation
- Icon changes (☀️ ↔ 🌙)
- Focus ring appears on keyboard focus

**Actual Result**: _____________

**Status**: ⬜ PASS / ⬜ FAIL

---

## Browser Compatibility Testing

Test dark mode toggle in multiple browsers:

| Browser | Version | Toggle Works | Theme Persists | Visual OK | Status |
|---------|---------|--------------|----------------|-----------|--------|
| Chrome  | _____   | ⬜ YES ⬜ NO | ⬜ YES ⬜ NO  | ⬜ YES ⬜ NO | ⬜ PASS |
| Firefox | _____   | ⬜ YES ⬜ NO | ⬜ YES ⬜ NO  | ⬜ YES ⬜ NO | ⬜ PASS |
| Edge    | _____   | ⬜ YES ⬜ NO | ⬜ YES ⬜ NO  | ⬜ YES ⬜ NO | ⬜ PASS |
| Safari  | _____   | ⬜ YES ⬜ NO | ⬜ YES ⬜ NO  | ⬜ YES ⬜ NO | ⬜ PASS |

---

## Known Issues / Notes

**Issues Found**:
- [ ] Issue 1: _____________
- [ ] Issue 2: _____________
- [ ] Issue 3: _____________

**Additional Notes**:
_____________________________________________
_____________________________________________
_____________________________________________

---

## Test Summary

**Total Test Cases**: 10 manual + 13 automated = 23 total
**Passed**: _____ / 23
**Failed**: _____ / 23
**Blocked**: _____ / 23

**Overall Status**: ⬜ PASS / ⬜ FAIL

**Tester Signature**: _____________
**Date Completed**: _____________

---

## Commands to Run Tests Again

```bash
# Run all automated tests
npm test

# Run tests in watch mode (re-runs on file changes)
npm test -- --watch

# Run specific test file
npm test ThemeContext

# View test coverage
npm test:coverage
```
