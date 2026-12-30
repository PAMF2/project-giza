"""Random search, cross-entropy search and a diffusion model on the same layout problem. See PROTOCOL.md.

Usage: python search.py train   (scores the 20,000 training layouts)
       python search.py run     (the three methods, 8 cases, 3 seeds)
       python search.py more    (not in the plan: other requests to the model, and the best layouts)
"""
import json, math, os, sys
from multiprocessing import Pool

import numpy as np

import layout as L

BUDGET, SEEDS, TRAIN = 400, 3, 5000
STEPS = 100


def random_layouts(rng, k, count):
    out = []
    while len(out) < count:
        bays = np.sort(rng.uniform(L.APART, L.LENGTH - L.APART, k))
        if L.valid(bays.tolist()):
            out.append(bays)
    return np.array(out)


def scores(pool, layouts, rule):
    return np.array(pool.map(L.job, [(b.tolist(), rule) for b in layouts], 16))


def random_search(pool, rng, k, rule):
    lay = random_layouts(rng, k, BUDGET)
    return lay, scores(pool, lay, rule)


def cross_entropy(pool, rng, k, rule):
    lay = random_layouts(rng, k, 50)
    got = scores(pool, lay, rule)
    all_lay, all_got = [lay], [got]
    for _ in range(BUDGET // 50 - 1):
        best = lay[np.argsort(-got)[:10]]
        mean, spread = best.mean(0), np.maximum(best.std(0), 5.0)
        lay = []
        while len(lay) < 50:
            bays = np.sort(rng.normal(mean, spread))
            if L.valid(bays.tolist()):
                lay.append(bays)
        lay = np.array(lay)
        got = scores(pool, lay, rule)
        all_lay.append(lay); all_got.append(got)
    return np.concatenate(all_lay), np.concatenate(all_got)


def schedule():
    import torch
    t = torch.linspace(0, 1, STEPS + 1)
    bar = torch.cos((t + 0.008) / 1.008 * math.pi / 2) ** 2
    beta = (1 - bar[1:] / bar[:-1]).clamp(max=0.999)
    return beta, torch.cumprod(1 - beta, 0)


def network(k):
    import torch.nn as nn
    return nn.Sequential(nn.Linear(k + 4, 128), nn.SiLU(), nn.Linear(128, 128), nn.SiLU(), nn.Linear(128, 128), nn.SiLU(), nn.Linear(128, k))


def feed(net, x, t, rule, target, keep):
    """Noise predicted for layouts x at step t. rule: 0 or 1. target: score over 55. keep: 0 hides the target."""
    import torch
    return net(torch.cat([x, (t.float() / STEPS)[:, None], rule[:, None], (target * keep)[:, None], keep[:, None]], 1))


def train_model(k, lay, rule, got, seed):
    import torch
    torch.manual_seed(seed)
    beta, bar = schedule()
    net = network(k)
    opt = torch.optim.Adam(net.parameters(), 1e-3)
    x0 = torch.tensor(lay / L.LENGTH * 2 - 1, dtype=torch.float32)
    r, s = torch.tensor(rule, dtype=torch.float32), torch.tensor(got / 55, dtype=torch.float32)
    for _ in range(4000):
        i = torch.randint(0, len(x0), (256,))
        t = torch.randint(0, STEPS, (256,))
        noise = torch.randn(256, k)
        keep = (torch.rand(256) > 0.1).float()
        noisy = bar[t].sqrt()[:, None] * x0[i] + (1 - bar[t]).sqrt()[:, None] * noise
        loss = ((feed(net, noisy, t, r[i], s[i], keep) - noise) ** 2).mean()
        opt.zero_grad(); loss.backward(); opt.step()
    return net


def sample_model(net, k, rule, count, seed, target=1.0, guide=2.0):
    """Layouts asked to score `target` x 55, with classifier-free guidance."""
    import torch
    gen = torch.Generator().manual_seed(seed)
    beta, bar = schedule()
    x = torch.randn(count, k, generator=gen)
    r, s, one, zero = torch.full((count,), float(rule)), torch.full((count,), target), torch.ones(count), torch.zeros(count)
    with torch.no_grad():
        for i in reversed(range(STEPS)):
            t = torch.full((count,), i)
            eps = (1 + guide) * feed(net, x, t, r, s, one) - guide * feed(net, x, t, r, s, zero)
            prev = bar[i - 1] if i else torch.tensor(1.0)
            clean = ((x - (1 - bar[i]).sqrt() * eps) / bar[i].sqrt()).clamp(-1, 1)
            mean = (prev.sqrt() * beta[i] / (1 - bar[i])) * clean + ((1 - beta[i]).sqrt() * (1 - prev) / (1 - bar[i])) * x
            x = mean + ((beta[i] * (1 - prev) / (1 - bar[i])).sqrt() * torch.randn(count, k, generator=gen) if i else 0)
    return np.sort((x.numpy() + 1) / 2 * L.LENGTH, 1)


def training_set(pool):
    out = {}
    for k in (3, 4, 5, 6):
        rng = np.random.default_rng(100 + k)
        lay = random_layouts(rng, k, TRAIN)
        rule = np.arange(TRAIN) % 2
        got = np.zeros(TRAIN)
        for j in (0, 1):
            got[rule == j] = scores(pool, lay[rule == j], L.RULES[j])
        out[k] = (lay, rule, got)
        print("training layouts scored, K = %d: mean %.1f, best %d and %d" % (k, got.mean(), got[rule == 0].max(), got[rule == 1].max()), flush=True)
    np.savez_compressed(os.path.join(L.HERE, "training%s.npz" % L.TAG), **{"%s%d" % (n, k): v for k, t in out.items() for n, v in zip(("lay", "rule", "got"), t)})


def run(pool):
    data = np.load(os.path.join(L.HERE, "training%s.npz" % L.TAG))
    out = os.path.join(L.HERE, "results%s.json" % L.TAG)
    rows = json.load(open(out)) if L.TAG and os.path.exists(out) else []  # a stopped second-round run resumes
    for k in (3, 4, 5, 6):
        lay, rule, got = data["lay%d" % k], data["rule%d" % k], data["got%d" % k]
        if all(any(r["bays"] == k and r["rule"] == name for r in rows) for name in L.RULES):
            continue
        nets = [train_model(k, lay, rule, got, seed) for seed in range(SEEDS)]
        for j, name in enumerate(L.RULES):
            if any(r["bays"] == k and r["rule"] == name for r in rows):
                continue
            row = {"bays": k, "rule": name, "equal spacing": int(L.score(L.equal(k), name)), "best in the training set": int(got[rule == j].max()),
                   "random": [], "cross-entropy": [], "diffusion": [], "diffusion, mean of samples": [], "random, mean": [], "diffusion, share valid": []}
            for seed in range(SEEDS):
                rng = np.random.default_rng(1000 * k + 10 * j + seed)
                _, a = random_search(pool, rng, k, name)
                _, b = cross_entropy(pool, rng, k, name)
                c = scores(pool, sample_model(nets[seed], k, j, BUDGET, seed, got[rule == j].max() / 55, 0.5 if L.TAG else 2.0) if L.TAG else sample_model(nets[seed], k, j, BUDGET, seed), name)
                row["random"].append(int(a.max())); row["cross-entropy"].append(int(b.max())); row["diffusion"].append(int(c.max()))
                row["diffusion, mean of samples"].append(float(c.mean())); row["random, mean"].append(float(a.mean())); row["diffusion, share valid"].append(float((c > 0).mean()))
            rows.append(row)
            print(json.dumps(row), flush=True)
            json.dump(rows, open(out, "w"), indent=1)


def fresh(item):
    """Loads delivered by a layout in 23 runs that no search saw: 20 new seeds of varied travel times and 3 other closures."""
    import bisect
    bays, rule = item
    middle = bisect.bisect_right(bays, L.LENGTH / 2)
    runs = [dict(vary_move=0.1, seed=s) for s in range(11, 31)] + [dict(closures=((middle, m, 15),)) for m in (60, 240, 360)]
    return [L.delivered(bays, rule, **r) for r in runs]


def more(pool):
    """Not in the plan. Asks the model for the best score of its training set, and with weaker guidance. Keeps the best layouts."""
    data = np.load(os.path.join(L.HERE, "training.npz"))
    rows = []
    for k in (3, 4, 5, 6):
        lay, rule, got = data["lay%d" % k], data["rule%d" % k], data["got%d" % k]
        nets = [train_model(k, lay, rule, got, seed) for seed in range(SEEDS)]
        for j, name in enumerate(L.RULES):
            top = got[rule == j].max()
            row = {"bays": k, "rule": name, "equal spacing": int(L.score(L.equal(k), name)), "best in the training set": int(top)}
            best = {"training set": (int(top), lay[rule == j][got[rule == j].argmax()])}
            for label, target, guide in (("asked for the best seen, guidance 2", top / 55, 2.0), ("asked for the best seen, guidance 0.5", top / 55, 0.5), ("asked for 55, guidance 0.5", 1.0, 0.5)):
                got_best, means, ok = [], [], []
                for seed in range(SEEDS):
                    cand = sample_model(nets[seed], k, j, BUDGET, seed, target, guide)
                    c = scores(pool, cand, name)
                    got_best.append(int(c.max())); means.append(float(c.mean())); ok.append(float((c > 0).mean()))
                    if c.max() > best.get("diffusion", (-1,))[0]:
                        best["diffusion"] = (int(c.max()), cand[c.argmax()])
                row[label] = {"best": got_best, "mean": means, "share valid": ok}
            for seed in range(SEEDS):
                rng = np.random.default_rng(1000 * k + 10 * j + seed)
                for label, (cand, c) in (("random", random_search(pool, rng, k, name)), ("cross-entropy", cross_entropy(pool, rng, k, name))):
                    if c.max() > best.get(label, (-1,))[0]:
                        best[label] = (int(c.max()), cand[c.argmax()])
            best["equal spacing"] = (row["equal spacing"], np.array(L.equal(k)))
            labels = list(best)
            unseen = pool.map(fresh, [(best[label][1].tolist(), name) for label in labels])
            row["best layouts"] = {label: {"score": best[label][0], "bays at m": np.round(best[label][1].astype(float), 1).tolist(),
                                           "fresh runs, mean": float(np.mean(u)), "fresh runs, fewest": int(min(u))} for label, u in zip(labels, unseen)}
            rows.append(row)
            print(json.dumps(row), flush=True)
    json.dump(rows, open(os.path.join(L.HERE, "more.json"), "w"), indent=1)


if __name__ == "__main__":
    with Pool(4) as pool:
        {"train": training_set, "run": run, "more": more}[sys.argv[1]](pool)
