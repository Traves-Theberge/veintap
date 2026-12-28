"""Drives the built kitchen in tmux and reads back the screen and the clipboard."""
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "packages" / "tui" / "test"))
from terminal import at, buffer, case, finish, flags, left, mouse, place, screen, send, start, terminate, tmux, wait  # noqa: E402


def by_mouse():
    start(ready="Soup")
    x, y = at("Wash")
    send("C-g")
    wait("main.blood:")
    mouse(35, x, y)
    wait(place("f.render_widget(batatui.Paragraph"))
    mouse(0, x, y)
    mouse(0, x, y, up=True)
    assert f"(at {place('f.render_widget(batatui.Paragraph')})]" in (text := buffer()), text
    wait("Copied")
    wait("Copied", there=False)
    assert "Keys 0" in screen(), "the app got the keys"
    send("j")
    wait("Keys 1")
    send("q")
    left(0)


def resized():
    start(ready="Soup")
    x, y = at("Keys")
    send("C-g")
    wait("main.blood:")
    mouse(35, x, y)
    time.sleep(0.2)
    tmux("resize-window", "-t", "app", "-x", "50", "-y", "18")
    time.sleep(0.5)
    line = tmux("capture-pane", "-p", "-e", "-t", "app").split("\n")[0]
    assert re.search(r"^(\x1b\[[;:0-9]*m)*\x1b\[48;[25][;:0-9]*mKeys 0 {6}\x1b", line), repr(line)
    send("C-c")
    left(0)


def inline():
    start("--inline", ready="Soup")
    send("h")
    wait("Oven on")
    x, y = at("Wash")
    assert y > 3, "the app should lie below what the shell printed"
    send("C-g")
    wait("main.blood:")
    mouse(35, x, y)
    wait(place("f.render_widget(batatui.Paragraph"))
    line = tmux("capture-pane", "-p", "-e", "-t", "app").split("\n")[y - 1]
    assert re.search(r"\x1b\[48;[25][;:0-9]*mWash 手 first, {1,2}\x1b", line), repr(line)
    mouse(0, x, y)
    mouse(0, x, y, up=True)
    assert "batatui.Paragraph" in buffer()
    send("q")
    wait("left 0")


def crashed():
    start(ready="Soup")
    send("C-g")
    wait("main.blood:")
    terminate()
    wait("left 143")
    left(143)
    start(ready="Soup")
    send("C-g")
    wait("main.blood:")
    send("c")
    wait("Copied")
    send("!")
    wait("left 1")
    assert flags() == "001", flags()


try:
    case("mouse: pick, copy, then the app works on", by_mouse)
    case("resize while picking, Ctrl+C", resized)
    case("inline: the outline is on the cells, below other output", inline)
    case("a signal and a crash give the terminal back", crashed)
finally:
    finish()
