import io
import json
from datetime import datetime, timezone
from docx import Document
from docx.shared import Pt, RGBColor
from fpdf import FPDF, XPos, YPos


def _safe_latin1(text: str) -> str:
    """Replace unsupported Unicode characters for standard PDF core fonts."""
    replacements = {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "--",
        "\u2022": "*",
        "\u2026": "...",
        "\u2192": "->",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    return text.encode("latin-1", "replace").decode("latin-1")


class _BriefPDF(FPDF):
    def __init__(self, title: str):
        super().__init__()
        self.doc_title = _safe_latin1(title)

    def header(self):
        self.set_font("Helvetica", "B", 9)
        self.set_text_color(120, 148, 126)  # Sage #78947E
        self.cell(0, 8, f"BriefReady  |  {self.doc_title}", align="L")
        self.ln(10)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(120, 148, 126)
        self.cell(0, 10, f"Clarity Before Development  -  Page {self.page_no()}", align="C")


def export_pdf(title: str, domain: str, markdown_content: str, version_number: int) -> bytes:
    """Generate a branded PDF document from the project brief."""
    pdf = _BriefPDF(title)
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    # Title Banner
    pdf.set_font("Helvetica", "B", 20)
    pdf.set_text_color(16, 47, 39)  # Deep Forest #102F27
    pdf.multi_cell(0, 10, _safe_latin1(title))
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(24, 88, 68)  # Forest #185844
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    pdf.cell(0, 6, _safe_latin1(f"Domain: {domain}   |   Version {version_number}   |   Exported {stamp}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_draw_color(176, 138, 79)  # Gold #B08A4F
    pdf.set_line_width(0.6)
    pdf.line(10, pdf.get_y() + 2, 200, pdf.get_y() + 2)
    pdf.ln(8)

    for raw_line in markdown_content.splitlines():
        line = raw_line.strip()
        if not line:
            pdf.ln(3)
            continue
        if line.startswith("# "):
            continue  # Title already rendered
        if line.startswith("## "):
            pdf.ln(3)
            pdf.set_font("Helvetica", "B", 13)
            pdf.set_text_color(24, 88, 68)
            pdf.multi_cell(0, 7, _safe_latin1(line[3:].strip()))
            pdf.ln(1)
        elif line.startswith("- "):
            pdf.set_font("Helvetica", "", 10.5)
            pdf.set_text_color(16, 47, 39)
            pdf.set_x(14)
            pdf.multi_cell(0, 6, _safe_latin1(f"*  {line[2:].strip()}"))
        else:
            pdf.set_font("Helvetica", "", 10.5)
            pdf.set_text_color(16, 47, 39)
            pdf.multi_cell(0, 6, _safe_latin1(line))

    return bytes(pdf.output())


def export_docx(title: str, domain: str, markdown_content: str, version_number: int) -> bytes:
    """Generate a branded DOCX document from the project brief."""
    doc = Document()

    heading = doc.add_heading(title, level=0)
    for run in heading.runs:
        run.font.color.rgb = RGBColor(0x10, 0x2F, 0x27)

    meta = doc.add_paragraph(f"Domain: {domain}  |  Version {version_number}  |  BriefReady: Clarity Before Development")
    meta.runs[0].font.size = Pt(10)
    meta.runs[0].font.color.rgb = RGBColor(0x78, 0x94, 0x7E)

    for raw_line in markdown_content.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("# "):
            continue
        if line.startswith("## "):
            h = doc.add_heading(line[3:].strip(), level=2)
            for run in h.runs:
                run.font.color.rgb = RGBColor(0x18, 0x58, 0x44)
        elif line.startswith("- "):
            p = doc.add_paragraph(line[2:].strip(), style="List Bullet")
            p.paragraph_format.space_after = Pt(3)
        else:
            p = doc.add_paragraph(line)
            p.paragraph_format.space_after = Pt(4)

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()


def export_json_payload(project_dict: dict) -> bytes:
    return json.dumps(project_dict, indent=2, ensure_ascii=False).encode("utf-8")
