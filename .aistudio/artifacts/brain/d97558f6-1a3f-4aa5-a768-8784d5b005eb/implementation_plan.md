# Implementation Plan: Multi-Dimensional MCQ Filter System & Smart Creator Suggestions

A comprehensive filtering and category memory system for MCQ Central to allow instant identification and targeting of practice questions, seamless pre-filter synchronization into the question composer, 1-tap historical suggestion chips, and a unified domain color language.

---

### User Review & Confirmed Preferences

> [!IMPORTANT]
> The architectural and design decisions below directly incorporate your selections from the Phase 1 questionnaire:
>
> - **Filter Presentation**: Multi-row horizontal pill tags with active indicators and item count badges.
> - **Creator Suggestions**: 1-tap recent category chips positioned cleanly above the input fields for fast categorization.
> - **Prioritized Filter Criteria**: Primary focus on **Exam Target** (e.g. UPSC CSE, GATE CS, NEET PG), **Subtopic/Module** (e.g. Polity, Algorithms, Pharmacology), and **Solved Status** (Unsolved, Correct, Incorrect).

---

## 1. Feature Specifications & UX Architecture

### A. Multi-Row Interactive Filter Bar (Main Feed & Telegram View)
Positioned right below the Hero Banner / Top Header, providing instant 1-click segmentation without overwhelming dropdown menus:

1. **Row 1: Solved Status Filter (Diagnostic Intent)**
   - `All Questions` (total count)
   - `Unattempted / New` (blue indicator, focusing on unattempted questions)
   - `Needs Revision / Incorrect` (rose indicator, instant trap question review)
   - `Mastered / Correct` (emerald indicator, solved questions review)

2. **Row 2: Exam Target Filter (Aspirant Syllabus Scope)**
   - `All Exams`
   - Dynamically generated pills for active targets (e.g., `GATE CS 2026`, `UPSC CSE 2026`, `NEET PG 2026`, `JEE Advanced`, `CAT Quant`) with item counters and stream-coded accent dots.
   - Active state highlighted with solid domain background and white text.

3. **Row 3: Contextual Subtopics / Subjects**
   - Automatically adapts based on selected stream or exam target.
   - When UPSC is selected: displays `Polity & Governance`, `Modern History`, `Economy`, `Environment & Ecology`.
   - When GATE CS is selected: displays `Data Structures & Algorithms`, `Operating Systems`, `Computer Networks`, `Database Systems`.
   - Quick `Clear All Filters` button visible whenever any non-default filter is active.

### B. Pre-Filter Sync into Creator Modal
- If an aspirant is currently filtering by `UPSC CSE` and `Polity & Governance` on their study feed and clicks **Contribute / Post MCQ**, the `CreateMCQModal` automatically pre-populates:
  - Stream: `Civil Services & Govt` (`govt`)
  - Exam Target: `UPSC CSE 2026`
  - Sub-Topic: `Polity & Governance`
- This eliminates redundant re-typing and maintains context between browsing and authoring.

### C. 1-Tap Historical Suggestion Chips in Creator Modal
- Memory store in `localStorage` (`mcq_creator_history_v1`) tracking the user's most frequently and recently used:
  - **Recent Exam Targets** (e.g., `UPSC CSE 2026`, `GATE CS 2026`, `State PSC`)
  - **Recent Sub-Topics** (e.g., `Constitutional Bodies`, `Graph Theory`, `Biochemistry`)
  - **Custom Category Tags**
- Rendered as neat, 1-tap horizontal suggestion chips directly above the corresponding input fields:
  - Tapping a chip immediately sets the value without requiring keystrokes.
  - New submissions automatically append/prioritize the tag in the suggestion cache.

### D. Unified Domain & Semantic Color System
To foster visual familiarity and brand stickiness across all views:
- **Tech & Software Engineering**: Sky Blue (`#0284C7` / `#0369A1`)
- **Civil Services & Govt**: Royal Indigo (`#4F46E5` / `#4338CA`)
- **Medical & Healthcare**: Crimson Rose (`#E11D48` / `#BE123C`)
- **Engineering & Physical Sciences**: Violet Purple (`#8B5CF6` / `#7C3AED`)
- **Business & Quantitative Aptitude**: Warm Amber (`#EA580C` / `#C2410C`)
- **Solved Status Accents**:
  - Unattempted: Soft Blue (`#3B82F6`)
  - Correct: Vibrant Emerald (`#059669`)
  - Incorrect: Muted Coral Rose (`#E11D48`)

---

## 2. Technical Implementation Plan

### Step 1: State & Filter Management in `MCQContext.tsx`
- Add new filter state variables:
  - `solvedStatusFilter: 'all' | 'unsolved' | 'correct' | 'incorrect'`
  - `activeExamTargetFilter: string` ('all' or specific target)
  - `activeSubtopicFilter: string` ('all' or specific subtopic)
- Add suggestion history state and persistence:
  - `recentExamTargets: string[]`
  - `recentSubtopics: string[]`
  - `recordCreatorUsage(examTarget: string, subTopic: string, stream: ExamStream): void`
- Update filter calculation for `filteredMCQs` in context to evaluate:
  - Stream & Difficulty filters
  - `solvedStatusFilter` (comparing `userVotes[m.id]` against `m.correctOptionId`)
  - `activeExamTargetFilter`
  - `activeSubtopicFilter`
  - Full-text search and collection filters

### Step 2: Build `FilterBar.tsx` Component
- Create reusable component supporting both **Modern Study Desk** (`MainFeed.tsx`) and **Telegram Web View** (`TelegramView.tsx`).
- Implements:
  - Multi-row horizontal segmented controls.
  - Active color dot indicators matching the domain palette.
  - Counter badges for each option.
  - Smooth horizontal scrolling for smaller screens (`scrollbar-none`).
  - Active filter summary and "Reset all" badge.

### Step 3: Upgrade `CreateMCQModal.tsx` with Pre-Filter Sync & Suggestion Chips
- Receive current feed filters as initial defaults when opening in new question mode.
- Render 1-tap suggestion chips container above the Exam Target and Sub-Topic inputs.
- Styled with clean domain color badges and subtle hover effects.
- On modal submit, trigger `recordCreatorUsage` to immediately update suggestion chips for future creations.

### Step 4: Verification & Consistency Check
- Test filtering across all streams, exam targets, and solved statuses.
- Verify that creating a question in a category populates suggestions on the next modal open.
- Verify Telegram View and Desk View both reflect the active filters correctly.
- Run `compile_applet` and `lint_applet` to guarantee type safety.
