# Development flow and CI

Every change, from a typo to a new compiler pass, follows the same path. This page shows it at three levels of detail: the whole loop, what happens on your laptop, and what happens on GitHub.

## Level 1: the whole loop

<div class="diagram">
--8<-- "docs/assets/diagrams/workflow-loop.svg"
</div>

1. **Issue.** Every piece of work starts as a GitHub issue, attached to a milestone and labelled (`type:` and `area:`). It says what is wanted and why.
2. **Branch.** You create a branch from `main` named after the kind of change: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, `chore/<topic>` or `test/<topic>`. One branch per piece of work.
3. **Commits.** Small commits with [Conventional Commits](https://www.conventionalcommits.org/) messages, for example `feat(passes): add fixed-point range analysis`. The pre-commit checks run on each one.
4. **Pull request (PR).** You push the branch and open a PR to `main`. The description says what changed, links the issue (`Closes #12`) and says whether AI tools helped.
5. **CI.** GitHub runs the checks automatically. If one fails, you fix it on the same branch and push again; the PR updates itself.
6. **Review and merge.** When the checks are green and the review is done, the PR is merged and the branch deleted. If the PR touched the docs, the site is rebuilt.

!!! tip "One PR per piece of work"
    Keep a PR focused on one issue. If you upload files through the GitHub web page, each upload creates a new branch and a new PR. Instead, make all the changes on one branch, from VS Code or the command line, and open a single PR.

## Level 2: on your laptop

### What a hook is

A **hook** is not a tool: it is a slot where git lets you plug in a script that runs automatically at a given moment. Git has hooks for several moments; we use the *pre-commit* hook, which runs just before a commit is saved. If the script fails, the commit is stopped.

The tool called **pre-commit** fills that slot for us. `uv run pre-commit install` (run once per clone) writes a small script into `.git/hooks/pre-commit`. From then on, every `git commit` starts pre-commit, which reads `.pre-commit-config.yaml` and runs each check listed there on the files you changed. Each check in that file is also called a hook.

### A commit, step by step

```mermaid
---
config:
  sequence:
    noteAlign: left
---
sequenceDiagram
    actor You
    participant Git as git (local)
    participant Hooks as pre-commit checks
    participant GH as GitHub

    You->>Git: git switch -c feat/my-topic
    Note over You: gap
    Note right of You: In VS Code<br/>• edit the files<br/>• run `uv run pytest -m unit`
    You->>Git: git commit -m "feat(...): ..."
    Git->>Hooks: run the checks on the changed files
    Note over Git: gap
    alt a check fails or fixes a file
        rect rgba(226,75,74,0.14)
            Hooks-->>You: commit stopped, read the message
            You->>Git: fix, git add, git commit again
        end
    else every check passes
        rect rgba(29,158,117,0.14)
            Hooks-->>Git: commit saved
        end
    end
    You->>GH: git push -u origin feat/my-topic
    You->>GH: open a pull request
```

!!! info "Reading a sequence diagram"
    Time runs from top to bottom. Each vertical line is a participant (you, git, the checks, GitHub); each arrow is a message or an action from one to another. A solid arrow is a request, a dashed arrow is a reply.

    The box labelled **`alt`** means *alternatives*: it works like `if … else`. Only one of its sections happens. The top section runs when its condition holds ("a check fails or fixes a file"); the section after the dashed line, marked **`else`**, runs otherwise ("every check passes"). Here the first case (red background) repeats until every check passes; the second (green) saves the commit. Mermaid has related boxes: **`opt`** (optional, an `if` with no `else`), **`loop`** (repeated) and **`par`** (in parallel).

The commands, in order:

```bash
git switch main && git pull              # start from the latest main
git switch -c feat/my-topic              # new branch
# ... edit files ...
uv run pytest -m unit                    # fast tests
git add -A && git commit -m "feat(data): add quantize()"
git push -u origin feat/my-topic         # first push of the branch
gh pr create --fill                      # or open the PR on github.com
```

### The checks run at each commit

| Check (hook) | Tool that does it | What it checks | On |
|---|---|---|---|
| File hygiene | pre-commit's own checks | Trailing spaces, end of file, valid YAML/TOML, no merge-conflict markers, no file over 1 MB | All files |
| Lint and format | `ruff` | Python errors and style; fixes what it can | `.py` |
| Types | `mypy` | Type consistency (strict) | `src/` |
| Notebook pairing | `jupytext` | Keeps notebook `.py` and `.ipynb` in step | `notebooks/` |
| C++ format | `clang-format` | HLS C++ formatting | `.cpp`, `.h` |
| Verilog lint and format | `Verible` | Verilog style and common mistakes | `.v`, `.sv` |

If `clang-format` or `Verible` is not installed, its check is skipped with a warning.

## Level 3: on GitHub

Four workflows live in `.github/workflows/`. The first three start only when the files they care about change, so a docs-only PR doesn't run the Python tests.

<div class="diagram">
--8<-- "docs/assets/diagrams/ci-workflows.svg"
</div>

| Workflow | Runs when | Does | Blocks the merge? |
|---|---|---|---|
| `ci.yml` | Any `.py` file, notebooks or project files change | Lint, type check, unit tests and a run of every notebook, on two Python versions | Yes, through `ci-ok` |
| `bambu.yml` | Compiler, RTL or golden files change | Installs Bambu and Verilator, runs the end-to-end tests | Not yet |
| `docs.yml` | Docs change | Builds the site on PRs; builds and publishes it on `main` | No |
| `vitis.yml` | Started by hand from the Actions tab | Vitis HLS tests on our own machine (placeholder: Vitis is optional, end of the CAP26 project at the earliest) | No |

You see the results at the bottom of the PR page: a green tick, a red cross, or a yellow dot while running. Click **Details** next to a failed check to read its log.

### Where the checks run: a fresh virtual machine per job

Each **job** in a workflow (`lint`, `test (3.11)`, `test (3.13)`, `bambu`…) runs on its own **virtual machine (VM)** that GitHub creates for that job and deletes when it finishes. Nothing is kept from one run to the next, so every run starts from the same known state, like a regression run on a freshly imaged machine.

<div class="diagram">
--8<-- "docs/assets/diagrams/vm-per-job.svg"
</div>

So yes: **the tools that are not in GitHub's image are installed every time**. Three things keep that fast:

- **The image already holds a lot:** git, compilers, several Python versions and the usual Linux tools come preinstalled.
- **A cache for Python packages:** `setup-uv` saves uv's download cache to GitHub's cache storage and restores it in the next run, keyed on the contents of `uv.lock`. When `uv.lock` doesn't change, `uv sync` takes a few seconds.
- **A cache for recordings:** the `test` jobs run every notebook, and `01_quiroga_explore.py` loads the Quiroga recordings. `actions/cache` keeps `data/` between runs, keyed on `examples/datasets.toml`, so the download happens only when that file changes.
- **Jobs run in parallel,** each on its own VM.

What it costs today, from recent runs:

| Job | Total | Of which installing tools |
|---|---|---|
| `lint`, `test (3.11)`, `test (3.13)` | 10–12 s each, in parallel | A few seconds for uv and the packages |
| `bambu` | About 90 s | Bambu download 66 s, Verilator 8 s; the tests themselves take 3 s |

Bambu and Verilator are not cached yet. When the Bambu tests grow, caching the Bambu download is an easy saving.

The Vitis workflow is the exception: Vitis HLS is large and needs a licence, so it is meant to run on a **self-hosted runner**, a machine of ours that GitHub sends jobs to, with Vitis installed once.

### Automatic maintenance

- **Dependabot** checks every week for new versions of the Python packages and of the GitHub Actions the workflows use, and opens a PR to update them. CI tests the update like any other change; a maintainer merges it.
- **CODEOWNERS** assigns a reviewer to every PR automatically.
- **Branch protection** on `main` blocks direct pushes and requires `ci-ok` to pass and 1 approving review before merging. Repository admins can bypass the review on pull requests only.

## Releases

Versions follow [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`. The first release, `v0.1.0`, closes milestone T1. A release is a git tag on `main` plus a changelog entry.

Papers are tracked apart from releases. Each paper gets an extra tag on the version its results rely on, for example `paper/biocas2027`, so its numbers can be reproduced later.

## Milestones

Every issue belongs to one [GitHub milestone](https://github.com/openic-org/NeuroPyHLS/milestones). The milestones of the CAP26 project (December 2026 – March 2028) run in three tracks:

| Track | Milestones | What closes them |
|---|---|---|
| **T**: tool releases | T1 v0.1.0 baseline flow · T2 v0.2.0 multi-kernel + FPGA · T3 v0.3.0 direct path, first results · T4 v1.0.0 | A tagged release |
| **D**: direct-path groundwork | D1 prior-art survey · D2 design note (scheduling, binding, ASMD) · D3 prototype · D4 direct vs Bambu comparison | A survey, a design note, working code, a comparison |
| **P / TR / J**: papers and reports | P1a literature + algorithm set · TR1 technical report 1 · P1b results freeze · P1 BioCAS 2027 · P2 LASCAS 2028 · TR2 technical report 2 · J1 TBioCAS + project end | A submission or a report |

The due dates are on the milestones page. Each issue has an owner (its assignee); shared issues list everyone working on them.
