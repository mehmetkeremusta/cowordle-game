from pathlib import Path

from PIL import Image, ImageDraw


source = Path(__file__).parent / "rendered3"
target = Path(__file__).parent / "contact_sheets"
target.mkdir(exist_ok=True)

pages = sorted(source.glob("page-*.png"))
thumb_w, thumb_h = 300, 424
margin, label_h = 22, 28
cols, rows = 3, 3

for sheet_index in range(0, len(pages), cols * rows):
    batch = pages[sheet_index : sheet_index + cols * rows]
    canvas = Image.new(
        "RGB",
        (
            margin + cols * (thumb_w + margin),
            margin + rows * (thumb_h + label_h + margin),
        ),
        "#d9dee7",
    )
    draw = ImageDraw.Draw(canvas)
    for index, page_path in enumerate(batch):
        row, col = divmod(index, cols)
        x = margin + col * (thumb_w + margin)
        y = margin + row * (thumb_h + label_h + margin)
        page = Image.open(page_path).convert("RGB")
        page.thumbnail((thumb_w, thumb_h))
        canvas.paste(page, (x, y + label_h))
        draw.text((x, y + 4), page_path.stem, fill="#0b1f33")
    canvas.save(target / f"contact-{sheet_index // (cols * rows) + 1}.png")

print(f"Created {len(list(target.glob('contact-*.png')))} contact sheets from {len(pages)} pages")
