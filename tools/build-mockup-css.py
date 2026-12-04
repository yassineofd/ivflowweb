"""Converts tools/app-mockup.src.css (sizes in dp) into the generated block of
assets/css/site.css (sizes in cqw, so 360 dp = the phone's width).
Usage: python tools/build-mockup-css.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'tools/app-mockup.src.css').read_text(encoding='utf8')
conv = lambda m: ('0' if float(m.group(1)) == 0 else f"{float(m.group(1)) / 3.6:.3f}".rstrip('0').rstrip('.') + 'cqw')
out = re.sub(r'(-?\d*\.?\d+)dp\b', conv, src)
css = root / 'assets/css/site.css'
text = css.read_text(encoding='utf8')
BEGIN, END = '/* >>> generated: app mockups >>> */', '/* <<< generated: app mockups <<< */'
block = f'{BEGIN}\n{out}\n{END}'
if BEGIN in text:
    text = re.sub(re.escape(BEGIN) + r'.*?' + re.escape(END), lambda m: block, text, flags=re.S)
else:
    text = text.rstrip('\n') + '\n\n' + block + '\n'
css.write_text(text, encoding='utf8')
print('mockup css written,', len(out), 'bytes')
