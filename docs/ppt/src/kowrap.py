# Post-process: tag text runs as Korean so PowerPoint wraps Hangul at word (space) boundaries.
import sys, zipfile, re, shutil
src = sys.argv[1]; tmp = src + ".tmp"
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        if re.match(r"ppt/(slides|slideLayouts|slideMasters|notesSlides)/[^/]+\.xml$", item.filename):
            x = data.decode("utf-8")
            x = re.sub(r'lang="en-US"(?! altLang)', 'lang="ko-KR" altLang="en-US"', x)
            data = x.encode("utf-8")
        zout.writestr(item, data)
shutil.move(tmp, src)
print("kowrap ok", src)
