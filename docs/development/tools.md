# Tools

Each tool in the project does one job. This page says what each one does, where it runs and where it is configured. Commands are given as you type them in a terminal at the repository root.

## Where the tools live

Tools live in three places, and each place is set up differently:

```mermaid
flowchart TB
    subgraph SYS["① Your computer · you install these once"]
        direction LR
        GIT("<b>git · gh</b><br/>version control") ~~~ UV("<b>uv</b><br/>Python#nbsp;manager") ~~~ CODE("<b>VS Code</b><br/>editor") ~~~ EDA("<b>EDA tools</b><br/>Verilator,#nbsp;Bambu")
    end
    subgraph VENV["② .venv/ in the repo · installed by uv sync"]
        direction LR
        PYT("<b>core</b><br/>numpy#nbsp;·#nbsp;scipy<br/>spikeinterface") ~~~ DEV("<b>dev group</b><br/>pytest#nbsp;·#nbsp;ruff#nbsp;·#nbsp;mypy<br/>pre-commit#nbsp;…") ~~~ ZEN("<b>docs group</b><br/>zensical")
    end
    subgraph CLOUD["③ GitHub · runs on GitHub's machines"]
        direction LR
        ACT("<b>Actions</b><br/>CI checks") ~~~ DEP("<b>Dependabot</b><br/>update PRs") ~~~ PAGES("<b>Pages</b><br/>docs site")
    end
    SYS -- "uv sync reads pyproject.toml + uv.lock" --> VENV
    VENV -- "CI builds its own .venv/<br/>from the same uv.lock" --> CLOUD

    classDef local fill:#E6F1FB,stroke:#185FA5,color:#0C447C
    classDef venv fill:#E1F5EE,stroke:#0F6E56,color:#085041
    classDef cloud fill:#EEEDFE,stroke:#534AB7,color:#3C3489
    class GIT,UV,CODE,EDA local
    class PYT,DEV,ZEN venv
    class ACT,DEP,PAGES cloud
    style SYS fill:transparent,stroke:#378ADD,stroke-dasharray:4 3,color:#378ADD
    style VENV fill:transparent,stroke:#1D9E75,stroke-dasharray:4 3,color:#1D9E75
    style CLOUD fill:transparent,stroke:#7F77DD,stroke-dasharray:4 3,color:#7F77DD
```

1. **Your computer:** you install the tools in box ① by hand, once per computer: git (and optionally gh), uv, VS Code, and the EDA tools (Verilator and Bambu, plus clang-format and Verible if you work on C++ or Verilog). Nothing in the repository installs them for you.
2. **`.venv/`:** everything in box ② is installed by `uv sync`, at the exact versions in `uv.lock`. You never install these by hand, and every laptop gets the same versions.
3. **GitHub:** box ③ runs on GitHub's machines. CI creates its own `.venv/` with the same `uv sync`, so it tests exactly what you have locally (see [where the checks run](workflow.md#where-the-checks-run-a-fresh-virtual-machine-per-job)).

## The tools one by one

### Version control and collaboration

| Tool | What it does | Configured in | You use it as |
|---|---|---|---|
| **git** | Records the history of every file; branches, commits, merges | `.gitignore` (files git must not track) | `git switch`, `git commit`, `git push` |
| **GitHub** | Hosts the repository, issues, milestones, PRs and CI | Repository settings, `.github/` | github.com/openic-org/NeuroPyHLS |
| **gh** | GitHub from the terminal (optional) | none | `gh pr create`, `gh pr checks` |

!!! note "`.gitignore` and `.git/`"
    `.gitignore` is the one git file that is part of the project: it lists what git must never record (downloads, `.venv/`, the built site…), and it is committed so everyone shares the same list.

    `.git/` is different. It is git's own database inside your working copy: the full history, the branches, your local settings (`.git/config`, for example the address of the GitHub remote) and the hooks (`.git/hooks/`, where pre-commit installs itself). It is created by `git clone`, it is never committed, and you don't edit it by hand. Deleting it turns the folder into plain files with no history.

### Python environment

| Tool | What it does | Configured in | You use it as |
|---|---|---|---|
| **uv** | Installs Python and every package into `.venv/`; runs commands inside it | `pyproject.toml` (what we need), `uv.lock` (exact versions) | `uv sync`, `uv run <command>` |
| **hatchling** | Builds the package so `neuropyhls` can be installed | `pyproject.toml` `[build-system]` | Used by uv; you never call it |

`uv run <command>` runs a command inside `.venv/` without activating it.

**Dependency groups.** `pyproject.toml` splits the packages into a core set and optional groups, so each person installs only what their work needs:

| Group | Contents | Who needs it | Installed by |
|---|---|---|---|
| *core* (`[project] dependencies`) | numpy, scipy, spikeinterface | Everyone, and anyone who installs `neuropyhls` as a package | Always |
| `dev` | pytest, ruff, mypy, pre-commit, jupytext, ipykernel, matplotlib | Anyone working on the code | `uv sync` (default, set by `[tool.uv] default-groups`) |
| `docs` | zensical | Anyone editing the documentation site | `uv sync --group docs`, or `uv run --group docs …` |
| `rtl` | cocotb | Anyone writing Python testbenches for Verilog | `uv sync --group rtl` |

Groups other than the core are for developing the project; someone who only installs `neuropyhls` as a library gets just the core. To add a package, run `uv add <package>` (core) or `uv add --group dev <package>`, which updates both `pyproject.toml` and `uv.lock`; commit both.

### Code quality

| Tool | What it does | Configured in | You use it as |
|---|---|---|---|
| **ruff** | Linter and formatter for Python: finds errors and enforces one style | `pyproject.toml` `[tool.ruff]` | `uv run ruff check .`, `uv run ruff format .` |
| **mypy** | Type checker: checks that values match their declared types, like port widths in RTL | `pyproject.toml` `[tool.mypy]` | `uv run mypy` |
| **pre-commit** | Runs the checks above (and the hardware linters) at each commit | `.pre-commit-config.yaml` | `uv run pre-commit install` once; then automatic |
| **clang-format** | Formats HLS C++ | `.clang-format` | Through pre-commit |
| **Verible** | Lints and formats Verilog | `.pre-commit-config.yaml` | Through pre-commit |

### Tests and simulation

| Tool | What it does | Installed | Configured in | You use it as |
|---|---|---|---|---|
| **pytest** | Finds and runs the tests; markers select groups | `uv sync` (`dev` group) | `pyproject.toml` `[tool.pytest.ini_options]`; `tests/conftest.py` marks each test by its folder and skips it if a tool it needs is missing | `uv run pytest -m unit` |
| **Verilator** | Turns Verilog into a fast, cycle-accurate C++ simulator | By hand (Linux package); `apt-get` in CI | none yet | Called by the verification stage to simulate the RTL against the golden vectors (T1). Today `pytest -m bambu` only checks that it is installed |
| **Bambu** | Open-source HLS from PoliMi: C/C++ → Verilog (baseline flow) | By hand (AppImage); downloaded in CI | none yet; options will live in `backends/bambu/` | `neuropyhls port --flow bambu` (T1). Today `pytest -m bambu` only checks that it runs |
| **Vitis HLS** | AMD's commercial HLS tool, an optional second baseline, kept for the end of the CAP26 project | By hand, on a licensed machine | none yet | `pytest -m vitis` checks that `vitis-run` is installed (T4, if used) |
| **cocotb** | Writes Verilog testbenches in Python | `uv sync --group rtl` | none yet | Later milestones |

### FPGA boards and vendor tools

Within the CAP26 project the hardware results are FPGA only. Each kernel is built and checked on four boards, split between two sites. The build flows arrive with v0.2.0 (milestone T2: #54, #55, #56, with the on-board harness in #57).

| Board | FPGA | Toolchain | Built at |
|---|---|---|---|
| **Kuntur** (OpenIC wireless headstage) | Lattice CrossLink-NX LIFCL-17-7UWG72C | Lattice Radiant, or the open flow Yosys + nextpnr-nexus | MN |
| **Digilent Arty A7-100T** | AMD Artix-7 XC7A100T | AMD Vivado (takes the Verilog from Bambu or the direct flow) | MN |
| **Terasic DE0-Nano** | Intel Cyclone IV E EP4CE22F17C6 | Intel Quartus Prime Lite | PUCP |
| **Terasic DE2-115** | Intel Cyclone IV E EP4CE115F29C7 | Intel Quartus Prime Lite | PUCP |

The vendor tools are installed by hand on the machine connected to each board; they are not run in CI. ASIC flows come after the CAP26 project.

### Notebooks and editor

| Tool | What it does | Configured in | You use it as |
|---|---|---|---|
| **VS Code** | The project's editor; runs Python, notebooks, tests and git | `.vscode/settings.json`, `.vscode/extensions.json` | Open the repo folder, accept the recommended extensions |
| **Jupytext** | Stores notebooks as plain `.py` files so git can diff them | `notebooks/jupytext.toml` | Run cells from the `.py` file in VS Code |
| **matplotlib** | Plots (`neuropyhls.data.plot`) | `pyproject.toml` `dev` group | In notebooks |

### Documentation

| Tool | What it does | Configured in | You use it as |
|---|---|---|---|
| **Zensical** | Builds this site from the Markdown in `docs/` | `mkdocs.yml` | `uv run --group docs zensical serve`, then open http://localhost:8000 |
| **Mermaid** | Draws the diagrams on these pages from text | Code blocks marked `mermaid` | Write the diagram as text in a `.md` file |
| **GitHub Pages** | Hosts the built site | `.github/workflows/docs.yml` | https://openic-org.github.io/NeuroPyHLS/ |

### Automation on GitHub

| Tool | What it does | Configured in |
|---|---|---|
| **GitHub Actions** | Runs the CI workflows on GitHub's machines | `.github/workflows/*.yml` |
| **Dependabot** | Opens weekly PRs to update packages and Actions | `.github/dependabot.yml` |
| **CODEOWNERS** | Assigns reviewers to PRs | `.github/CODEOWNERS` |
| **Branch protection** | Blocks direct pushes to `main`; requires `ci-ok` | Repository settings → Rules |

## Day-to-day commands

```bash
uv sync                                   # install or update .venv after a pull
uv run pytest -m unit                     # fast tests
uv run pre-commit run --all-files         # every check, on every file
uv run --group docs zensical serve        # preview the docs at http://localhost:8000
uv run neuropyhls fetch quiroga-simulator # download a recording
```
