"""Drives the built board in tmux and reads back the screen and the clipboard."""
import re
import time

from terminal import at, buffer, case, finish, flags, left, mouse, place, screen, send, start, terminate, tmux, wait


def by_mouse():
    start(ready="Tasks 0")
    x, y = at("Add task")
    mouse(35, x, y)
    send("C-g")
    wait(place('v.button("add"'))
    mouse(0, x, y)
    mouse(0, x, y, up=True)
    text = buffer()
    assert f'[<button "Add task" key="add" focused> in board.draw (at {place("v.button(" + chr(34) + "add")})]' in text, text
    wait("Copied")
    wait("Copied", there=False)
    assert "Tasks 0" in screen(), "the app was clicked"
    mouse(0, x, y)
    mouse(0, x, y, up=True)
    wait("Tasks 1")
    send("q")
    left(0)


def resized():
    start(ready="Tasks 0")
    send("C-g")
    wait("main.blood:")
    tmux("resize-window", "-t", "app", "-x", "50", "-y", "14")
    time.sleep(0.5)
    wait("main.blood:")
    colours = tmux("capture-pane", "-p", "-e", "-t", "app").split("\n")[0]
    assert re.search(r"48;[25][;:0-9]*m[^\x1b]*Tasks 0", colours), repr(colours)
    send("C-c")
    left(0)


def inline():
    start("--inline", ready="Tasks 0")
    send("C-g")
    wait("main.blood:")
    send("c")
    assert "Tasks 0" in buffer()
    send("q")
    wait("left 0")


def crashed():
    start(ready="Tasks 0")
    send("C-g")
    wait("main.blood:")
    send("Escape")
    wait("main.blood:", there=False)
    send("C-g")
    wait("main.blood:")
    terminate()
    wait("left 143")
    left(143)
    start(ready="Tasks 0")
    send("C-g")
    wait("main.blood:")
    send("c")
    wait("Copied")
    send("!")
    wait("left 1")
    assert flags() == "001", flags()


try:
    case("mouse: pick, copy, then the app works on", by_mouse)
    case("resize while picking, Ctrl+C quits", resized)
    case("inline mode by keys", inline)
    case("a signal and a crash give the terminal back", crashed)
finally:
    finish()
