import pathlib,zipfile,hashlib
root=pathlib.Path(__file__).resolve().parents[1]
release=root/'release'; release.mkdir(exist_ok=True)
import subprocess
subprocess.run(['git','archive','--format=zip','--prefix=YagmurMelek-DC/','-o',str(release/'YagmurMelek-DC-0.6.4-source.zip'),'HEAD'],cwd=root,check=True)
with zipfile.ZipFile(release/'YagmurMelek-DC-0.6.4-dist.zip','w',zipfile.ZIP_DEFLATED) as z:
 for p in (root/'dist').iterdir():
  if p.is_file() and p.suffix != '.map': z.write(p,p.name)
 z.write(root/'LICENSE','LICENSE')
names=['YagmurMelekDcInstaller.exe','YagmurMelekDcCli.exe','YagmurMelek.cer','YagmurMelek-DC-0.6.4-source.zip','YagmurMelek-DC-0.6.4-dist.zip','YagmurMelekDc-update.json']
(release/'SHA256SUMS.txt').write_text('\n'.join(hashlib.sha256((release/n).read_bytes()).hexdigest()+'  '+n for n in names if (release/n).exists())+'\n')
