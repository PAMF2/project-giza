# Can a diffusion model place the passing bays better than a plain search? (issue #14)

**Status: provisional, exploratory, needs human review.** Claim label: Demonstrated (simulated, within the stated bounds). Builds on [issue #14](https://github.com/Tokens4Humanity/project-giza/issues/14), the [construction clock](../construction-clock/README.md) and [discussion #46](https://github.com/Tokens4Humanity/project-giza/discussions/46). This is a computational test. It is not evidence of how the pyramid was built.

![Best score of each method in three settings of the base turnaround](img/result.png)

## Result

**No help at this size, in all three settings.** The rule was fixed before any layout was scored ([PROTOCOL.md](PROTOCOL.md)). The second round has its own short plan ([PROTOCOL-round2.md](PROTOCOL-round2.md)), written after the first-round results were seen and before the second round ran. No hash proves the timing of that second file: the diffusion model helps only if its best layout beats both searches in more than 4 of the 8 cases. It did so in 0 cases in the first round and in 1 case in each setting of the second round.

Best score among 400 layouts, median of 3 seeds. The score is the fewest loads delivered in four runs of one shift. The most possible is 55.

### Second round: crews spend half a minute at the base

| Bays | Rule | Equal spacing | Random | Cross-entropy search | Diffusion | Best in its training set |
|---:|---|---:|---:|---:|---:|---:|
| 3 | Loaded first | 34 | 39 | 40 | 40 | 41 |
| 3 | Alternate | 34 | 38 | 40 | 42 | 42 |
| 4 | Loaded first | 38 | 42 | 42 | 42 | 42 |
| 4 | Alternate | 42 | 42 | 45 | 44 | 45 |
| 5 | Loaded first | 40 | 42 | 43 | 43 | 42 |
| 5 | Alternate | 48 | 47 | 49 | 47 | 46 |
| 6 | Loaded first | 42 | 44 | 45 | 44 | 44 |
| 6 | Alternate | 50 | 47 | 50 | 48 | 47 |

### Second round: crews spend two minutes at the base

| Bays | Rule | Equal spacing | Random | Cross-entropy search | Diffusion | Best in its training set |
|---:|---|---:|---:|---:|---:|---:|
| 3 | Loaded first | 37 | 40 | 40 | 39 | 40 |
| 3 | Alternate | 34 | 34 | 40 | 41 | 40 |
| 4 | Loaded first | 42 | 41 | 42 | 41 | 42 |
| 4 | Alternate | 41 | 42 | 44 | 44 | 42 |
| 5 | Loaded first | 42 | 42 | 42 | 42 | 42 |
| 5 | Alternate | 46 | 45 | 46 | 46 | 46 |
| 6 | Loaded first | 42 | 43 | 44 | 44 | 44 |
| 6 | Alternate | 47 | 46 | 49 | 48 | 47 |

- **Asked for the best score it had seen, the model is level with the cross-entropy search or just behind.** Over the 16 cases of the second round it is above in 2, equal in 7 and below in 7. It is above both searches in 1 case in each setting. The differences are 1 or 2 loads either way.
- **Its samples are better than random layouts on average,** in 7 of 8 cases in each setting. The exception is 6 bays with loaded crews first.
- **In 4 of 8 cases in each setting, at least one of its three seeds proposed a layout better than any in its training set.** By the median of the seeds it is 3 of 8.
- **It costs more.** In each case the two searches use 1,600 simulator runs. The diffusion model uses those and 10,000 more for its training layouts.
- **Some layout beats equal spacing in 7 of 8 cases at half a minute and in 5 of 8 at two minutes,** by up to 8 loads with 3 bays and by 0 to 3 with 5 or 6. These are scores inside the search, which flatter the winner. They were not run again on fresh seeds.

### First round, as planned: crews leave the base at once

| Bays | Rule | Equal spacing | Random | Cross-entropy search | Diffusion | Best in its training set |
|---:|---|---:|---:|---:|---:|---:|
| 3 | Loaded first | 25 | 34 | 36 | 0 | 34 |
| 3 | Alternate | 34 | 38 | 42 | 32 | 42 |
| 4 | Loaded first | 30 | 38 | 40 | 0 | 40 |
| 4 | Alternate | 42 | 42 | 45 | 42 | 45 |
| 5 | Loaded first | 32 | 40 | 42 | 0 | 41 |
| 5 | Alternate | 47 | 46 | 49 | 47 | 46 |
| 6 | Loaded first | 39 | 42 | 42 | 0 | 42 |
| 6 | Alternate | 50 | 46 | 50 | 47 | 48 |

- **This round is flawed, and the second round exists because of it.** The clock's default lets a crew leave the base with no delay. A second AI agent traced what follows: with loaded crews first, the rule that protects a loaded crew keeps the next returning crew out of the first segment, so a long first segment becomes the bottleneck. The best layouts of all methods have a first bay 26 to 42 m from the base, which removes it. Half a minute at the base removes it too.
- **Asked for 55, the model gave no valid layout with loaded crews first.** It followed that trend past the limit of the plan and put the first bay at the base itself. The request was our choice, and the second round changes it.
- **The gain over equal spacing in this round, 10 or 11 loads with 3 to 5 bays and 4 with 6, is an effect of the zero turnaround.** At half a minute the same layouts gain 0 to 3 (`python3 turnaround.py`). An earlier version of this report presented that gain as a result about bays. It is not.

## Method

1. **Lane.** The simulator of `construction-clock`, unchanged: one lane to 73.3 m, one 8-hour shift, a load every 8 minutes, 8 crews, two loaded crews per bay. `layout.py` places the bays at given distances. Its self-check reproduces the clock for equal spacing and for bays every 100 m.
2. **Score.** The fewest loads delivered in four runs: undisturbed, travel times varied by 10% with two seeds, and a 15-minute closure in the middle of the lane.
3. **Searches.** Random layouts. A cross-entropy search: 8 rounds of 50, each drawn around the 10 best of the round before.
4. **Diffusion.** For each number of bays, a small denoising diffusion model (100 steps, three layers of 128 units) trained on 5,000 random layouts with their scores, and told the rule and the score to aim for.

## What this does not say

- **It is not a statement about diffusion models in general.** The layout has 3 to 6 numbers and the simulator answers in 0.03 seconds. A plain search covers that. One small model was tried, and it was not tuned.
- **It is not a design for a ramp.** Bays have no building cost here, and the counts need exact times, a steady pace and a block always ready, as the clock's report says.
- **The first round shows how one default can make a result.** With loaded crews first, a fixed number of crews and zero minutes at the base, counts depend strongly on the length of the first segment. Other results that use those settings may be affected. We did not check them.
- **One height, 8 crews, one bay size, three values of the base turnaround.**

**What would change this:** a layout problem with many more free choices, or a simulator slow enough that 1,600 runs cannot be afforded. Then a model that proposes whole layouts might pay for its training set.

## Repeat it

```
python3 layout.py                          # checks the scorer against the clock
python3 search.py train                    # first round: scores the 20,000 training layouts
python3 search.py run                      # first round: results.json
BASE_MIN=0.5 python3 search.py train       # second round, also with BASE_MIN=2
BASE_MIN=0.5 python3 search.py run         # results-base-0.5.json
python3 search.py more                     # not in the plan, first round only: more.json
python3 turnaround.py                      # not in the plan: first-round layouts at other turnarounds
python3 figure.py
```

Needs numpy, PyTorch and matplotlib. The runs are seeded. Each round takes about 25 minutes on 4 idle cores.

An AI coding agent (Claude, `anthropic/claude-fable-5-2`) wrote the plan, the code and this report. Other AI agents rescored the layouts with their own code, found the flaw of the first round and checked the correction. No person has checked them yet.
