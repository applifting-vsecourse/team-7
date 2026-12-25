"""Monte Carlo comparison of two TrainLoop monetization variants.

A: sharing a dog through a public link is a Plus-only feature; shared pages keep the footer.
B: sharing is free for everyone and the shared page carries a "TrainLoop" footer
   that links to sign-up.

Every run draws all uncertain inputs from the distributions in PARAMS, then
simulates 24 months of a monthly cohort model for both variants with the same
draw, so A and B are compared fairly. The script writes vysledky.md and PNG
charts next to itself. The seed is fixed, so results are reproducible.

Run from this folder:
    python -m venv .venv
    .venv/Scripts/pip install -r requirements.txt   (macOS/Linux: .venv/bin/pip)
    .venv/Scripts/python simulace.py
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from scipy import optimize, stats  # noqa: E402

OUT_DIR = Path(__file__).resolve().parent
SEED = 20261225
RUNS = 10_000
MONTHS = 24

# Net revenue after 21 % VAT and Stripe (1.5 % + ~6 CZK per payment).
PRICE_MONTHLY, PRICE_YEARLY = 69, 490
NET_MONTHLY = PRICE_MONTHLY / 1.21 - (0.015 * PRICE_MONTHLY + 6)
NET_YEARLY = PRICE_YEARLY / 1.21 - (0.015 * PRICE_YEARLY + 6)

# Monthly operating cost of the full release by MAU (Docs/synteza_naklady_vynosy.md).
COST_MAU = np.array([300, 1_500, 3_000, 10_000, 50_000, 100_000])
COST_CZK = np.array([4_270, 7_630, 15_180, 33_000, 99_900, 165_200])

# Default categorical palette (dataviz reference), slots 1 and 2, light surface.
COLOR = {"A": "#257de0", "B": "#f47230"}
INK, INK_2, GRID, AXIS = "#191919", "#666666", "#e7e7e7", "#c2c2c2"


@dataclass(frozen=True)
class Param:
    key: str
    label: str
    kind: str  # "beta" (share between 0 and 1) or "lognormal" (positive count/factor)
    center: float  # mean for beta; ignored for lognormal (median = sqrt(p5 * p95))
    p5: float
    p95: float
    source: str


# Sources behind the input ranges: (what it supports, citation, URL or repo path).
SOURCES = [
    ("Podíl psovodů s 2+ psy, ČR: ~20 %",
     "STEM/MARK 2019, via Radio Prague International",
     "https://english.radio.cz/forty-percent-czech-households-include-dogs-8117553"),
    ("Podíl domácností s 2+ psy, Německo: 18 %",
     "Ohr, Renate: Heimtierstudie 2025, Göttingen (data IVH/ZZF 2024)",
     "https://www.zzf.de/fileadmin/ZZF/Dokumente/Heimtiermarkt/Heimtierstudie_2025_Ohr_final.pdf"),
    ("Podíl domácností s 2+ psy, USA: 31 %",
     "APPA 2024 Dog and Cat Report, via Pet Food Processing",
     "https://www.petfoodprocessing.net/articles/18448-pet-owners-solidify-bond-with-four-legged-companions"),
    ("Klienti trenérky s více psy: 40 %",
     "Rozhovor s trenérkou (tým 7)", "Docs/zjisteni_rozhovor.md (větev docs)"),
    ("Konverze freemium 2,1 %, roční retence měsíčních předplatných 8 %, 1. obnovení ročních 23–40 %",
     "RevenueCat: State of Subscription Apps 2026", "https://www.revenuecat.com/state-of-subscription-apps"),
    ("Roční retence měsíčních předplatných ve freemium: 17 %",
     "RevenueCat: State of Subscription Apps 2025",
     "https://www.revenuecat.com/pdf/state-of-subscription-apps-2025.pdf"),
    ("Registrace z patičky 0,5–3 %, z osobního doporučení 10–25 %",
     "Native Viral Loop: Viral Loop Metrics", "https://nativeviralloop.com/knowledge/viral-loop-metrics.html"),
    ("Tally: 40 % registrací z patičky „Made with Tally“",
     "SaaS Strats newsletter, 2026",
     "https://newsletter.saasstrats.com/p/the-powered-by-badge-that-grew-tally-to-2m-arr"),
    ("Ceny, náklady na uživatele, podíl ročních předplatných, klienti trenérů",
     "Náklady a výnosy podle fáze (tým 7)", "Docs/synteza_naklady_vynosy.md (větev docs)"),
]


PARAMS = [
    Param("organic", "Organické nové registrace za měsíc", "lognormal", 0, 60, 400,
          "300–3 000 MAU v 1. roce (syntéza)"),
    Param("p_multi", "Podíl uživatelů s 2+ psy", "beta", 0.30, 0.20, 0.42,
          "ČR 20 %, DE 18 %, US 31 %, klienti trenérky 40 %"),
    Param("conv_single", "Konverze na Plus, jeden pes", "beta", 0.015, 0.005, 0.03,
          "freemium D35 medián 2,1 % (RevenueCat 2026)"),
    Param("multi_lift", "Násobek konverze pro 2+ psy", "lognormal", 0, 2, 8, "odhad"),
    Param("workaround", "Podíl 2+ psů, kteří místo Plus založí druhý účet", "beta", 0.25, 0.10, 0.45,
          "odhad"),
    Param("share_intent", "Podíl uživatelů, kteří chtějí sdílet", "beta", 0.20, 0.10, 0.32,
          "12 % MAU jsou klienti trenérů (syntéza) + rodina"),
    Param("pay_for_share", "A: podíl sdílejících, kteří kvůli tomu zaplatí", "beta", 0.10, 0.03, 0.25,
          "odhad"),
    Param("leave_no_share", "A: podíl sdílejících bez Plus, kteří kvůli paywallu odejdou", "beta",
          0.20, 0.05, 0.40, "odhad; benchmark nenalezen"),
    Param("viewers", "Unikátní diváci jednoho sdíleného odkazu", "lognormal", 0, 1, 8,
          "trenér, rodina, cvičák"),
    Param("view_signup", "Podíl diváků, kteří se zaregistrují", "beta", 0.04, 0.01, 0.10,
          "patička 0,5–3 %, osobní doporučení 10–25 %"),
    Param("referrals", "Další doporučení na uživatele ze sdílení", "lognormal", 0, 0.05, 2,
          "trenér doporučí klientům"),
    Param("drop_first", "Odpad nových uživatelů v 1. měsíci", "beta", 0.60, 0.45, 0.75,
          "lean canvas: ≥ 40 % aktivních po 4 týdnech"),
    Param("churn_free", "Měsíční odchod aktivních uživatelů Zdarma", "beta", 0.10, 0.05, 0.18, "odhad"),
    Param("yearly_share", "Podíl ročních předplatných", "beta", 0.60, 0.45, 0.75, "syntéza"),
    Param("churn_monthly", "Měsíční odchod u měsíčního Plus", "beta", 0.15, 0.10, 0.22,
          "po roce zůstává 8–17 % (RevenueCat)"),
    Param("renew_yearly", "Prodloužení ročního Plus", "beta", 0.35, 0.22, 0.50,
          "1. obnovení 23–40 % (RevenueCat)"),
]


def fit_beta(mean: float, p5: float, p95: float) -> tuple[float, float]:
    """Beta(a, b) with the given mean whose 5–95 % interval is as wide as p95 - p5."""
    target = p95 - p5

    def width_gap(log_k: float) -> float:
        k = np.exp(log_k)
        dist = stats.beta(mean * k, (1 - mean) * k)
        return dist.ppf(0.95) - dist.ppf(0.05) - target

    # Lower bound keeps both shapes >= 1 (unimodal), where width falls monotonically with k.
    k_min = 1 / min(mean, 1 - mean)
    k = np.exp(optimize.brentq(width_gap, np.log(k_min), np.log(1e6)))
    return mean * k, (1 - mean) * k


def lognormal_from_range(p5: float, p95: float) -> tuple[float, float]:
    mu = (np.log(p5) + np.log(p95)) / 2
    sigma = (np.log(p95) - np.log(p5)) / (2 * stats.norm.ppf(0.95))
    return mu, sigma


def draw_params(rng: np.random.Generator) -> tuple[dict[str, np.ndarray], list[dict]]:
    draws, described = {}, []
    for p in PARAMS:
        if p.kind == "beta":
            a, b = fit_beta(p.center, p.p5, p.p95)
            draws[p.key] = rng.beta(a, b, RUNS)
            shape = f"Beta({a:.1f}; {b:.1f})"
            center = f"průměr {fmt_share(p.center)}"
        else:
            mu, sigma = lognormal_from_range(p.p5, p.p95)
            draws[p.key] = rng.lognormal(mu, sigma, RUNS)
            shape = f"Lognormal(μ={mu:.2f}; σ={sigma:.2f})"
            center = f"medián {fmt_num(np.exp(mu))}"
        lo, hi = np.percentile(draws[p.key], [5, 95])
        fmt = fmt_share if p.kind == "beta" else fmt_num
        described.append({"param": p, "shape": shape, "center": center,
                          "range": f"{fmt(lo)} – {fmt(hi)}"})
    return draws, described


def simulate(v: dict[str, np.ndarray], variant: str, loop_scale: float = 1.0) -> dict[str, np.ndarray]:
    """Monthly cohort model. Returns per-month arrays of shape (RUNS, MONTHS)."""
    free = np.zeros(RUNS)
    plus_monthly = np.zeros(RUNS)
    yearly_cohorts = np.zeros((RUNS, MONTHS))  # active yearly subs by purchase month
    viral_in = np.zeros(RUNS)
    out = {k: np.zeros((RUNS, MONTHS)) for k in ("new", "viral", "mau", "subs", "mrr", "profit")}

    conv_multi_base = np.minimum(v["conv_single"] * v["multi_lift"] * (1 - v["workaround"]), 1)
    # In A, people who want to share and are willing to pay for it convert on top.
    share_upsell = v["share_intent"] * v["pay_for_share"] if variant == "A" else 0
    # Only users who stay past the first month share, so cap per surviving sharer: this keeps
    # a scaled-up loop just below self-sustaining growth instead of exploding.
    loop_gain = np.minimum(v["viewers"] * v["view_signup"] * (1 + v["referrals"]) * loop_scale,
                           0.9 / (v["share_intent"] * (1 - v["drop_first"])))

    for t in range(MONTHS):
        new = v["organic"] + viral_in
        new_multi = new * v["p_multi"]
        new_single = new - new_multi
        plus_base = new_single * v["conv_single"] + new_multi * conv_multi_base
        plus_upsell = np.minimum(new * share_upsell, new - plus_base)
        plus_new = plus_base + plus_upsell
        free_new = (new - plus_new) * (1 - v["drop_first"])
        if variant == "A":  # some who want to share but won't pay give up on the app
            free_new = free_new * (1 - v["share_intent"] * v["leave_no_share"])

        free = free * (1 - v["churn_free"]) + free_new
        plus_monthly = plus_monthly * (1 - v["churn_monthly"]) + plus_new * (1 - v["yearly_share"])
        renewed = yearly_cohorts[:, t - 12] * v["renew_yearly"] if t >= 12 else 0
        if t >= 12:
            yearly_cohorts[:, t - 12] = 0
        yearly_cohorts[:, t] = plus_new * v["yearly_share"] + renewed
        plus_yearly = yearly_cohorts.sum(axis=1)

        mau = free + plus_monthly + plus_yearly
        mrr = plus_monthly * NET_MONTHLY + plus_yearly * NET_YEARLY / 12
        out["new"][:, t], out["viral"][:, t] = new, viral_in
        out["mau"][:, t], out["subs"][:, t] = mau, plus_monthly + plus_yearly
        out["mrr"][:, t] = mrr
        out["profit"][:, t] = mrr - np.interp(mau, COST_MAU, COST_CZK)

        if variant == "B":
            sharers = (free_new + plus_new) * v["share_intent"]
        else:  # only Plus can share; everyone who paid for sharing shares
            sharers = plus_base * v["share_intent"] + plus_upsell
        viral_in = sharers * loop_gain

    return out


# ---------- formatting ----------

def fmt_num(x: float) -> str:
    if abs(x) >= 1000:
        return f"{x:,.0f}".replace(",", " ")
    if abs(x) >= 10:
        return f"{x:.0f}"
    return f"{x:.2f}".rstrip("0").rstrip(".").replace(".", ",")


def fmt_share(x: float) -> str:
    pct = x * 100
    return (f"{pct:.1f}" if pct < 10 else f"{pct:.0f}").replace(".", ",") + " %"


def summary(x: np.ndarray) -> str:
    p5, p50, p95 = np.percentile(x, [5, 50, 95])
    return f"{fmt_num(p50)} ({fmt_num(p5)} – {fmt_num(p95)})"


# ---------- charts ----------

def style_axes(ax: plt.Axes) -> None:
    ax.grid(axis="y", color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for side in ("top", "right", "left"):
        ax.spines[side].set_visible(False)
    ax.spines["bottom"].set_color(AXIS)
    ax.tick_params(colors=INK_2, length=0)
    ax.yaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda y, _: fmt_num(y)))


def chart_outcomes(res: dict[str, dict], path: Path) -> None:
    """Histograms of the main outcomes after 24 months, A and B overlaid as outlines."""
    panels = [("Aktivní uživatelé po 24 měsících", lambda r: r["mau"][:, -1]),
              ("Příjem z Plus za 24 měsíců (Kč)", lambda r: r["mrr"].sum(axis=1))]
    fig, axes = plt.subplots(1, 2, figsize=(11, 4))
    for ax, (title, get) in zip(axes, panels):
        values = {v: get(res[v]) for v in ("A", "B")}
        hi = max(np.percentile(x, 98) for x in values.values())
        bins = np.linspace(0, hi, 50)
        for v, x in values.items():
            ax.hist(np.clip(x, 0, hi), bins=bins, histtype="step", linewidth=2, color=COLOR[v])
            ax.axvline(np.median(x), color=COLOR[v], linewidth=1, linestyle="--")
        ax.set_title(title, loc="left", color=INK, fontsize=11)
        ax.set_ylabel("Počet běhů", color=INK_2)
        style_axes(ax)
        ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: fmt_num(x)))
    handles = [plt.Line2D([], [], color=COLOR[v], linewidth=2) for v in ("A", "B")]
    fig.legend(handles, ["A: sdílení jen pro Plus (s patičkou)", "B: sdílení zdarma (s patičkou)"],
               loc="upper right", frameon=False, ncol=2, labelcolor=INK)
    fig.text(0.01, 0.01, f"Simulace Monte Carlo, {fmt_num(RUNS)} běhů. Čárkovaně medián."
             " Horní 2 % běhů jsou v posledním sloupci.", color=INK_2, fontsize=8)
    fig.tight_layout(rect=(0, 0.04, 1, 0.92))
    fig.savefig(path, dpi=150)
    plt.close(fig)


def chart_difference(delta: np.ndarray, path: Path) -> None:
    fig, ax = plt.subplots(figsize=(8, 3.8))
    lo, hi = np.percentile(delta, [1, 99])
    ax.hist(np.clip(delta, lo, hi), bins=60, range=(lo, max(hi, 0)), color=COLOR["B"],
            edgecolor="white", linewidth=0.5)
    ax.axvline(0, color=INK_2, linewidth=1)
    share = (delta > 0).mean()
    ax.set_title(f"Rozdíl příjmu z Plus za 24 měsíců, B − A (Kč). B vydělá víc v {fmt_share(share)} běhů.",
                 loc="left", color=INK, fontsize=11)
    ax.set_ylabel("Počet běhů", color=INK_2)
    style_axes(ax)
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: fmt_num(x)))
    fig.text(0.01, 0.01, "Simulovaná data. Krajní 1 % běhů na obou stranách je v okrajových sloupcích.",
             color=INK_2, fontsize=8)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    fig.savefig(path, dpi=150)
    plt.close(fig)


TORNADO_LOW, TORNADO_HIGH = "#84b9f3", "#1757ac"  # sequential blue: low vs high input value


def tornado_rows(draws: dict[str, np.ndarray], delta: np.ndarray) -> list[tuple[str, float, float]]:
    """Median of delta in the runs where each input is in its lowest vs highest 10 %."""
    rows = []
    for p in PARAMS:
        x = draws[p.key]
        lo_cut, hi_cut = np.percentile(x, [10, 90])
        rows.append((p.label, float(np.median(delta[x <= lo_cut])), float(np.median(delta[x >= hi_cut]))))
    return sorted(rows, key=lambda r: abs(r[2] - r[1]), reverse=True)


def chart_tornado(rows: list[tuple[str, float, float]], baseline: float, path: Path) -> None:
    rows = rows[::-1]  # widest bar on top
    fig, ax = plt.subplots(figsize=(10, 5.6))
    y = np.arange(len(rows))
    for i, (_, low, high) in enumerate(rows):
        ax.barh(i, low - baseline, left=baseline, height=0.6, color=TORNADO_LOW)
        ax.barh(i, high - baseline, left=baseline, height=0.6, color=TORNADO_HIGH)
    ax.axvline(baseline, color=INK_2, linewidth=1)
    ax.axvline(0, color=AXIS, linewidth=1, linestyle="--")
    ax.annotate("B = A", (0, len(rows) - 0.4), xytext=(-4, 0), textcoords="offset points",
                ha="right", color=INK_2, fontsize=8)
    ax.set_yticks(y, [r[0] for r in rows])
    ax.set_title("Tornádo: rozdíl příjmu z Plus za 24 měsíců, B − A (Kč)", loc="left", color=INK, fontsize=11)
    ax.grid(axis="x", color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for side in ("top", "right", "left", "bottom"):
        ax.spines[side].set_visible(False)
    ax.tick_params(colors=INK_2, length=0)
    ax.xaxis.set_major_formatter(matplotlib.ticker.FuncFormatter(lambda x, _: fmt_num(x)))
    handles = [plt.Rectangle((0, 0), 1, 1, color=c) for c in (TORNADO_LOW, TORNADO_HIGH)]
    ax.legend(handles, ["vstup v dolních 10 % hodnot", "vstup v horních 10 % hodnot"],
              frameon=False, loc="lower left", labelcolor=INK, fontsize=8)
    fig.text(0.01, 0.01, f"Simulovaná data. Plná svislá čára = medián rozdílu ({fmt_num(baseline)} Kč);"
             " sloupce = medián rozdílu v bězích, kde je vstup nízko / vysoko.", color=INK_2, fontsize=8)
    fig.tight_layout(rect=(0, 0.04, 1, 1))
    fig.savefig(path, dpi=150)
    plt.close(fig)


# ---------- report ----------

def median_revenue_gap(draws: dict[str, np.ndarray], loop_scale: float) -> float:
    # Revenue, not profit: with the cost table every extra free user costs more than Plus
    # brings on average, so no loop strength makes B win on profit.
    a = simulate(draws, "A", loop_scale)["mrr"].sum(axis=1)
    b = simulate(draws, "B", loop_scale)["mrr"].sum(axis=1)
    return float(np.median(b - a))


def viral_share(result: dict[str, np.ndarray]) -> np.ndarray:
    """Share of all new users over the horizon who came through a shared link."""
    return result["viral"].sum(axis=1) / result["new"].sum(axis=1)


def break_even_loop_scale(draws: dict[str, np.ndarray]) -> float | None:
    """How many times stronger the sharing loop must be for B to match A on Plus revenue."""
    lo, hi = 1.0, 200.0
    if median_revenue_gap(draws, lo) >= 0:
        return lo
    if median_revenue_gap(draws, hi) < 0:
        return None
    for _ in range(25):  # bisection on a log scale
        mid = np.sqrt(lo * hi)
        lo, hi = (mid, hi) if median_revenue_gap(draws, mid) < 0 else (lo, mid)
    return hi


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # Windows consoles default to a legacy code page
    rng = np.random.default_rng(SEED)
    draws, described = draw_params(rng)
    res = {variant: simulate(draws, variant) for variant in ("A", "B")}

    revenue = {v: res[v]["mrr"].sum(axis=1) for v in res}
    profit = {v: res[v]["profit"].sum(axis=1) for v in res}
    delta_revenue = revenue["B"] - revenue["A"]
    delta_profit = profit["B"] - profit["A"]

    tornado = tornado_rows(draws, delta_revenue)

    chart_outcomes(res, OUT_DIR / "vysledky.png")
    chart_difference(delta_revenue, OUT_DIR / "rozdil.png")
    chart_tornado(tornado, float(np.median(delta_revenue)), OUT_DIR / "tornado.png")
    loop_scale = break_even_loop_scale(draws)

    lines = [
        "# Výsledky simulace monetizace",
        "",
        f"Vygenerováno skriptem `simulace.py` (seed {SEED}, {fmt_num(RUNS)} běhů, {MONTHS} měsíců).",
        "Hodnoty: medián (5–95 % běhů). Příjem = čistý příjem z Plus po DPH a poplatcích;"
        " výsledek = příjem z Plus minus provozní náklady podle MAU (bez trenérů, škol a reklam).",
        "",
        "## Vstupy",
        "",
        "| Vstup | Rozdělení | Střed | Vylosovaný rozsah 5–95 % | Podklad |",
        "|---|---|---|---|---|",
    ]
    for d in described:
        p = d["param"]
        lines.append(f"| {p.label} | {d['shape']} | {d['center']} | {d['range']} | {p.source} |")

    rows = [
        ("MAU po 12 měsících", lambda r: r["mau"][:, 11]),
        ("MAU po 24 měsících", lambda r: r["mau"][:, -1]),
        ("Předplatitelé Plus po 24 měsících", lambda r: r["subs"][:, -1]),
        ("Měsíční příjem z Plus v 24. měsíci (Kč)", lambda r: r["mrr"][:, -1]),
        ("Uživatelé ze sdílení za 24 měsíců", lambda r: r["viral"].sum(axis=1)),
        ("Příjem z Plus za 24 měsíců (Kč)", lambda r: r["mrr"].sum(axis=1)),
        ("Výsledek za 24 měsíců (Kč)", lambda r: r["profit"].sum(axis=1)),
    ]
    lines += ["", "## Výsledky", "", "| Ukazatel | A: sdílení jen pro Plus (s patičkou) | B: sdílení zdarma (s patičkou) |",
              "|---|---|---|"]
    for label, get in rows:
        lines.append(f"| {label} | {summary(get(res['A']))} | {summary(get(res['B']))} |")

    mau_gain = res["B"]["mau"][:, -1] / res["A"]["mau"][:, -1] - 1
    lines += [
        "",
        "## Srovnání B − A",
        "",
        f"- B má víc příjmu z Plus v **{fmt_share((delta_revenue > 0).mean())}** běhů;"
        f" rozdíl {summary(delta_revenue)} Kč za 24 měsíců.",
        f"- B má lepší výsledek (příjem − náklady) v **{fmt_share((delta_profit > 0).mean())}** běhů;"
        f" rozdíl {summary(delta_profit)} Kč.",
        f"- Rozdíl MAU po 24 měsících, B oproti A: {summary(mau_gain * 100)} %.",
        f"- Podíl nových uživatelů, kteří v B přišli přes sdílený odkaz: {summary(viral_share(res['B']) * 100)} %.",
        (f"- Aby se B v mediánu vyrovnalo A v příjmu z Plus, muselo by šíření být **{fmt_num(loop_scale)}×** silnější"
         f" (v B by pak přes sdílení přišlo {fmt_num(np.median(viral_share(simulate(draws, 'B', loop_scale))) * 100)} %"
         " nových uživatelů)."
         if loop_scale is not None else "- B se A v příjmu z Plus nevyrovná ani při 200× silnějším šíření."),
        "- Ve výsledku (příjem − náklady) B nevyrovná A při žádné síle šíření: podle nákladové tabulky"
        " stojí aktivní uživatel víc, než v průměru přinese samotné Plus. Bez dalších příjmů"
        " (trenéři, školy, reklamy) je každý další uživatel Zdarma ztráta.",
        "",
        "## Co nejvíc rozhoduje",
        "",
        "Tornádo: medián rozdílu příjmu z Plus za 24 měsíců (B − A, Kč) v bězích, kde je vstup"
        f" v dolních / horních 10 % svých hodnot. Celkový medián rozdílu: {fmt_num(np.median(delta_revenue))} Kč.",
        "",
        "| Vstup | Vstup nízko | Vstup vysoko | Rozpětí |",
        "|---|---|---|---|",
    ]
    for label, low, high in tornado:
        lines.append(f"| {label} | {fmt_num(low)} | {fmt_num(high)} | {fmt_num(abs(high - low))} |")
    lines += [
        "",
        "## Zdroje",
        "",
        *[f"- {what}: {cite}, {url}" for what, cite, url in SOURCES],
        "",
        "## Grafy",
        "",
        "![Histogramy výsledků](vysledky.png)",
        "",
        "![Rozdíl příjmu B − A](rozdil.png)",
        "",
        "![Tornádo](tornado.png)",
        "",
    ]
    (OUT_DIR / "vysledky.md").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
