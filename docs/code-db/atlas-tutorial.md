# Algorithm Atlas tutorial

The **SpikeInterface Algorithm Atlas** is an interactive map of every algorithm in SpikeInterface: what code it runs, which libraries and functions it calls, and which Python language features it needs. It runs in your browser from a single page; nothing to install.

[Open the Algorithm Atlas](spikeinterface-explorer.html){ .md-button .md-button--primary }

## Why it is useful for this project

NeuroPyHLS turns Python algorithms into hardware. Before porting an algorithm, we need to know **what it actually uses**, and SpikeInterface code is large: an algorithm that looks like ten lines often calls dozens of internal functions and several libraries. The atlas answers that in a few clicks.

| Question | Where the atlas answers it |
|---|---|
| How big is this algorithm really? | Number of internal functions it reaches, and their lines of code |
| Which libraries does it depend on (NumPy, SciPy, Numba, PyTorch…)? | *Libraries* panel |
| Which exact library calls must our compiler support or replace? | *Library API symbols* table, for example `scipy.signal.sosfilt` |
| Which Python features must the frontend handle (loops, comprehensions, exceptions…)? | *Python primitives* panel |
| Which algorithms share a building block, so one port serves many? | *By library, API or primitive* view |
| Is it a good candidate for hardware? | All of the above: few functions, NumPy-only, simple control flow |

It is built by **static analysis**: a script reads the source code's syntax tree without running it. The atlas therefore shows what the code *can* call, not what one particular run did.

## The layout

<div class="diagram">
--8<-- "docs/assets/diagrams/atlas-layout.svg"
</div>

1. **View switch**, in the header: **By algorithm** (pick an algorithm, see what it uses) or **By library, API or primitive** (pick a building block, see who uses it).
2. **List:** search, then click an item; items are grouped by type.
3. **Details** of the selected item: summary, counts, related algorithms, libraries, API symbols, Python primitives and internal functions.
4. **Call-depth control:** how far down the calls the details look (see [call depth](#key-idea-call-depth)).

The atlas covers **178 algorithms** in 21 types, from 35 preprocessing steps and 24 spike sorters down to single steps such as noise estimation. The header gives the totals and the SpikeInterface commit the atlas was built from.

## Key idea: call depth

An algorithm's entry point calls other functions, which call others. The **call-depth control** sets how far down the atlas follows these calls:

<div class="diagram">
--8<-- "docs/assets/diagrams/call-depth.svg"
</div>

- **own code (0):** only the algorithm's own methods.
- **≤ 1, ≤ 2, ≤ 3 calls:** add the functions reached within that many calls. The colour badge next to each item gives the depth where it first appears.

Deeper means more complete but also noisier: at depth 3 you start to see shared infrastructure (argument checking, logging) that a hardware port would not need. Start at depth 1, then go deeper when something you expect is missing.

!!! example "Depth matters"
    Select `bandpass_filter`. At depth ≤ 1 the only SciPy call is `scipy.signal.iirfilter`, which designs the filter. Switch to ≤ 2 and `scipy.signal.sosfilt` and `sosfiltfilt` appear: the functions that actually filter the signal live one call further down, in the shared `FilterRecording` code.

## Walkthrough 1: inspect an algorithm

Use the T1 kernel (bandpass filter + threshold crossing) as an example.

1. Keep the view on **By algorithm**.
2. Type `by_channel` in the search box and click **by_channel** under *peak detection*.
3. Read the summary card: entry point `ByChannelPeakDetector`, about 60 lines of its own code.
4. Look at the counts: it reaches **5 internal functions**, and its only library calls are `numpy.nonzero` and `numpy.zeros`. This is a small, NumPy-only algorithm: a good first hardware target.
5. Now search `bandpass_filter` and compare: about 25 internal functions, NumPy and SciPy. Most of them handle recording chunks and margins; the arithmetic itself is the SOS filter.
6. Scroll to **Internal functions**. Sort by **Depth** or **Lines** by clicking a header. *CC* is the cyclomatic complexity (the number of independent paths through the code); high values mean branch-heavy control flow, which costs more in hardware.
7. Under **Related algorithms**, click a chip to jump to an algorithm this one uses or is used by.

## Walkthrough 2: find every algorithm that uses a building block

1. Switch to **By library, API or primitive**.
2. In the drop-down, choose **Library API symbols**.
3. Type `sosfilt` in the search box. The list shows each matching symbol and how many algorithms use it at the current depth.
4. Click `scipy.signal.sosfilt`. The right panel lists every algorithm that reaches it. Raise the depth to ≤ 3 and the spike sorters that filter their input (SpykingCircus2, Tridesclous2, MountainSort…) appear too.

The same works for whole libraries (choose **Libraries**, then `numba` or `torch`) and for Python features (choose **Python primitives**, then search `while` or `try`).

## Walkthrough 3: screen candidates for hardware

To compare candidate kernels, check four things for each one:

| Check | Good sign | Warning sign |
|---|---|---|
| Size | Few internal functions, few hundred lines | Hundreds of functions reached |
| Libraries | NumPy only, or NumPy + `scipy.signal` | `torch`, `sklearn`, `numba` (the pill **numba JIT** or **torch** under the name) |
| Library API | Arithmetic, filtering, simple array creation | Linear algebra, sorting, clustering, FFT on large blocks |
| Primitives | `for` loops with fixed bounds, arithmetic, comparisons | `while` loops, exceptions, recursion, dictionaries |

For example, **matched_filtering** (peak detection by template matching, the same idea as Walter's matched-filter notebook) reaches 13 internal functions and uses Numba; **locally_exclusive** also uses Numba. Both need more work to port than `by_channel`.

## Tips

- The atlas remembers your last selection and depth in the browser.
- Hover a bar or a chip to see its full name or description.
- *Object methods* (`.reshape`, `.astype`…) are listed separately because the analysis can't tell the object's type; most are NumPy array methods.
- To go further than the page allows (custom queries, exports), use the SQLite database and CSV files it was built from; see [Code databases](index.md).

## Limits

- **Static, not dynamic:** an algorithm that chooses between methods at run time shows the calls of every method it could choose.
- **One commit:** the atlas reflects SpikeInterface at the commit shown in its header. Newer versions may differ.
- **Compiled code is not followed:** calls into NumPy or SciPy stop at the library boundary; what happens inside `sosfilt` is not analysed.
