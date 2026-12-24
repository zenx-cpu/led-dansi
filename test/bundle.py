# Tek dosyalik tarayici onizlemesi uretir: python3 test/bundle.py cikti.html
import sys,pathlib
w=pathlib.Path(__file__).resolve().parent.parent/'app/src/main/assets/www'
s=(w/'index.html').read_text()
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+(w/'style.css').read_text()+'</style>')
for f in ['engine.js','analyze.js','app.js']:
    s=s.replace(f'<script src="{f}"></script>','<script>'+(w/f).read_text()+'</script>')
pathlib.Path(sys.argv[1]).write_text(s)
