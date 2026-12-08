# How we work

This section explains how the repository is built and how a change travels from your laptop to `main`. It is written for electrical engineers. You already know the concepts (reference models, design rule checks, sign-off, revision control of a schematic); what may be new are the names of today's software tools.

Read it top-down. This page is the big picture; the next pages zoom in:

- [Repository layout](repository.md): what lives in each folder.
- [Development flow and CI](workflow.md): issue → branch → commit → pull request → checks → merge.
- [Tools](tools.md): every tool, what it does, where it runs and where it is configured.

## The big picture

Three places hold the project: **your computer**, **GitHub**, and the **documentation site**. Git keeps the first two in sync; GitHub builds the third.

<div class="diagram">
--8<-- "docs/assets/diagrams/big-picture.svg"
</div>

## The same ideas in hardware terms

| Software term | What it is | Closest hardware habit |
|---|---|---|
| Repository (repo) | The project folder with its full history | A design database under revision control |
| Commit | A saved, described snapshot of changes | A checked-in revision of a schematic or RTL |
| Branch | A parallel line of work that doesn't disturb `main` | A working copy of the design for one change |
| Pull request (PR) | A request to merge a branch into `main`, with review | An engineering change order (ECO) with sign-off |
| `main` | The reference version everyone builds on | The released design baseline |
| Continuous integration (CI) | Checks that run on every PR, on machines GitHub provides | The DRC/LVS and regression runs before finishing a circuit block or PCB |
| Hook | A script git runs automatically at a given moment, such as just before a commit is saved | A check that the EDA tool runs by itself when you save or export |
| Pre-commit hooks | The checks run by those hooks on your laptop at each commit | Running DRC yourself before you hand the layout over |
| Lock file (`uv.lock`) | The exact version of every dependency | A BOM with exact part numbers |
| Golden vectors | Reference inputs and outputs from the Python model | Test vectors from the golden model |
| Release tag (`v0.1.0`) | A named, frozen version | A silicon revision (A0, B1) |

## Rules that hold everything together

1. **Nobody pushes to `main` directly.** Every change goes through a branch and a pull request.
2. **A pull request merges only when CI is green.** The single required check is called `ci-ok`.
3. **The same checks run in two places:** on your laptop before each commit (pre-commit) and on GitHub for each pull request (CI). If they pass locally, they almost always pass on GitHub.
4. **Everything is reproducible:** `uv.lock` pins every Python package, and `examples/*.toml` pins every reference repository and recording by commit or checksum.
