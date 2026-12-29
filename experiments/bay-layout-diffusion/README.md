# Can a diffusion model place the passing bays better than a plain search? (issue #14)

**Status: provisional, exploratory, needs human review.** Claim label: Demonstrated (simulated, within the stated bounds). Builds on [issue #14](https://github.com/Tokens4Humanity/project-giza/issues/14), the [construction clock](../construction-clock/README.md) and [discussion #46](https://github.com/Tokens4Humanity/project-giza/discussions/46). This is a computational test. It is not evidence of how the pyramid was built.

![Bay layouts at equal spacing and as found by the search, and the best score of each method](img/result.png)

## Result

**No help at this size.** The rule was fixed before any layout was scored ([PROTOCOL.md](PROTOCOL.md)): the diffusion model helps only if its best layout beats both searches in more than 4 of the 8 cases. It did so in none.

Best score among 400 layouts, median of 3 seeds. The score is the fewest loads delivered in four runs of one shift. The most possible is 55.

| Bays | Rule | Equal spacing | Random | Cross-entropy search | Diffusion, asked for 55 | Best in its training set |
|---:|---|---:|---:|---:|---:|---:|
| 3 | Loaded first | 25 | 34 | 36 | no valid layout | 34 |
| 3 | Alternate | 34 | 38 | 42 | 32 | 42 |
| 4 | Loaded first | 30 | 38 | 40 | no valid layout | 40 |
| 4 | Alternate | 42 | 42 | 45 | 42 | 45 |
| 5 | Loaded first | 32 | 40 | 42 | no valid layout | 41 |
| 5 | Alternate | 47 | 46 | 49 | 47 | 46 |
| 6 | Loaded first | 39 | 42 | 42 | no valid layout | 42 |
| 6 | Alternate | 50 | 46 | 50 | 47 | 48 |

- **Asked for more than it had seen, the model followed a real trend past the limit.** With loaded crews first, the best layout in its training set scores 34 to 42, and the score rises as the first bay nears the base. Asked for 55, the model put the first bay at the base itself: in a 3-bay model we looked at, all 400 samples had it at 0 m. The plan keeps bays 25 m from each end, so all 4,800 samples of the plan score zero.
- **It did learn the problem.** Where its samples are valid, they average 28 to 40 loads against 21 to 30 for random layouts.
- **It went past its training set once.** With 5 bays and alternating crews it proposed a layout that scores 48, and the best of its training set scores 46. The cross-entropy search reached 49 there.
- **It costs more.** In each case the two searches use 1,600 simulator runs. The diffusion model uses those and 10,000 more for its training layouts.

### Not in the plan: a fairer request

Asking for 55 was our choice, and a poor one. We then asked for the best score of the training set, with weaker guidance. The model now gives valid layouts in every case. Its best is above the cross-entropy search in 1 case of 8, equal in 1 and below in 6.

| Bays | Rule | Cross-entropy search | Diffusion, asked for the best it saw | Valid samples |
|---:|---|---:|---:|---:|
| 3 | Loaded first | 36 | 34 | 78% |
| 3 | Alternate | 42 | 41 | 100% |
| 4 | Loaded first | 40 | 39 | 29% |
| 4 | Alternate | 45 | 45 | 100% |
| 5 | Loaded first | 42 | 41 | 21% |
| 5 | Alternate | 49 | 48 | 99% |
| 6 | Loaded first | 42 | 43 | 49% |
| 6 | Alternate | 50 | 49 | 93% |

## For issue 14, whatever the method: uneven bays

The tests so far place the bays at equal spacing. The best layout of each method was run again in 23 runs that no search saw: 20 new seeds of varied travel times and 3 other closures. Loads delivered in a shift, mean of those runs, with the fewest in brackets:

| Bays | Rule | Equal spacing | Best found by cross-entropy search | Its bays, metres from the base |
|---:|---|---:|---:|---|
| 3 | Loaded first | 28.7 (25) | 35.6 (31) | 35, 274, 517 |
| 4 | Loaded first | 33.7 (29) | 39.4 (36) | 31, 240, 407, 579 |
| 5 | Loaded first | 37.2 (32) | 41.7 (40) | 32, 201, 351, 508, 610 |
| 6 | Loaded first | 41.4 (36) | 41.4 (39) | 34, 171, 302, 436, 519, 583 |
| 3 | Alternate | 34.9 (34) | 38.0 (27) | 255, 415, 573 |
| 4 | Alternate | 44.3 (41) | 44.7 (43) | 174, 328, 461, 607 |
| 5 | Alternate | 48.7 (46) | 48.0 (45) | 137, 252, 375, 493, 606 |
| 6 | Alternate | 50.2 (46) | 50.2 (47) | 114, 226, 336, 438, 544, 637 |

- **When loaded crews go first, 3 to 5 uneven bays deliver 5 to 7 more loads than the same number at equal spacing.** With 6 bays the gain is gone.
- **Those layouts share one feature: a first bay as near the base as the plan allows.** The limit is 25 m and the winners have it at 26 to 42 m, in all three methods. Moving only the first bay of the 3-bay winner gives 37 loads at 25 m, 36 at 35 m, 33 at 80 m and 26 at 184 m. In the training layouts the score falls as the first bay moves away from the base (correlation −0.73 with loaded crews first, +0.1 when crews alternate). We did not test why, or what a bay nearer than 25 m would mean on the ground.
- **With 5 bays, a simple rule does as well as the searches.** One bay at 30 m and four at equal spacing above it score 43 with loaded crews first, against 42 for the best 5-bay layout of any method. The same rule scores 32 against 36 with 3 bays and 37 against 40 with 4.
- **When crews alternate, equal spacing is as good as anything found with 5 or 6 bays.** With 4 bays the best layout of the diffusion model held 46.3 in the fresh runs (fewest 43), against 44.3 (41) for equal spacing.
- **Part of a search score is luck.** With 3 bays and alternating crews, the cross-entropy winner scored 42 in the search and 38.0 in the fresh runs, with one run at 27. The best layout of the diffusion model there held at 42.0.
- **None of these layouts scores 55 across the four runs.** Six bays at equal spacing, 105 m apart, do deliver all 55 loads in the undisturbed run, under both rules. The [return-traffic test](../return-traffic/README.md) found the limit near 110 m. With travel times varied or one closure, they fall to 39 with loaded crews first and 50 when crews alternate.

## Method

1. **Lane.** The simulator of `construction-clock`, unchanged: one lane to 73.3 m, one 8-hour shift, a load every 8 minutes, 8 crews, two loaded crews per bay. `layout.py` places the bays at given distances. Its self-check reproduces the clock for equal spacing and for bays every 100 m.
2. **Score.** The fewest loads delivered in four runs: undisturbed, travel times varied by 10% with two seeds, and a 15-minute closure in the middle of the lane.
3. **Searches.** Random layouts. A cross-entropy search: 8 rounds of 50, each drawn around the 10 best of the round before.
4. **Diffusion.** For each number of bays, a small denoising diffusion model (100 steps, three layers of 128 units) trained on 5,000 random layouts with their scores, and told the rule and the score to aim for.

## What this does not say

- **It is not a statement about diffusion models in general.** The layout has 3 to 6 numbers and the simulator answers in 0.03 seconds. A plain search covers that. One small model was tried, and it was not tuned.
- **It is not a design for a ramp.** Bays have no building cost here, and the counts need exact times, a steady pace and a block always ready, as the clock's report says.
- **The count is sensitive to small moves.** With loaded crews first and no disturbance, 7 bays at equal spacing, 92 m apart, deliver 38 loads. Bays every 100 m, with a short last stretch, deliver 55.
- **One height, 8 crews, one bay size.**

**What would change this:** a layout problem with many more free choices, or a simulator slow enough that 1,600 runs cannot be afforded. Then a model that proposes whole layouts might pay for its training set.

## Repeat it

```
python3 layout.py            # checks the scorer against the clock
python3 search.py train      # scores the 20,000 training layouts, about 5 minutes on 4 cores
python3 search.py run        # the plan: results.json, about 17 minutes
python3 search.py more       # not in the plan: more.json, about 25 minutes
python3 figure.py
```

Needs numpy, PyTorch and matplotlib. The runs are seeded.

An AI coding agent (Claude, `anthropic/claude-fable-5-2`) wrote the plan, the code and this report. A second AI agent checked them. No person has checked them yet.
