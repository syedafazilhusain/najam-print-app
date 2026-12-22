"""The Najam mark: a bold N with a turned paper corner. Run from the repo root to rewrite every icon.
Needs: pip install playwright pillow"""
import io
from PIL import Image
from playwright.sync_api import sync_playwright

VIOLET, INK, YELLOW, WHITE = '#5B3DF5', '#15132B', '#FFC21A', '#FFFFFF'
N = 'M128 126H230.4L304 292.4V184L326 206H384V386H281.6L208 219.6V386H128Z'
FOLD = 'M304 126L384 206H318A14 14 0 0 1 304 192Z'


def mark(n=WHITE, fold=YELLOW):
    s = 'stroke-width="8" stroke-linejoin="round"'
    return f'<path d="{N}" fill="{n}" stroke="{n}" {s}/><path d="{FOLD}" fill="{fold}" stroke="{fold}" {s}/>'


def svg(bg, scale=1.0, radius=0):
    t = f'translate({256 * (1 - scale):.2f} {256 * (1 - scale):.2f}) scale({scale})'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="{radius}" fill="{bg}"/>'
            f'<g transform="{t}">{mark()}</g></svg>')


if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=2)
        for kind, bg in (('customer', VIOLET), ('counter', INK)):
            # full = the whole square, phones cut it to their own shape and show only the middle two thirds
            for name, art, sizes in (('', svg(bg, 1.08, 116), (512, 192)), ('full', svg(bg, .75), (512,))):
                page.set_content(f'<style>*{{margin:0}}svg{{display:block;width:512px}}</style>{art}')
                im = Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert('RGBA')
                for s in sizes:
                    im.resize((s, s), Image.LANCZOS).save(f'public/icons/{kind}-{name or s}.png')
            open(f'public/icons/{kind}.svg', 'w').write(svg(bg, 1.08, 116))
        b.close()
