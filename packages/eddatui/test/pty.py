"""Drives the built desk in tmux and reads back the screen and the clipboard."""
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tui" / "test"))
from terminal import at, buffer, case, finish, flags, left, mouse, place, screen, send, start, terminate, tmux, wait  # noqa: E402


def by_mouse():
    start(ready="Overview")
    x, y = at("Overview")
    mouse(35, x, y)
    send("C-g")
    wait(place("d.tree.draw("))
    mouse(0, x, y)
    mouse(0, x, y, up=True)
    assert f"(at {place('d.tree.draw(')})]" in (text := buffer()), text
    wait("Copied")
    wait("Copied", there=False)
    assert "Keys 0" in screen(), "the app got the keys"
    send("j")
    wait("Keys 1")
    send("q")
    left(0)


def resized():
    start(ready="Overview")
    x, y = at("Keys")
    mouse(35, x, y)
    send("C-g")
    wait("main.blood:")
    tmux("resize-window", "-t", "app", "-x", "50", "-y", "18")
    time.sleep(0.5)
    wait("main.blood:")
    line = tmux("capture-pane", "-p", "-e", "-t", "app").split("\n")[1]
    assert re.search(r"  (\x1b\[[;:0-9]*m)*\x1b\[48;[25][;:0-9]*mKeys 0\x1b", line), repr(line)
    send("Escape")
    wait("main.blood:", there=False)
    send("q")
    left(0)


def crashed():
    start(ready="Overview")
    send("C-g")
    wait("main.blood:")
    terminate()
    wait("left 143")
    left(143)
    start(ready="Overview")
    send("C-g")
    wait("main.blood:")
    send("c")
    wait("Copied")
    send("!")
    wait("left 1")
    assert flags() == "001", flags()


try:
    case("mouse: pick, copy, then the app works on", by_mouse)
    case("resize while picking, Escape", resized)
    case("a signal and a crash give the terminal back", crashed)
finally:
    finish()
