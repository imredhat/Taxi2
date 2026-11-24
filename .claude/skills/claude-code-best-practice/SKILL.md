---
name: claude-code-best-practice
description: Best practices for using Claude Code effectively - subagents, workflows, skills, hooks, MCP, and 84 tips from the community (shanraisshan/claude-code-best-practice, 69k stars). USE THIS SKILL whenever the user asks about Claude Code usage patterns, subagent orchestration, skill creation, workflow design, hooks configuration, MCP integration, or wants to optimize their Claude Code productivity.
---

# Claude Code Best Practices

This skill captures the key patterns and best practices from the community-curated [shanraisshan/claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice) repository (69.2k stars).

## Core Concepts Reference

### Subagents (The Orchestration Primitive)
Subagents are independent Claude instances with their own context window, tools, and lifecycle. They're the fundamental building block for parallel work.

**When to use:**
- Research tasks that don't need your context (file search, web fetch, code exploration)
- Parallelizable work (multiple file edits, multiple test runs, multiple reviews)
- Isolating risky operations (experimental refactors, destructive commands)
- Tasks requiring different tool access or permission levels

**Pattern: Fork vs Fresh**
```
subagent_type: "fork"     → Inherits your full context, shares cache, runs in background
subagent_type: "fresh"    → Zero context, needs full briefing, isolated
```
Default to `fork` for context-dependent work; use `fresh` for independent, self-contained tasks.

### Skills (Reusable Capabilities)
Skills are packaged instructions that load into context when triggered. They're the distribution mechanism for repeatable workflows.

**Trigger via:** `/skill-name` or "use the X skill"
**Search/install:** Use the `find-skills` skill → `search_skills("keyword")` → `install_skill(source)`
**Create:** Use the `skill-creator` skill

**Anatomy:**
```
skill-name/
├── SKILL.md (required)        ← Instructions + frontmatter (name, description)
├── references/ (optional)     ← Large docs loaded on demand
├── scripts/ (optional)        ← Executable helpers
└── assets/ (optional)         ← Templates, icons, fonts
```

**Progressive disclosure:** Metadata (~100 words) always loaded → SKILL.md body (<500 lines) on trigger → bundled resources as needed.

### Workflows (Deterministic Multi-Agent Orchestration)
Workflows run scripts that coordinate multiple subagents via `agent()`, `parallel()`, `pipeline()`, `phase()`.

**Use when:** User explicitly opts in ("ultracode", "use a workflow", "run a workflow")
**Pattern:** Pipeline by default — dimensions verify as soon as their review completes.

### Hooks (Automated Behaviors)
Configured in `.claude/settings.json`. The harness executes them, not Claude.

**Common patterns:**
- `PostToolUse` → Run linter after edits, notify on test failures
- `PreToolUse` → Block dangerous commands, validate inputs
- `Stop` → Archive session on PR merge, cleanup temp files

### MCP Servers (Tool Extensions)
External tools exposed via Model Context Protocol. Configure in `.mcp.json`.

### Sessions & Context
- Context window compacts automatically at ~80% (configurable)
- Use `agent` tool for long-running parallel work to avoid polluting main context
- `mcp__ccd_session__start_session` for persistent background work

---

## 84 Tips & Tricks (Condensed)

### Prompting
1. **Be specific about files** — "edit src/auth.ts:42" not "fix auth"
2. **Give constraints, not solutions** — "no new deps" not "use lodash"
3. **Reference existing code** — "follow the pattern in userApi.ts"
4. **Batch related asks** — One message with 3 tasks > 3 messages with 1 task

### Planning
5. **EnterPlanMode for non-trivial work** — Gets user approval before implementation
6. **Use TaskCreate/TaskUpdate** — Track multi-step work visibly
7. **Explore before planning** — Read files, trace flows, then propose

### Context Management
8. **Fork for research** — `subagent_type: "fork"` keeps your context clean
9. **Summarize fork results** — Don't read fork transcripts; wait for notification
10. **Compact aggressively** — Delete scratch files, close unused tabs

### Sessions
11. **One session per task** — Don't mix features, bugs, refactors
12. **Archive on merge** — `auto_archive_on_pr_close: true` in settings
13. **Hand off mid-task** — `mcp__ccd_session__hand_off_to_session` when interrupted

### CLAUDE.md
14. **Project instructions in AGENTS.md/CLAUDE.md** — Checked into repo, applies to all agents
15. **Memory for cross-session** — `.claude/memory/` persists across conversations
16. **User/feedback/project/reference** — Four memory types, use appropriately

### Agents
17. **Fork by default** — Inherits context, cheaper, shares cache
18. **Brief fresh agents fully** — 80+ chars background, self-contained prompt
19. **Never delegate understanding** — Include file paths, line numbers, specific changes
20. **Trust but verify** — Check actual changes, not just agent summary

### Commands
21. **Slash commands = skills** — `/skill-name` triggers skill
22. **/loop for recurring** — Dynamic pacing or cron-based
23. **/code-review for PRs** — Effort levels: low|medium|high|xhigh|max

### Skills
24. **Find before build** — `find-skills` searches marketplace first
25. **Keep SKILL.md <500 lines** — Split into references/ if larger
26. **Description drives triggering** — Make it "pushy" (covers edge phrasings)

### Hooks
27. **Automate repetitive checks** — Lint, test, format on save
28. **Settings.json for automation** — Harness runs hooks, not Claude

### Workflows
29. **Only on explicit opt-in** — "ultracode", "use workflow"
30. **Pipeline > parallel** — Verify dimensions as they complete

### Git/PR
31. **New commits, not amend** — Unless user explicitly asks
32. **Bind PR after create** — `mcp__ccd_pr__bind_pr` for CI monitoring
33. **Auto-fix on CI** — `set_monitor auto_fix:true` wakes session on failures

### Debugging
34. **Read terminal output** — `mcp__terminal__read_terminal` for user-run commands
35. **Use preview tools** — Browser pane for UI verification

### Utilities
36. **WebFetch for docs** — Versioned docs at `docs.expo.dev/versions/v57.0.0/`
37. **Grep > Bash grep** — Optimized, proper permissions
38. **Glob for file patterns** — Fast, works at any scale

### Daily Workflow
39. **Start with plan** — Explore → Plan → Implement → Verify
40. **One thing at a time** — Small diffs, verify each step
41. **Delete over add** — Simplify, don't abstract prematurely

---

## Decision Quick-Reference

| Task Type | Tool to Use |
|-----------|-------------|
| File search / code exploration | `Agent` (subagent_type: "fork", Explore agent) |
| Multi-step implementation | `EnterPlanMode` → `TaskCreate` → implement |
| Code review | `/code-review [level] [target]` |
| Skill discovery | `find-skills` → `search_skills()` |
| Skill creation | `skill-creator` |
| Workflow orchestration | `Workflow` (only on explicit opt-in) |
| Recurring tasks | `/loop` or `CronCreate` |
| PR monitoring | `mcp__ccd_pr__bind_pr` + `set_monitor` |
| Session management | `mcp__ccd_session_mgmt__*` tools |
| Settings/hooks | `update-config` skill |

---

## Anti-Patterns to Avoid

❌ Don't use `Bash` for `find/grep/cat` — use `Glob`/`Grep`/`Read`
❌ Don't spawn agents for understanding — do the reading yourself first
❌ Don't write "based on your findings, fix X" — include specifics in prompt
❌ Don't create skills for one-off tasks — skills are for repeatable patterns
❌ Don't use workflows without user opt-in — they consume significant tokens
❌ Don't guess skill names — use `find-skills` to search first
❌ Don't amend commits — create new ones unless explicitly asked
❌ Don't skip hooks — fix the issue, re-stage, new commit

---

## Quick Commands Reference

```bash
# Skills
/find-skills search "react testing"
/find-skills install <install_source>

# Code Review
/code-review medium
/code-review high --fix --max-findings 10

# Sessions
/loop 5m /code-review low
mcp__ccd_session__start_session user_asked "title" "prompt" --background "context"

# Planning
/plan "add user auth with JWT"
# (enters plan mode, explore, then ExitPlanMode)

# Memory
# Auto-saved to .claude/memory/ on explicit request
```

---

## References

- Full repo: https://github.com/shanraisshan/claude-code-best-practice
- Skills marketplace: https://skills.sh/
- Skill creator guide: (bundled with skill-creator skill)
- Workflow authoring: (bundled with workflow-authoring skill)
- Update config (hooks/settings): (bundled with update-config skill)