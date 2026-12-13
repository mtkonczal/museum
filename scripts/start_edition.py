"""Start a one-shot, non-login macOS job. Run from the museum root."""
from pathlib import Path
import os, plistlib, shutil, subprocess, sys

folder=Path(sys.argv[1]).resolve()
names=sys.argv[2:]
assert names and all((folder/(name+'.json')).is_file() for name in names)
for script in ('edition_bake.py','denoise.py','overnight.py'):
    target=folder/script
    if not target.exists():
        shutil.copyfile(Path('scripts')/script,target)
job=folder/'render.plist'
label='org.macrodesk.render.'+folder.name
log=str(folder/'render.log')
job.write_bytes(plistlib.dumps(dict(Label=label,RunAtLoad=True,KeepAlive=False,
    WorkingDirectory=str(folder),EnvironmentVariables={'PATH':os.environ['PATH']},
    ProgramArguments=['/usr/bin/caffeinate','-i',sys.executable,'-u',
                      str(folder/'overnight.py'),str(folder),*names],
    StandardOutPath=log,StandardErrorPath=log)))
subprocess.run(['launchctl','bootstrap','gui/'+str(os.getuid()),str(job)],check=True)
print(label,log)
