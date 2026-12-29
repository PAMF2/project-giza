"""Draws img/result.png from results.json and more.json."""
import json, os
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

import layout as L

INK, MUTED, PAPER, RULE = "#0b0b0b", "#52514e", "#fcfcfb", "#c3c2b7"
BLUE, RED, GREY, PALE = "#184f95", "#e34948", "#8d8c85", "#86b6ef"
plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": INK, "axes.labelcolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED, "axes.edgecolor": RULE, "font.size": 10})
planned = json.load(open(os.path.join(L.HERE, "results.json")))
extra = json.load(open(os.path.join(L.HERE, "more.json")))
fig = plt.figure(figsize=(16.5, 9.4), facecolor=PAPER)
grid = fig.add_gridspec(2, 2, width_ratios=[1.55, 1], height_ratios=[1, 1], wspace=0.36, hspace=0.34, left=0.05, right=0.98, top=0.83, bottom=0.08)
names = {"loaded-priority": "Loaded crews go first", "alternating": "Crews alternate"}
for row, rule in enumerate(L.RULES):
    ax = fig.add_subplot(grid[row, 0], facecolor=PAPER)
    cases = [r for r in extra if r["rule"] == rule]
    for i, case in enumerate(cases):
        y = len(cases) - 1 - i
        best = case["best layouts"]["cross-entropy"]
        even = case["best layouts"]["equal spacing"]
        for dy, lay, colour, mark in ((0.17, even, GREY, "o"), (-0.17, best, BLUE, "s")):
            ax.plot([0, L.LENGTH], [y + dy] * 2, color=RULE, lw=5, solid_capstyle="round", zorder=1)
            ax.scatter(lay["bays at m"], [y + dy] * len(lay["bays at m"]), s=95, marker=mark, color=colour, zorder=3, edgecolor=PAPER, linewidth=1.2)
            ax.text(L.LENGTH + 14, y + dy, "%.1f" % lay["fresh runs, mean"], va="center", ha="left", color=colour, fontsize=11, fontweight="bold")
        ax.text(-14, y, "%d bays" % case["bays"], va="center", ha="right", fontsize=11)
    ax.set(xlim=(-75, L.LENGTH + 95), ylim=(-0.6, len(cases) - 0.25), yticks=[])
    ax.set_xticks([0, 200, 400, 600, round(L.LENGTH)], ["base", "200 m", "400 m", "600 m", "summit\n%d m" % round(L.LENGTH)])
    ax.tick_params(length=0)
    for side in ax.spines.values(): side.set_visible(False)
    ax.set_title(names[rule], loc="left", fontsize=13, color=INK, pad=10)
    ax.text(L.LENGTH + 95, len(cases) - 0.42, "loads in a shift, mean of 23 fresh runs", ha="right", va="bottom", fontsize=9, color=MUTED)
    if row == 0:
        ax.scatter([], [], s=95, marker="o", color=GREY, label="equal spacing"); ax.scatter([], [], s=95, marker="s", color=BLUE, label="best layout found by the search")
        ax.legend(loc="lower left", bbox_to_anchor=(0.0, 1.1), ncol=2, frameon=False, fontsize=10, handletextpad=0.3, columnspacing=1.6)
ax = fig.add_subplot(grid[:, 1], facecolor=PAPER)
labels, width = [], 0.2
series = (("equal spacing", GREY, lambda r: r["equal spacing"]), ("random", PALE, lambda r: float(np.median(r["random"]))),
          ("cross-entropy search", BLUE, lambda r: float(np.median(r["cross-entropy"]))), ("diffusion, asked for 55", RED, lambda r: float(np.median(r["diffusion"]))))
for i, case in enumerate(planned):
    y = len(planned) - 1 - i
    labels.append("%d bays · %s" % (case["bays"], "loaded first" if case["rule"] == "loaded-priority" else "alternate"))
    for j, (name, colour, value) in enumerate(series):
        v = value(case)
        ax.barh(y + (1.5 - j) * width, v, width * 0.92, color=colour, label=name if i == 0 else None)
        ax.text(v + 0.6, y + (1.5 - j) * width, "%d" % v if v else "no valid layout", va="center", fontsize=8.5, color=colour if v else RED)
ax.set_yticks(range(len(planned)), labels[::-1]); ax.set(xlim=(0, 60), xlabel="score: fewest loads delivered in the four runs of the plan (most possible: 55)")
ax.tick_params(length=0); ax.legend(loc="lower left", bbox_to_anchor=(-0.02, 1.0), ncol=2, frameon=False, fontsize=9.5, handletextpad=0.4, columnspacing=1.4)
for side in ("top", "right", "left"): ax.spines[side].set_visible(False)
ax.set_title("400 layouts scored by each method", loc="left", fontsize=13, color=INK, pad=44)
fig.suptitle("Where the passing bays go matters when loaded crews go first", x=0.05, y=0.975, ha="left", fontsize=17, fontweight="bold", color=INK)
fig.text(0.05, 0.925, "A diffusion model did not place them better than a plain search. One lane to 73.3 m, one shift, 8 crews, a load every 8 minutes (issue 14).", fontsize=11.5, color=MUTED)
fig.savefig(os.path.join(L.HERE, "img/result.png"), dpi=110, bbox_inches="tight", facecolor=fig.get_facecolor())
