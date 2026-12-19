"""Build the distribution archives from the tracked files in a clean checkout."""
from pathlib import Path
import json, subprocess, sys
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from hashlib import sha256

digests = []

out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
files = [Path(s) for s in subprocess.check_output(['git', 'ls-files', '-z']).decode().split('\0') if s]
full = 'grill-studio'
lite = 'plugins/grill-studio-lite'
version = json.loads(Path('package.json').read_text())['version']
for f in ['.claude-plugin/plugin.json', 'plugin.json', lite+'/plugin.json', lite+'/.claude-plugin/plugin.json']:
    assert json.loads(Path(f).read_text())['version'] == version, f
assert all(p.is_file() and not p.is_symlink() and not p.name.startswith('.env') for p in files)

def package(name, entries):
    target = out / ('Grill-Studio' + name + '.zip')
    with ZipFile(target, 'w', compression=ZIP_DEFLATED) as z:
        for src, dst in entries:
            info = ZipInfo(dst.as_posix())
            info.compress_type = ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = (0o100755 if src.stat().st_mode & 0o111 else 0o100644) << 16
            if name == '-Short' and str(src) == 'package.json':
                meta = json.loads(src.read_text())
                z.writestr(info, json.dumps({k: meta[k] for k in ('name','version','type','engines','license')}, indent=2)+'\n')
            else:
                z.writestr(info, src.read_bytes())
    with ZipFile(target) as z:
        assert z.testzip() is None
        assert any(p.endswith('/SKILL.md') for p in z.namelist())
        digests.append(sha256(target.read_bytes()).hexdigest() + '  ' + target.name)
        print(target.name, len(z.namelist()))

skill = [(p, p.relative_to('skills')) for p in files if p.is_relative_to('skills/grill-studio')]
package('', [(p, full / p) for p in files])
package('-Skill', skill)
package('-Short', skill + [(p, full / p) for p in files if p.parts[0] in
    {'dist', 'seite', 'LICENSE', 'THIRD_PARTY.md', 'package.json'} or str(p)=='.claude-plugin/plugin.json'])
package('-Lite', [(p, p.relative_to('plugins')) for p in files if p.is_relative_to(lite)
    and '.claude-plugin' not in p.parts])

(out / 'SHA256SUMS').write_text('\n'.join(sorted(digests)) + '\n')
