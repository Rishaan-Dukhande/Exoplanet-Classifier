---
name: Artifact extra service workflows
description: How dev workflows behave when adding a second (e.g. Python) service to a web artifact's artifact.toml
---

# Adding a second service to an artifact (and its dev workflow)

When you add a second `[[services]]` block to an existing artifact's `artifact.toml`
(e.g. a Python backend alongside a react-vite web service), two non-obvious things bite:

1. **Dev workflow cwd is the artifact directory, NOT the workspace root.**
   A dev `run` of `python artifacts/<slug>/server/app.py` resolves to
   `artifacts/<slug>/artifacts/<slug>/server/app.py` (doubled) and fails.
   Use a path relative to the artifact dir, e.g. `run = "python server/app.py"`.
   Production (`[services.production.run]`) runs with cwd = workspace ROOT, so there
   the full path `artifacts/<slug>/server/app.py` is correct. Dev and prod paths differ.

**Why:** the two run phases use different working directories; easy to get a doubled or
missing path and a confusing "can't open file" error.

2. **`verifyAndReplaceArtifactToml` does NOT update an EXISTING service's registered
   dev workflow command.** It registers the workflow on first appearance only. Editing
   a service's `run` and re-applying leaves the old command running (check with
   `listWorkflows()`). `configureWorkflow` is rejected with PROHIBITED_ACTION because the
   workflow is artifact-managed. **Fix: rename the service** (change its `name`) and
   re-apply — the system removes the old workflow and creates a new one with the current
   command. (Removing the service then re-adding would also work.)

**How to apply:** after changing a service's dev `run` command, verify with
`listWorkflows()`; if stale, rename the service to force recreation. Model/heavy Python
loads (e.g. TensorFlow `load_model`) work fine in a real workflow process but CRASH under
the bash-tool syscall sandbox ("run process: run_parent / openat fd -1") — test them via a
workflow + curl through the proxy, never by running the script under the bash tool.
