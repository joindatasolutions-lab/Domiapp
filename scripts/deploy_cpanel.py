"""Publish Vite output using explicit FTPS; keep existing server files intact."""

import ftplib
import os
from pathlib import Path
import ssl


def publish(ftp, build):
    files = sorted(path for path in build.rglob('*') if path.is_file())
    index = build / 'index.html'
    if index not in files or not (build / 'assets').is_dir():
        raise ValueError('Missing production build: index.html and assets are required')
    # Upload dependencies first. Switch the entry page only after they succeed.
    files.remove(index)
    files.append(index)
    root = ftp.pwd()
    for path in files:
        relative = path.relative_to(build)
        ftp.cwd(root)
        for directory in relative.parts[:-1]:
            try:
                ftp.cwd(directory)
            except ftplib.error_perm:
                ftp.mkd(directory)
                ftp.cwd(directory)
        name = relative.name
        temporary = f'{name}.deploy-tmp'
        with path.open('rb') as source:
            ftp.storbinary(f'STOR {temporary}', source)
        ftp.rename(temporary, name)
        print(f'Published {relative.as_posix()}', flush=True)


def main():
    names = ('FTP_SERVER', 'FTP_USERNAME', 'FTP_PASSWORD', 'FTP_SERVER_DIR')
    missing = [name for name in names if not os.environ.get(name, '').strip()]
    if missing:
        raise SystemExit('Configure GitHub Actions secrets: ' + ', '.join(missing))
    with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=60) as ftp:
        ftp.connect(os.environ['FTP_SERVER'], 21)
        ftp.login(os.environ['FTP_USERNAME'], os.environ['FTP_PASSWORD'])
        ftp.prot_p()
        # Require an existing, explicitly configured destination.
        ftp.cwd(os.environ['FTP_SERVER_DIR'])
        publish(ftp, Path('dist'))


if __name__ == '__main__':
    main()
