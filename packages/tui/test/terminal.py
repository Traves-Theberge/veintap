"""A real terminal, tmux, to run a built test app in: `APP.py BINARY SOURCE`."""
import os
import re
import subprocess
import sys
import tempfile
import time
import unicodedata

binary, source = os.path.abspath(sys.argv[1]), open(sys.argv[2], encoding="utf-8").read()
folder = tempfile.mkdtemp()
base = ["tmux", "-S", f"{folder}/socket", "-f", "/dev/null"]


def tmux(*args):
    done = subprocess.run([*base, *args], capture_output=True, text=True)
    return done.stdout


def screen():
    return tmux("capture-pane", "-p", "-t", "app")


def wait(text, there=True):
    for _ in range(100):
        if (text in screen()) == there:
            return
        time.sleep(0.05)
    raise SystemExit(f"FAIL: waited for {text!r} (there={there})\n{screen()}")


def place(call):
    for number, line in enumerate(source.split("\n"), 1):
        if call in line:
            return f"main.blood:{number}:{line.index(call) + 1}"
    raise SystemExit(f"no {call}")


def cells(text):
    return sum(0 if unicodedata.combining(c) else 2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in text)


def at(text):
    for row, line in enumerate(screen().split("\n")):
        if text in line:
            return cells(line[: line.index(text)]) + 1, row + 1
    raise SystemExit(f"FAIL: {text!r} is not on the screen\n{screen()}")


def mouse(code, x, y, up=False):
    tmux("send-keys", "-t", "app", "-l", f"\x1b[<{code};{x};{y}{'m' if up else 'M'}")


def start(*args, ready):
    tmux("kill-server")
    base[2] = f"{folder}/socket{time.monotonic_ns()}"
    tmux("new-session", "-d", "-s", "app", "-x", "60", "-y", "24", "sh")
    tmux("set", "-g", "set-clipboard", "on")
    tmux("send-keys", "-t", "app", "PS1='shell> '; stty -g > %s/before; clear; %s %s; echo left $?" % (folder, binary, " ".join(args)), "Enter")
    wait(ready)


def left(status):
    wait(f"left {status}")
    tmux("send-keys", "-t", "app", f"stty -g > {folder}/after; echo kept", "Enter")
    wait("kept")
    time.sleep(0.1)
    assert open(f"{folder}/before").read() == open(f"{folder}/after").read(), "the terminal's settings changed"
    assert flags() == "001", f"left behind: alternate, mouse, cursor = {flags()}"


def buffer():
    for _ in range(60):
        text = tmux("show-buffer")
        if text:
            tmux("delete-buffer")
            return text
        time.sleep(0.05)
    raise SystemExit("FAIL: nothing was copied\n" + screen())


def flags():
    return tmux("display", "-p", "-t", "app", "#{alternate_on}#{mouse_any_flag}#{cursor_flag}").strip()


def send(*keys):
    tmux("send-keys", "-t", "app", *keys)


def terminate():
    pid = subprocess.run(["pgrep", "-f", binary + "$"], capture_output=True, text=True).stdout.split()
    assert pid, "the app isn't running"
    os.kill(int(pid[-1]), 15)


results = []


def case(name, run):
    run()
    results.append(name)
    print("ok", name, flush=True)


def finish():
    tmux("kill-server")
    print(f"{len(results)} passed")
