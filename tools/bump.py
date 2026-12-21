# 更新のたびに実行：ファイル名に版を付けて、ブラウザが古いファイルを使い続けないようにする
import re, time, pathlib
v = time.strftime("%Y%m%d%H%M")
root = pathlib.Path(__file__).resolve().parent.parent
for name, pats in {
    "index.html": [(r'href="styles\.css(\?v=\w+)?"', f'href="styles.css?v={v}"'), (r'src="app\.js(\?v=\w+)?"', f'src="app.js?v={v}"')],
    "admin.html": [(r'href="styles\.css(\?v=\w+)?"', f'href="styles.css?v={v}"'), (r'href="admin\.css(\?v=\w+)?"', f'href="admin.css?v={v}"'), (r'src="admin\.js(\?v=\w+)?"', f'src="admin.js?v={v}"')],
    "app.js": [(r'const APP_V="\w*";', f'const APP_V="{v}";')],
}.items():
    p = root / name; s = p.read_text()
    for a, b in pats: s = re.sub(a, b, s)
    p.write_text(s)
(root / "version.txt").write_text(v + "\n")
print(v)
