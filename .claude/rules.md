# Git Workflow Rules for Dog Crap Workout Tracker

## CRITICAL RULES - ALWAYS FOLLOW

### 1. Git Push Policy
- **NEVER push to GitHub without explicitly asking the user first**
- Always ask: "Should I commit and push these changes to GitHub?"
- Wait for explicit user approval before running `git push`

### 2. Version Management
- **ALWAYS update the version number when pushing/merging to GitHub**
- Version locations to update:
  - `package.json` - Update the `"version"` field
  - Footer in `src/App.jsx` - Update "Dog Crap Workout Tracker vX.X"
  - Any README or documentation mentioning version numbers

### 3. Commit Workflow
1. Make code changes
2. Test locally (dev server)
3. Ask user: "Ready to commit and push? This will be version X.X"
4. If approved:
   - Update version numbers
   - Stage changes: `git add .`
   - Commit with descriptive message
   - Push: `git push`

### 4. Version Numbering Convention
- **Major version (X.0.0)** - Major features, breaking changes
- **Minor version (1.X.0)** - New features, non-breaking changes
- **Patch version (1.0.X)** - Bug fixes, small tweaks

Current version: **1.0.0** (as of initial commit)

### 5. Current Status
- Repository: https://github.com/BechtC/dogcrap-workout-tracker
- Branch: master
- Last push: Competition feature (without asking - mistake, won't happen again)

## Example Workflow

```
User: "Add a new feature to track body weight"
Assistant: [implements feature]
Assistant: "The feature is complete and tested. Should I commit and push these changes to GitHub? This would be version 1.1.0 (new feature)."
User: "Yes"
Assistant: [updates version numbers, commits, pushes]
```

## Notes
- Always test features locally before asking to push
- Group related changes into single commits when it makes sense
- Use descriptive commit messages with Claude Code attribution
- Never push WIP (work in progress) code without user approval
