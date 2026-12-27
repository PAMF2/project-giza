# When do extra hands speed up the haul?

**EXP-GC-01C · v1 · Exploratory, awaiting independent review.** Open [Compare hauling crews](../../web/crew.html) in a local copy. Choose four people, then six. Switch between **Journey** for the compressed route and **Capstan** for a short pull. **Technical** shows the same inputs in physical units.

![Six operators turning a crossbar in the capstan view](../../docs/figures/crew.jpg)

*Original simulation screenshot by fbarati-tractian with Codex, [CC BY 4.0](../../licenses/CC-BY-4.0.txt). The [Three.js notice](../../twin/THREE-LICENSE.txt) is included in the bundle.*

## Where the assumptions come from

The [workshop](README.md) describes Gabriel Correa Soares’s proposal. [Igor Marinelli’s variation](capstan.md#inputs-and-result) puts a rotating post in sand. We reuse the 8 m bar, 0.25 sliding coefficient and 0.16 m first-layer radius from that comparison. This separate trial uses a 2,500 kg stone plus a 150 kg sled and includes starts. It assumes the post can support the load.

The 7.84 km and 0.50 km horizontal runs are **hypothetical land routes**. [Sheisha et al. (2022), abstract](https://doi.org/10.1073/pnas.2202530119), describes the Khufu branch and access to the pyramid harbor. Neither run is a reconstruction of the journey from a known ancient dock. Each run ends with three 125 m sections at 4%, 10% and 6% grade. The rest is level. Both examples gain 25 m.

## Reference predictions

The outer pair stands 0.4 m from the ends. Place each additional pair 0.7 m farther inward. At 200 N per person the outer two pairs supply up to 2,600 N·m. The third pair at 2.2 m adds 880 N·m. At the steepest restart the line needs 11.64 kN, equivalent to 59 direct pullers at equal effort. The reference drive requires 2,483 N·m. With an extra 300 N·m of shaft drag, four fail that restart.

| People turning the bar | 7.84 km trip including breaks | Person-hours |
| ---: | ---: | ---: |
| 2 | Stalls on level ground | — |
| 4 | 115.67 h | 462.69 |
| 6 | 77.31 h | 463.86 |

Six finish sooner here because they share the power demand. The outer pair still sets the walking limit. Set the limit to 0.4 m/s, power to 150 W per person, power loss to zero and breaks to zero. Four and six now take the same time. A clock-time saving need not reduce total labor.

## Calculation

- For grade s and friction coefficient μ the line force is 2,650 × 9.81 × (μ + s) / √(1 + s²) N. Starting μ is 0.35. Multiply the force by the winding radius, divide by the drive efficiency (75%) and add post drag (initially zero) to get torque in N·m. A manual line force changes only the ascent restart. The moving load still applies.
- At angular speed ω each operator at radius R can supply the smaller of 200 R and P / ω in N·m. At rest use the force limit alone. The model limits the outer walker to 0.9 m/s. It uses 99.5% of the power-limited equilibrium speed to keep acceleration time finite.
- A uniform 8 kg/m bar, 50 kg·m² of shaft inertia and the sled mass reflected through the drive resist acceleration. The solver integrates startup over 16 speed intervals, limiting the outer walker to 0.45 m/s². It assumes instantaneous stops and starts a new pull every 25 horizontal meters or at a grade change. The long run has 314 starts.
- Power starts at 55 W per person. After each pull subtract six percentage points of fresh power per active hour, with a floor of 50%. After at least 50 minutes of work, finish the pull and rest for 10 minutes unless already at the destination. The deficit halves every 15 minutes of rest. Starting effort stays fixed.

Human performance, terrain and losses are scenario inputs with no calibrated uncertainty bounds. The layout search minimizes person-hours over discrete balanced crews and positions. It does not test clearance. The clock excludes unloading, steering, moving the post, rope handling and overnight stops. Soil stability, winding buildup and safe loads remain unresolved. The results cannot establish ancient use or the total workforce.

## Reproduce

From the repository root, run `node twin/gc/crew/test.js`. The [tests](../../twin/gc/crew/test.js) check the [solver](../../twin/gc/crew/dynamics.js) against a fixed-speed calculation, a bisection search for feasible speeds, stall cases and layout replay. The solver is deterministic. Only scenery uses a seed (13). See the [local guide](../../docs/running.md) to rebuild.
