import pathlib

p = pathlib.Path(r'D:\Hackathons\CodeWarriors\BriefReady.exe\src\App.tsx')
t = p.read_text(encoding='utf-8')
# Order matters: bump largest first so nothing double-bumps.
t = (t.replace('text-[11px]', 'text-[12px]')
      .replace('text-[10px]', 'text-[11px]')
      .replace('text-[9px]', 'text-[10px]'))
p.write_text(t, encoding='utf-8')
print('text sizes bumped')
