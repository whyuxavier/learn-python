"""Редактор learn-python: консоль >>>, файли, створені програмою, графіки й зображення."""
import base64
import builtins
import codeop
import json
import os
import sys

import _lp
import _lpbridge as B

TEXT_EXT = ('.py', '.txt', '.csv', '.json', '.md', '.html', '.css', '.js', '.xml', '.tsv', '.log', '.ini', '.cfg', '.yaml', '.yml')
MAX = 5 * 1024 * 1024


# ---------- консоль >>> ----------
def _globals():
    g = _lp.LAST[0]
    if g is None:
        g = {'__name__': '__main__', '__builtins__': builtins}
        _lp.LAST[0] = g
    return g


def need_more(src):
    """True — команда ще не завершена (наприклад, після рядка з двокрапкою)."""
    try:
        return codeop.compile_command(str(src), '<консоль>', 'single') is None
    except (SyntaxError, OverflowError, ValueError):
        return False


def repl(src):
    import time
    src = str(src)
    sys.stdout = _lp._Out('out')
    sys.stderr = _lp._Out('err')
    builtins.input = _lp._input
    time.sleep = _lp._sleep
    _lp.USER.add('<консоль>')
    B.report = _lp.report
    B.in_main = True
    B._last_yield[0] = time.time()
    B.deadline = None if (B._run_sync and B.can_sync()) else time.time() + 12
    sys.settrace(_lp._trace)
    try:
        c = compile(src, '<консоль>', 'single')
        exec(c, _globals())
    except SystemExit:
        pass
    except BaseException as e:
        _lp.report(e)
    finally:
        sys.settrace(None)
        B.in_main = False
        B.deadline = None
        B.flush()


# ---------- файли, які створила або змінила програма ----------
SENT = {}               # шлях → хеш файлів, які вже є в редакторі


def scan():
    """Нові й змінені файли в робочій папці програми (порівняно з SENT)."""
    sent = SENT
    out = []
    root = _lp.WORKDIR
    if not os.path.isdir(root):
        return '[]'
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x != '__pycache__']
        for name in files:
            path = os.path.join(d, name)
            rel = os.path.relpath(path, root).replace(os.sep, '/')
            try:
                size = os.path.getsize(path)
            except OSError:
                continue
            if size > MAX:
                continue
            with open(path, 'rb') as f:
                data = f.read()
            h = _hash(data)
            if sent.get(rel) == h:
                continue
            sent[rel] = h
            item = {'n': rel, 'h': h}
            if rel.lower().endswith(TEXT_EXT):
                try:
                    item['t'] = data.decode('utf-8')
                except UnicodeDecodeError:
                    item['b'] = base64.b64encode(data).decode()
            else:
                item['b'] = base64.b64encode(data).decode()
            out.append(item)
    return json.dumps(out)


def _hash(data):
    h = 2166136261
    for b in data[:200000]:
        h = ((h ^ b) * 16777619) & 0xffffffff
    return '%d:%x' % (len(data), h)


def hashes(items):
    """Хеші файлів, що передаються програмі (щоб потім знайти змінені)."""
    SENT.clear()
    for name, kind, val in json.loads(str(items)):
        data = val.encode('utf-8') if kind == 't' else base64.b64decode(val)
        SENT[name] = _hash(data)


# ---------- графіки matplotlib і зображення Pillow — у консоль ----------
def _show_png(data, w=None):
    B.flush()
    B.api.image('data:image/png;base64,' + base64.b64encode(data).decode(), w or 0)


def hook_plots():
    try:
        import matplotlib
        matplotlib.use('agg')
        import matplotlib.pyplot as plt
    except Exception:
        return
    if getattr(plt, '_lp_hooked', False):
        return
    import io

    def show(*a, **k):
        for n in plt.get_fignums():
            fig = plt.figure(n)
            buf = io.BytesIO()
            fig.savefig(buf, format='png', dpi=100, bbox_inches='tight')
            _show_png(buf.getvalue())
        plt.close('all')

    plt.show = show
    plt._lp_hooked = True


def hook_pil():
    try:
        from PIL import Image
    except Exception:
        return
    if getattr(Image.Image, '_lp_hooked', False):
        return
    import io

    def show(self, *a, **k):
        im = self
        if im.mode not in ('RGB', 'RGBA', 'L', 'LA', 'P'):
            im = im.convert('RGBA')
        buf = io.BytesIO()
        im.save(buf, format='PNG')
        _show_png(buf.getvalue(), im.width)

    Image.Image.show = show
    Image.Image._lp_hooked = True
