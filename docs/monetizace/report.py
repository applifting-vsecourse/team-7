"""Build a short PDF report (report-monetizace.pdf) from the simulation.

Runs simulace.main() first so the charts and numbers come from the same run.
    .venv/Scripts/python report.py
"""

from __future__ import annotations

import os

import matplotlib
import numpy as np
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (Image, KeepTogether, ListFlowable, ListItem, PageBreak, Paragraph,
                                SimpleDocTemplate, Spacer, Table, TableStyle)

import simulace as sim

FONT_DIR = os.path.join(os.path.dirname(matplotlib.__file__), "mpl-data", "fonts", "ttf")
pdfmetrics.registerFont(TTFont("DejaVu", os.path.join(FONT_DIR, "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("DejaVu-Bold", os.path.join(FONT_DIR, "DejaVuSans-Bold.ttf")))
pdfmetrics.registerFontFamily("DejaVu", normal="DejaVu", bold="DejaVu-Bold",
                               italic="DejaVu", boldItalic="DejaVu-Bold")

INK, INK_2, RULE = colors.HexColor(sim.INK), colors.HexColor(sim.INK_2), colors.HexColor(sim.GRID)
PAGE_W = A4[0] - 36 * mm

STYLE = {
    "title": ParagraphStyle("title", fontName="DejaVu-Bold", fontSize=17, leading=21, textColor=INK),
    "sub": ParagraphStyle("sub", fontName="DejaVu", fontSize=9, leading=12, textColor=INK_2),
    "h": ParagraphStyle("h", fontName="DejaVu-Bold", fontSize=11.5, leading=15, textColor=INK,
                        spaceBefore=8, spaceAfter=3),
    "p": ParagraphStyle("p", fontName="DejaVu", fontSize=9.5, leading=13.5, textColor=INK,
                        alignment=TA_LEFT),
    "cap": ParagraphStyle("cap", fontName="DejaVu", fontSize=8, leading=11, textColor=INK_2),
    "src": ParagraphStyle("src", fontName="DejaVu", fontSize=7.5, leading=10, textColor=INK,
                         spaceAfter=2),
    "cell": ParagraphStyle("cell", fontName="DejaVu", fontSize=9, leading=12, textColor=INK),
    "cellb": ParagraphStyle("cellb", fontName="DejaVu-Bold", fontSize=9, leading=12, textColor=INK),
}


def bullets(items: list[str]) -> ListFlowable:
    return ListFlowable([ListItem(Paragraph(t, STYLE["p"]), leftIndent=10) for t in items],
                        bulletType="bullet", bulletFontName="DejaVu", bulletFontSize=8, leftIndent=10)


def chart(name: str, width: float = PAGE_W) -> Image:
    path = sim.OUT_DIR / name
    img = Image(str(path))
    img.drawHeight = width * img.imageHeight / img.imageWidth
    img.drawWidth = width
    return img


def grid_table(data: list[list[str]], widths: list[float]) -> Table:
    rows = [[Paragraph(c, STYLE["cellb" if r == 0 else "cell"]) for c in row] for r, row in enumerate(data)]
    table = Table(rows, colWidths=[PAGE_W * w for w in widths])
    table.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK_2),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, RULE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    return table


def plan_table() -> Table:
    return grid_table([
        ["", "Zdarma", "Plus"],
        ["Cena", "0 Kč", "69 Kč/měs. nebo 490 Kč/rok, 14 dní zdarma"],
        ["Psi", "1 aktivní pes", "až 5 psů"],
        ["Rozpracované cíle", "2", "bez limitu"],
        ["Plán, kalendář, záznamy, historie", "ano", "ano"],
        ["Videa ke cvičením", "ne", "ano"],
        ["Týdenní trendy (spokojenost, úspěšnost)", "ne", "ano"],
        ["Sdílení psa odkazem", "dnes ano, v A ne", "ano"],
    ], [0.42, 0.2, 0.38])


def med(x: np.ndarray) -> str:
    return sim.fmt_num(round(float(np.median(x))))


def main() -> None:
    sim.main()  # regenerates charts and vysledky.md

    rng = np.random.default_rng(sim.SEED)
    draws, _ = sim.draw_params(rng)
    res = {v: sim.simulate(draws, v) for v in ("A", "B")}
    revenue = {v: res[v]["mrr"].sum(axis=1) for v in res}
    b_wins = float((revenue["B"] > revenue["A"]).mean())
    viral_now = float(np.median(sim.viral_share(res["B"])))
    scale = sim.break_even_loop_scale(draws)
    viral_needed = float(np.median(sim.viral_share(sim.simulate(draws, "B", scale)))) if scale else None
    ratio = float(np.median(revenue["A"]) / np.median(revenue["B"]))

    rows = [
        ("Aktivní uživatelé po 24 měsících", lambda r: r["mau"][:, -1]),
        ("Předplatitelé Plus po 24 měsících", lambda r: r["subs"][:, -1]),
        ("Uživatelé přes sdílený odkaz (24 měs.)", lambda r: r["viral"].sum(axis=1)),
        ("Měsíční příjem z Plus ve 24. měsíci", lambda r: r["mrr"][:, -1]),
        ("Příjem z Plus za 24 měsíců", lambda r: r["mrr"].sum(axis=1)),
    ]
    table_data = [[Paragraph("", STYLE["cellb"]),
                   Paragraph("A: sdílení jen pro Plus", STYLE["cellb"]),
                   Paragraph("B: sdílení zdarma", STYLE["cellb"])]]
    for label, get in rows:
        unit = " Kč" if "příjem" in label.lower() else ""
        table_data.append([Paragraph(label, STYLE["cell"]),
                           Paragraph(med(get(res["A"])) + unit, STYLE["cell"]),
                           Paragraph(med(get(res["B"])) + unit, STYLE["cell"])])
    table = Table(table_data, colWidths=[PAGE_W * 0.46, PAGE_W * 0.27, PAGE_W * 0.27])
    table.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK_2),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, RULE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))

    needed = (f"až kdyby přes sdílený odkaz přišlo zhruba <b>{sim.fmt_share(viral_needed)}</b> nových uživatelů"
              if viral_needed is not None else "ani při mnohonásobně silnějším šíření")
    story = [
        Paragraph("Sdílení psa: zdarma, nebo jen pro Plus?", STYLE["title"]),
        Spacer(1, 3),
        Paragraph(f"TrainLoop · tým 7 · simulace Monte Carlo, {sim.fmt_num(sim.RUNS)} běhů, "
                  f"{sim.MONTHS} měsíců · prosinec 2026", STYLE["sub"]),
        Spacer(1, 6),
        Paragraph("Co obsahuje Zdarma a Plus", STYLE["h"]),
        plan_table(),
        Paragraph("Podle aplikace (subscription.constants.ts) a zadání #112 / #113.", STYLE["cap"]),
        Paragraph("Otázka", STYLE["h"]),
        Paragraph("Má být sdílení psa přes odkaz jen pro Plus (A), nebo zdarma pro všechny (B)? "
                  "Sdílená stránka má v obou variantách patičku „Vytvořeno v TrainLoop“ s odkazem "
                  "na registraci, v A ale sdílí jen předplatitelé.", STYLE["p"]),
        Paragraph("Závěr", STYLE["h"]),
        bullets([
            f"<b>A vydělá na Plus zhruba {f'{ratio:.1f}'.replace('.', ',')}× víc než B</b>; B vychází lépe jen v "
            f"{sim.fmt_share(b_wins)} běhů.",
            f"Patička v B přivede asi {sim.fmt_share(viral_now)} nových uživatelů. "
            f"B by se A vyrovnalo {needed}.",
            "Výsledek rozhoduje hlavně to, <b>kolik lidí by si Plus koupilo kvůli sdílení</b>. "
            "To je zatím odhad (10 % z těch, kdo chtějí sdílet), a proto ho doporučujeme ověřit "
            "testem tlačítka „Sdílet (Plus)“ dřív, než sdílení zamkneme.",
        ]),
        Spacer(1, 8),
        table,
        Paragraph("Mediány z 10 000 běhů. Příjem je čistý, po DPH a poplatcích platební brány.", STYLE["cap"]),
        Spacer(1, 4),
        chart("vysledky.png", PAGE_W * 0.92),
        Paragraph("Histogramy výsledků z 10 000 běhů: jak často vyšel jaký počet uživatelů a příjem.",
                  STYLE["cap"]),
        PageBreak(),
        Paragraph("O kolik B vydělá méně", STYLE["h"]),
        chart("rozdil.png", PAGE_W * 0.85),
        Paragraph("Rozdíl příjmu z Plus mezi B a A v každém běhu. Vlevo od nuly vydělá víc A.", STYLE["cap"]),
        Paragraph("Co výsledek nejvíc ovlivňuje", STYLE["h"]),
        chart("tornado.png", PAGE_W * 0.95),
        Paragraph("Delší sloupec = vstup víc mění rozdíl mezi B a A. Organické registrace jen zvětšují "
                  "celý trh, takže zvětšují i rozdíl, ale pořadí variant nemění.", STYLE["cap"]),
        KeepTogether([
            Paragraph("Předpoklady a omezení", STYLE["h"]),
            bullets([
                "Vstupy jsou odhady z průzkumů a benchmarků (podíl psovodů s více psy, konverze "
                "freemium aplikací, odchody předplatitelů); u každého počítáme s rozsahem, ne jedním číslem.",
                "Na Plus se přechází jen kolem zkušební doby; nepřímé registrace z patičky "
                "(vyhledání, doporučení ústně) model nepočítá.",
                "V A část lidí, kteří chtějí sdílet a nezaplatí, kvůli paywallu odejde (odhad 20 %, "
                "rozsah 5–40 %). Proto má B o něco víc aktivních uživatelů, i když vydělá méně.",
                "Bez příjmů od trenérů, škol a z reklam stojí každý uživatel Zdarma víc, než v průměru "
                "přinese Plus. Samotný růst počtu uživatelů proto výsledek nezlepší.",
                "Vstupy a podrobné výsledky: docs/monetizace/vysledky.md, model: simulace.py.",
            ]),
        ]),
        PageBreak(),
        Paragraph("Zdroje", STYLE["h"]),
        *[Paragraph(f"<b>{what}</b> · {cite} · "
                    + (f'<link href="{url}" color="#257de0">{url}</link>' if url.startswith("http") else url),
                    STYLE["src"]) for what, cite, url in sim.SOURCES],
    ]

    doc = SimpleDocTemplate(str(sim.OUT_DIR / "report-monetizace.pdf"), pagesize=A4,
                            leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm,
                            bottomMargin=14 * mm, title="Sdílení psa: zdarma, nebo jen pro Plus?",
                            author="TrainLoop, tým 7")
    doc.build(story)
    print("report-monetizace.pdf written")


if __name__ == "__main__":
    main()
