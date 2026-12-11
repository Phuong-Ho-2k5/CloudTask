from pathlib import Path
import math
import pymupdf as fitz

root = Path(__file__).resolve().parents[1]
work = root / 'Images'
doc = fitz.open()
page = doc.new_page(width=850, height=525)
page.insert_font(fontname='ArialRegular', fontfile='C:/Windows/Fonts/arial.ttf')
page.insert_font(fontname='ArialBold', fontfile='C:/Windows/Fonts/arialbd.ttf')
ink = (0.13, 0.19, 0.25)
border = (0.29, 0.39, 0.51)


def box(rect, fill=(1, 1, 1), stroke=border, width=1.2):
    page.draw_rect(fitz.Rect(rect), color=stroke, fill=fill, width=width)


def text(rect, value, size=12, bold=False, align=1, color=ink):
    remaining = page.insert_textbox(
        fitz.Rect(rect), value, fontsize=size,
        fontname='ArialBold' if bold else 'ArialRegular',
        color=color, align=align,
    )
    if remaining < 0:
        raise ValueError(f'Text does not fit: {value}')


def arrow(points):
    shape = page.new_shape()
    shape.draw_polyline([fitz.Point(x, y) for x, y in points])
    shape.finish(color=border, width=1.5, closePath=False)
    shape.commit()
    (x0, y0), (x1, y1) = points[-2:]
    direction = math.atan2(y1-y0, x1-x0)
    size = 7
    triangle = [fitz.Point(x1, y1)] + [
        fitz.Point(x1-size*math.cos(direction+angle), y1-size*math.sin(direction+angle))
        for angle in (-0.45, 0.45)
    ]
    head = page.new_shape()
    head.draw_polyline(triangle + [triangle[0]])
    head.finish(color=border, fill=border)
    head.commit()


box((24, 144, 826, 478), fill=(0.97, 0.98, 1))
text((300, 153, 550, 178), 'Cloudflare', 16, True)
box((44, 190, 806, 354), fill=(0.94, 0.96, 0.99))
text((275, 199, 575, 222), 'Một bản triển khai Workers', 13, True)

box((275, 22, 575, 86), fill=(0.93, 0.96, 1))
text((285, 29, 565, 54), 'Trình duyệt', 16, True)
text((285, 57, 565, 79), 'React thực thi trên trình duyệt', 12)

box((65, 242, 360, 328))
text((75, 251, 350, 277), 'Workers Static Assets', 16, True)
text((75, 282, 350, 300), 'web/dist: HTML, CSS, JavaScript', 11.5)
text((75, 303, 350, 322), 'Giao diện được build bằng Vite', 11.5)

box((490, 242, 785, 328))
text((500, 251, 775, 277), 'Worker Hono', 16, True)
text((500, 282, 775, 300), '/api/auth/*, /api/tasks, /api/health', 11.5)
text((500, 303, 775, 322), 'api/src/worker.ts', 11.5)

box((490, 398, 785, 458), fill=(1, 1, 1))
text((500, 405, 775, 429), 'Cloudflare D1', 15, True)
text((500, 434, 775, 453), 'Tài khoản, phiên và công việc', 11.5)

arrow([(325, 86), (325, 121), (212, 121), (212, 242)])
arrow([(525, 86), (525, 121), (638, 121), (638, 242)])
arrow([(638, 328), (638, 398)])
text((40, 91, 260, 113), 'Tải HTML, CSS, JavaScript', 12)
text((584, 91, 818, 113), 'Gọi /api/* cùng origin', 12)
text((650, 363, 804, 389), 'Binding DB / SQL', 12)
text((34, 490, 816, 519), 'Đã triển khai trên Cloudflare; môi trường local sử dụng Wrangler/workerd và D1 local.', 11.5)

target = work / 'cloudtask-system-design.pdf'
doc.set_metadata({'title': 'CloudTask — Workers Static Assets, Hono Worker and D1'})
doc.save(target, garbage=4, deflate=True)
doc.close()
print(target)
