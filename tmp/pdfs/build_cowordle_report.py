from __future__ import annotations

import html
import os
import re
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.fonts import addMapping
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    CondPageBreak,
    HRFlowable,
    Image,
    ListFlowable,
    ListItem,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Frame,
    KeepTogether,
)
from reportlab.platypus.tableofcontents import TableOfContents


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "COWORDLE-DETAYLI-WEBSITE-AUDIT-RAPORU.md"
OUTPUT = ROOT / "output" / "pdf" / "CoWordle-Detayli-Website-Audit-Raporu.pdf"

PAGE_W, PAGE_H = A4
LEFT = 17 * mm
RIGHT = 17 * mm
TOP = 19 * mm
BOTTOM = 18 * mm
CONTENT_W = PAGE_W - LEFT - RIGHT

GREEN = colors.HexColor("#16A34A")
GREEN_DARK = colors.HexColor("#116B34")
GREEN_SOFT = colors.HexColor("#ECFDF3")
NAVY = colors.HexColor("#172033")
INK = colors.HexColor("#1F2937")
MUTED = colors.HexColor("#667085")
LINE = colors.HexColor("#D0D5DD")
SOFT = colors.HexColor("#F7F8FA")
WHITE = colors.white


def register_fonts() -> None:
    candidates = [
        (
            Path(r"C:\Windows\Fonts\segoeui.ttf"),
            Path(r"C:\Windows\Fonts\segoeuib.ttf"),
            Path(r"C:\Windows\Fonts\segoeuii.ttf"),
            Path(r"C:\Windows\Fonts\segoeuiz.ttf"),
        ),
        (
            Path(r"C:\Windows\Fonts\arial.ttf"),
            Path(r"C:\Windows\Fonts\arialbd.ttf"),
            Path(r"C:\Windows\Fonts\ariali.ttf"),
            Path(r"C:\Windows\Fonts\arialbi.ttf"),
        ),
    ]
    for regular, bold, italic, bold_italic in candidates:
        if all(p.exists() for p in (regular, bold, italic, bold_italic)):
            pdfmetrics.registerFont(TTFont("AuditSans", str(regular)))
            pdfmetrics.registerFont(TTFont("AuditSans-Bold", str(bold)))
            pdfmetrics.registerFont(TTFont("AuditSans-Italic", str(italic)))
            pdfmetrics.registerFont(TTFont("AuditSans-BoldItalic", str(bold_italic)))
            addMapping("AuditSans", 0, 0, "AuditSans")
            addMapping("AuditSans", 1, 0, "AuditSans-Bold")
            addMapping("AuditSans", 0, 1, "AuditSans-Italic")
            addMapping("AuditSans", 1, 1, "AuditSans-BoldItalic")
            mono_candidates = [
                Path(r"C:\Windows\Fonts\consola.ttf"),
                regular,
            ]
            mono_font = next((font for font in mono_candidates if font.exists()), None)
            if mono_font is None:
                raise RuntimeError("Turkish-compatible monospace font not found")
            pdfmetrics.registerFont(TTFont("AuditMono", str(mono_font)))
            return
    raise RuntimeError("Turkish-compatible system font not found")


def normalize_text(text: str) -> str:
    replacements = {
        "\u2010": "-",
        "\u2011": "-",
        "\u2012": "-",
        "\u2013": "-",
        "\u2014": "-",
        "\u2212": "-",
        "→": "->",
        "←": "<-",
        "≤": "<=",
        "≥": ">=",
    }
    for source, target in replacements.items():
        text = text.replace(source, target)
    return text


def inline_markup(text: str) -> str:
    text = normalize_text(text)
    placeholders: list[str] = []

    def stash(value: str) -> str:
        placeholders.append(value)
        return f"@@PLACEHOLDER{len(placeholders) - 1}@@"

    def link_repl(match: re.Match[str]) -> str:
        label, url = match.group(1), match.group(2)
        label = html.escape(normalize_text(label))
        url = html.escape(url, quote=True)
        return stash(f'<a href="{url}" color="#116B34"><u>{label}</u></a>')

    text = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", link_repl, text)
    text = re.sub(
        r"<((?:https?://)[^>]+)>",
        lambda m: stash(
            f'<a href="{html.escape(m.group(1), quote=True)}" color="#116B34"><u>{html.escape(m.group(1))}</u></a>'
        ),
        text,
    )
    text = re.sub(
        r"`([^`]+)`",
        lambda m: stash(
            f'<font name="AuditMono" color="#344054">{html.escape(normalize_text(m.group(1)))}</font>'
        ),
        text,
    )
    text = html.escape(text, quote=False)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<i>\1</i>", text)
    for index, value in enumerate(placeholders):
        text = text.replace(f"@@PLACEHOLDER{index}@@", value)
    return text


def make_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="AuditBody",
            fontName="AuditSans",
            fontSize=9.35,
            leading=13.25,
            textColor=INK,
            spaceAfter=5.2,
            allowWidows=0,
            allowOrphans=0,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditSmall",
            parent=styles["AuditBody"],
            fontSize=7.5,
            leading=10,
            textColor=MUTED,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditH1",
            fontName="AuditSans-Bold",
            fontSize=24,
            leading=28,
            textColor=NAVY,
            spaceAfter=10,
            keepWithNext=True,
        )
    )
    styles.add(
        ParagraphStyle(
            name="CoverTitle",
            parent=styles["AuditH1"],
            fontSize=24,
            leading=28,
            spaceAfter=10,
        )
    )
    styles.add(
        ParagraphStyle(
            name="TOCTitle",
            parent=styles["AuditH1"],
            fontSize=22,
            leading=26,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditH2",
            fontName="AuditSans-Bold",
            fontSize=16,
            leading=20,
            textColor=NAVY,
            spaceBefore=12,
            spaceAfter=7,
            keepWithNext=True,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditH3",
            fontName="AuditSans-Bold",
            fontSize=11.8,
            leading=15,
            textColor=GREEN_DARK,
            spaceBefore=8,
            spaceAfter=4,
            keepWithNext=True,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditH4",
            fontName="AuditSans-Bold",
            fontSize=10.2,
            leading=13,
            textColor=INK,
            spaceBefore=6,
            spaceAfter=3,
            keepWithNext=True,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditQuote",
            parent=styles["AuditBody"],
            leftIndent=10,
            rightIndent=8,
            borderColor=GREEN,
            borderWidth=0,
            borderPadding=7,
            backColor=GREEN_SOFT,
            textColor=INK,
            spaceBefore=4,
            spaceAfter=7,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditCode",
            fontName="AuditMono",
            fontSize=7.3,
            leading=9.6,
            textColor=colors.HexColor("#E5E7EB"),
            backColor=colors.HexColor("#111827"),
            borderPadding=8,
            spaceBefore=4,
            spaceAfter=7,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditTable",
            fontName="AuditSans",
            fontSize=7.1,
            leading=9.2,
            textColor=INK,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditTableHead",
            fontName="AuditSans-Bold",
            fontSize=7.2,
            leading=9.3,
            textColor=WHITE,
        )
    )
    styles.add(
        ParagraphStyle(
            name="AuditTOC",
            fontName="AuditSans",
            fontSize=9,
            leading=12,
            leftIndent=12,
            firstLineIndent=-6,
            textColor=INK,
        )
    )
    return styles


class AuditDocTemplate(BaseDocTemplate):
    def __init__(self, filename: str, **kwargs):
        super().__init__(filename, **kwargs)
        frame = Frame(
            LEFT,
            BOTTOM,
            CONTENT_W,
            PAGE_H - TOP - BOTTOM,
            leftPadding=0,
            rightPadding=0,
            topPadding=0,
            bottomPadding=0,
            id="normal",
        )
        self.addPageTemplates(PageTemplate(id="audit", frames=[frame], onPage=self.draw_page))

    def draw_page(self, canvas, doc):
        page = canvas.getPageNumber()
        canvas.saveState()
        if page > 1:
            canvas.setStrokeColor(LINE)
            canvas.setLineWidth(0.5)
            canvas.line(LEFT, PAGE_H - 12.5 * mm, PAGE_W - RIGHT, PAGE_H - 12.5 * mm)
            canvas.setFont("AuditSans-Bold", 7.5)
            canvas.setFillColor(GREEN_DARK)
            canvas.drawString(LEFT, PAGE_H - 10 * mm, "CoWordle Website Audit")
            canvas.setFont("AuditSans", 7.2)
            canvas.setFillColor(MUTED)
            canvas.drawRightString(PAGE_W - RIGHT, PAGE_H - 10 * mm, "16 Ağustos 2026")
        canvas.setStrokeColor(LINE)
        canvas.line(LEFT, 11.5 * mm, PAGE_W - RIGHT, 11.5 * mm)
        canvas.setFont("AuditSans", 7.2)
        canvas.setFillColor(MUTED)
        canvas.drawString(LEFT, 7.5 * mm, "Canlı ürün, UX, teknik altyapı ve küreselleşme denetimi")
        canvas.drawRightString(PAGE_W - RIGHT, 7.5 * mm, f"Sayfa {page}")
        canvas.restoreState()

    def afterFlowable(self, flowable):
        if isinstance(flowable, Paragraph):
            style = flowable.style.name
            if style in {"AuditH1", "AuditH2"}:
                level = 0
                text = flowable.getPlainText()
                key = f"heading-{self.seq.nextf('heading')}"
                self.canv.bookmarkPage(key)
                self.canv.addOutlineEntry(text, key, level=level, closed=False)
                self.notify("TOCEntry", (level, text, self.page, key))


def parse_table(lines: list[str], styles) -> Table:
    rows: list[list[str]] = []
    for line in lines:
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        rows.append(cells)
    if len(rows) > 1 and all(re.fullmatch(r":?-{3,}:?", c.replace(" ", "")) for c in rows[1]):
        rows.pop(1)
    max_cols = max(len(row) for row in rows)
    rows = [row + [""] * (max_cols - len(row)) for row in rows]
    data = []
    for r_index, row in enumerate(rows):
        style = styles["AuditTableHead"] if r_index == 0 else styles["AuditTable"]
        data.append([Paragraph(inline_markup(cell), style) for cell in row])

    if max_cols == 2:
        col_widths = [CONTENT_W * 0.34, CONTENT_W * 0.66]
    elif max_cols == 3:
        col_widths = [CONTENT_W * 0.27, CONTENT_W * 0.19, CONTENT_W * 0.54]
    elif max_cols == 4:
        col_widths = [CONTENT_W * 0.24, CONTENT_W * 0.15, CONTENT_W * 0.15, CONTENT_W * 0.46]
    else:
        col_widths = [CONTENT_W / max_cols] * max_cols

    table = Table(data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("GRID", (0, 0), (-1, -1), 0.35, LINE),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, SOFT]),
            ]
        )
    )
    return table


def make_image(path_text: str) -> Image | None:
    path = ROOT / path_text
    if not path.exists():
        return None
    image = Image(str(path))
    max_w = CONTENT_W
    max_h = 105 * mm
    scale = min(max_w / image.imageWidth, max_h / image.imageHeight, 1.0)
    image.drawWidth = image.imageWidth * scale
    image.drawHeight = image.imageHeight * scale
    image.hAlign = "CENTER"
    return image


def cover_flowables(styles):
    return [
        Spacer(1, 13 * mm),
        Table(
            [[Paragraph("COWORDLE", ParagraphStyle(
                "CoverBrand", fontName="AuditSans-Bold", fontSize=13, leading=15,
                textColor=WHITE, alignment=TA_CENTER
            ))]],
            colWidths=[43 * mm],
            rowHeights=[12 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), GREEN),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("BOX", (0, 0), (-1, -1), 0, GREEN),
            ]),
            hAlign="LEFT",
        ),
        Spacer(1, 15 * mm),
        Paragraph("Detaylı Website, Ürün ve Küreselleşme Denetimi", styles["CoverTitle"]),
        Paragraph(
            "Canlı ürün, masaüstü ve mobil UX, erişilebilirlik, SEO, PWA, performans, güvenlik, gerçek zamanlı mimari, büyüme ve global lansman hazırlığı.",
            ParagraphStyle(
                "CoverSub", parent=styles["AuditBody"], fontSize=12.5, leading=18,
                textColor=MUTED, spaceAfter=14
            ),
        ),
        Spacer(1, 5 * mm),
        Table(
            [
                [Paragraph("39/100", ParagraphStyle(
                    "Score", fontName="AuditSans-Bold", fontSize=27, leading=30,
                    textColor=WHITE, alignment=TA_CENTER
                )), Paragraph("Küresel lansman hazırlığı", ParagraphStyle(
                    "ScoreLabel", fontName="AuditSans-Bold", fontSize=11.5, leading=15,
                    textColor=INK
                ))],
                ["", Paragraph("Umut veren MVP; mobil, güvenilirlik, marka, SEO ve ölçek P0/P1 çalışmaları gerekli.", styles["AuditBody"])],
            ],
            colWidths=[38 * mm, CONTENT_W - 38 * mm],
            rowHeights=[18 * mm, 22 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), GREEN),
                ("BACKGROUND", (1, 0), (1, -1), GREEN_SOFT),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("SPAN", (0, 0), (0, 1)),
                ("BOX", (0, 0), (-1, -1), 0.7, GREEN),
                ("LEFTPADDING", (1, 0), (1, -1), 10),
                ("RIGHTPADDING", (1, 0), (1, -1), 10),
            ]),
        ),
        Spacer(1, 22 * mm),
        HRFlowable(width="100%", thickness=1.2, color=GREEN, spaceAfter=7),
        Paragraph("Denetim tarihi: 16 Ağustos 2026", styles["AuditBody"]),
        Paragraph("Canlı adres: https://cowordle-client.vercel.app/", styles["AuditBody"]),
        Paragraph("Rapor: 25 bölüm, kanıtlar, puan kartı ve 0-90 günlük yol haritası", styles["AuditBody"]),
        Spacer(1, 28 * mm),
        Paragraph(
            "Hazırlanan bu rapor lansman öncesi ürün ve teknik durum tespitidir. Puan, fikrin değerini değil mevcut sürümün global lansman hazırlığını gösterir.",
            ParagraphStyle(
                "CoverNote", parent=styles["AuditSmall"], leftIndent=0, rightIndent=60 * mm,
                borderColor=LINE, borderWidth=0.5, borderPadding=8, backColor=SOFT
            ),
        ),
        PageBreak(),
    ]


def build_story(markdown: str, styles):
    lines = markdown.splitlines()
    story = cover_flowables(styles)

    story.append(Paragraph("İçindekiler", styles["TOCTitle"]))
    toc = TableOfContents()
    toc.levelStyles = [
        ParagraphStyle(
            "TOC0", parent=styles["AuditTOC"], fontName="AuditSans-Bold",
            fontSize=9.3, leftIndent=0, firstLineIndent=0, spaceBefore=4
        ),
        ParagraphStyle(
            "TOC1", parent=styles["AuditTOC"], leftIndent=12, firstLineIndent=-5,
            fontSize=8.4, textColor=MUTED
        ),
    ]
    story.extend([toc, PageBreak()])

    index = 0
    first_source_h1_skipped = False
    while index < len(lines):
        raw = lines[index]
        stripped = raw.strip()

        if not stripped:
            index += 1
            continue

        if stripped.startswith("```"):
            code_lines = []
            index += 1
            while index < len(lines) and not lines[index].strip().startswith("```"):
                code_lines.append(lines[index])
                index += 1
            index += 1
            code = "<br/>".join(html.escape(normalize_text(line)).replace(" ", "&nbsp;") for line in code_lines)
            story.append(Paragraph(code or "&nbsp;", styles["AuditCode"]))
            continue

        if stripped.startswith("|") and "|" in stripped[1:]:
            table_lines = []
            while index < len(lines) and lines[index].strip().startswith("|"):
                table_lines.append(lines[index])
                index += 1
            story.extend([Spacer(1, 2), parse_table(table_lines, styles), Spacer(1, 7)])
            continue

        image_match = re.fullmatch(r"!\[([^\]]*)\]\(([^)]+)\)", stripped)
        if image_match:
            image = make_image(image_match.group(2))
            if image:
                caption = Paragraph(inline_markup(image_match.group(1)), styles["AuditSmall"])
                story.append(KeepTogether([image, Spacer(1, 3), caption, Spacer(1, 8)]))
            index += 1
            continue

        heading = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if heading:
            level = len(heading.group(1))
            title = heading.group(2)
            if level == 1 and not first_source_h1_skipped:
                first_source_h1_skipped = True
                index += 1
                continue
            if level == 2:
                story.append(CondPageBreak(42 * mm))
                style = styles["AuditH2"]
            elif level == 3:
                story.append(CondPageBreak(24 * mm))
                style = styles["AuditH3"]
            elif level == 4:
                style = styles["AuditH4"]
            else:
                style = styles["AuditH1"]
            story.append(Paragraph(inline_markup(title), style))
            index += 1
            continue

        if stripped == "---":
            story.append(HRFlowable(width="100%", thickness=0.6, color=LINE, spaceBefore=4, spaceAfter=7))
            index += 1
            continue

        if stripped.startswith(">"):
            quote_parts = []
            while index < len(lines) and lines[index].strip().startswith(">"):
                quote_parts.append(lines[index].strip()[1:].strip())
                index += 1
            story.append(Paragraph(inline_markup(" ".join(quote_parts)), styles["AuditQuote"]))
            continue

        if re.fullmatch(r'\*\*.+\*\*:?', stripped):
            lookahead = index + 1
            while lookahead < len(lines) and not lines[lookahead].strip():
                lookahead += 1
            if lookahead < len(lines):
                next_image = re.fullmatch(r"!\[([^\]]*)\]\(([^)]+)\)", lines[lookahead].strip())
                if next_image:
                    image = make_image(next_image.group(2))
                    if image:
                        story.append(KeepTogether([
                            Paragraph(inline_markup(stripped), styles["AuditBody"]),
                            Spacer(1, 3),
                            image,
                            Spacer(1, 3),
                            Paragraph(inline_markup(next_image.group(1)), styles["AuditSmall"]),
                            Spacer(1, 8),
                        ]))
                        index = lookahead + 1
                        continue

        list_match = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", raw)
        if list_match:
            ordered = list_match.group(2).endswith(".") and list_match.group(2)[0].isdigit()
            items = []
            while index < len(lines):
                match = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", lines[index])
                if not match:
                    break
                current_ordered = match.group(2).endswith(".") and match.group(2)[0].isdigit()
                if current_ordered != ordered:
                    break
                item_text = match.group(3)
                item_text = re.sub(r"^\[([ xX])\]\s*", lambda m: "[x] " if m.group(1).lower() == "x" else "[ ] ", item_text)
                items.append(ListItem(Paragraph(inline_markup(item_text), styles["AuditBody"]), leftIndent=12))
                index += 1
            list_kwargs = {
                "bulletType": "1" if ordered else "bullet",
                "start": "1" if ordered else "-",
                "leftIndent": 16,
                "bulletFontName": "AuditSans",
                "bulletFontSize": 8,
                "spaceAfter": 5,
            }
            story.append(ListFlowable(items, **list_kwargs))
            continue

        paragraph_lines = [stripped]
        index += 1
        while index < len(lines):
            next_line = lines[index].strip()
            if not next_line:
                break
            if (
                next_line.startswith("#")
                or next_line.startswith("|")
                or next_line.startswith(">")
                or next_line.startswith("```")
                or next_line == "---"
                or re.match(r"^(\s*)([-*]|\d+\.)\s+", lines[index])
                or re.fullmatch(r"!\[([^\]]*)\]\(([^)]+)\)", next_line)
            ):
                break
            paragraph_lines.append(next_line)
            index += 1
        story.append(Paragraph(inline_markup(" ".join(paragraph_lines)), styles["AuditBody"]))

    return story


def main() -> None:
    register_fonts()
    styles = make_styles()
    markdown = SOURCE.read_text(encoding="utf-8")
    story = build_story(markdown, styles)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc = AuditDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=LEFT,
        rightMargin=RIGHT,
        topMargin=TOP,
        bottomMargin=BOTTOM,
        title="CoWordle Detaylı Website, Ürün ve Küreselleşme Denetimi",
        author="Codex",
        subject="Lansman öncesi ürün ve teknik audit",
    )
    doc.multiBuild(story)
    print(OUTPUT)


if __name__ == "__main__":
    main()
