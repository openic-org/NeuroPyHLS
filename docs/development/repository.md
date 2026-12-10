# Repository layout

The repository is organised by **what a file is for**. Source code, tests, documentation, configuration and data each have their own place, so a tool or a person always knows where to look.

## Top level

```mermaid
flowchart TB
    ROOT[("<b>NeuroPyHLS/</b>")]
    ROOT --> CODE & CHECK & DOC & CFG

    subgraph CODE["Code"]
        direction TB
        SRC("<b>src/neuropyhls/</b><br/>the package") ~~~ RTL("<b>rtl/</b><br/>Verilog") ~~~ NB("<b>notebooks/</b><br/>exploration") ~~~ TOOLS("<b>tools/ · scripts/</b><br/>helpers")
    end
    subgraph CHECK["Verification and inputs"]
        direction TB
        TESTS("<b>tests/</b><br/>unit · bambu · vitis") ~~~ GOLD("<b>tests/golden/</b><br/>reference vectors") ~~~ RES("<b>results/</b><br/>JSON summaries") ~~~ EX("<b>examples/</b><br/>pinned data + repos")
    end
    subgraph DOC["Documentation"]
        direction TB
        DOCS("<b>docs/ + mkdocs.yml</b><br/>this site") ~~~ MD("<b>Project files</b><br/>README · CONTRIBUTING<br/>CLAUDE.md<br/>AI_CONTRIBUTIONS")
    end
    subgraph CFG["Configuration"]
        direction TB
        PY("<b>pyproject.toml</b><br/>uv.lock") ~~~ GHD("<b>.github/</b><br/>CI workflows") ~~~ PC("<b>.pre-commit-<br/>config.yaml</b><br/>local checks") ~~~ VSC("<b>.vscode/</b><br/>editor settings")
    end

    classDef root fill:#F1EFE8,stroke:#5F5E5A,color:#2C2C2A
    classDef code fill:#E6F1FB,stroke:#185FA5,color:#0C447C
    classDef check fill:#E1F5EE,stroke:#0F6E56,color:#085041
    classDef doc fill:#FAEEDA,stroke:#854F0B,color:#633806
    classDef cfg fill:#EEEDFE,stroke:#534AB7,color:#3C3489
    class ROOT root
    class SRC,RTL,NB,TOOLS code
    class TESTS,GOLD,RES,EX check
    class DOCS,MD doc
    class PY,GHD,PC,VSC cfg
    style CODE fill:transparent,stroke:#378ADD,stroke-dasharray:4 3,color:#378ADD
    style CHECK fill:transparent,stroke:#1D9E75,stroke-dasharray:4 3,color:#1D9E75
    style DOC fill:transparent,stroke:#BA7517,stroke-dasharray:4 3,color:#BA7517
    style CFG fill:transparent,stroke:#7F77DD,stroke-dasharray:4 3,color:#7F77DD
```

## Inside the package: `src/neuropyhls/`

The package follows the compiler's stages. Both flows share the front half; they split at the backends and meet again at verification:

<div class="diagram">
--8<-- "docs/assets/diagrams/package-stages.svg"
</div>

In the **Status** column, *T1* means a first version that handles the T1 example (milestone T1, release v0.1.0), the bandpass filter + threshold-crossing kernel, is done or being written. Each stage keeps growing after that, with more kernels and features in later milestones (see [Milestones](workflow.md#milestones)).

| Folder | Role | Status (Dec 2026) |
|---|---|---|
| `data/` | List, download and load recordings (`neuropyhls.data`) | Working for the Quiroga simulator |
| `frontend/` | Read a Python kernel and build the IR | T1: first version for the example kernel |
| `ir/` | The intermediate representation shared by both flows | T1: first version for the example kernel |
| `passes/` | Analysis and transformations on the IR (profiling, fixed point) | T1: profiling and fixed point for the example kernel |
| `backends/direct/` | IR → Verilog with no C++ step: the project's main goal | Design in D1–D2, prototype in D3, first results in T3 |
| `backends/bambu/` | IR → HLS C++ → Verilog through Bambu | T1: the example kernel through Bambu |
| `backends/vitis/` | IR → HLS C++ → Verilog through Vitis HLS | Optional, T4 at the earliest |
| `verify/` | Error, SNR and detection metrics against golden vectors | Metrics done; C and RTL simulation in T1 |
| `cli.py` | The `neuropyhls` command | `fetch` and `fetch-sources` work; the rest from T1 onwards |

## Where things go

| You are adding… | Put it in | Notes |
|---|---|---|
| A function of the compiler | `src/neuropyhls/<stage>/` | Type-annotated; checked by `mypy` |
| A test | `tests/unit/` (fast) or `tests/bambu/` (needs EDA tools) | The folder sets the marker |
| Golden vectors for a kernel | `tests/golden/<kernel>/` | With `config.toml` and a README |
| An exploration notebook | `notebooks/NN_topic.py` | Jupytext `.py` file, not `.ipynb` |
| A Verilog wrapper or testbench | `rtl/` | Linted by `Verible` |
| A recording | A row in `examples/datasets.toml` | Never the file itself |
| A reference repository | A row in `examples/sources.toml` | Pinned to a commit |
| A documentation page | `docs/` + a line in `mkdocs.yml` `nav:` | Built on every PR |

## What is *not* in the repository

These folders appear in your working copy but are listed in `.gitignore`, so git never records them. Each one is recreated by a command.

| Folder or file | What it holds | Recreated by |
|---|---|---|
| `data/` | Downloaded recordings | `uv run neuropyhls fetch` |
| `external/` | Cloned reference repositories | `uv run neuropyhls fetch-sources` |
| `out/` | Generated outputs (code databases, builds) | The command that produced them |
| `.venv/` | Python and every installed package | `uv sync` |
| `site/` | The built documentation site (HTML) | `uv run --group docs zensical build` |
| `.cache/` | Zensical's build cache, which makes rebuilds fast | Any Zensical build or `serve` |
| `docs/results/summary.md` | The results page, generated from `results/*.json` | `uv run python scripts/gen_docs.py` |
| `.ruff_cache/`, `.mypy_cache/`, `.pytest_cache/` | Caches that speed up the checks | Running the checks |
| `notebooks/*.ipynb` | Notebook copies paired with the `.py` files | `uv run jupytext --sync notebooks/*.py` |

The only recordings that are committed are short, attributed excerpts used as golden-vector inputs in `tests/golden/<kernel>/`.

Project documents (proposal, meeting notes, literature database) live in the project's Nextcloud folder, not in the repository.
