#!/usr/bin/env python3
"""
Fail-closed Playwright acceptance test for Animated Tales — The Golden Eagle.

Runs against a local HTTP server serving the integrated site at both 390x844
(mobile portrait) and 1280x800 (desktop), exercising real clicks/taps,
WebGL canvas motion sampling, speech/audio observation, save/reload persistence,
unmet Command gate, 4 distinct ending routes, restart confirmation, mute,
layout/overflow/44px checks, and offline Service Worker reload.
"""

from __future__ import annotations

import functools
import http.server
import json
import mimetypes
import socketserver
import struct
import subprocess
import sys
import threading
import time
import zlib
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

EXPECTED_CHAPTERS = 25

# Ensure standard web MIME types for ES modules and audio.
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("audio/mpeg", ".mp3")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def start_server(root: Path) -> tuple[ThreadedHTTPServer, str]:
    handler = functools.partial(QuietHandler, directory=str(root))
    server = ThreadedHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}"


def decode_png_rgb(png_bytes: bytes) -> tuple[int, int, bytes]:
    """Minimal pure-Python PNG decoder returning (width, height, raw_rgb_bytes)."""
    if png_bytes[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError("Captured canvas bytes are not a valid PNG")
    pos = 8
    width = height = 0
    bit_depth = color_type = 0
    idat_chunks: list[bytes] = []
    while pos < len(png_bytes):
        length = struct.unpack(">I", png_bytes[pos : pos + 4])[0]
        ctype = png_bytes[pos + 4 : pos + 8]
        data = png_bytes[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type, _, _, _ = struct.unpack(">IIBBBBB", data)
        elif ctype == b"IDAT":
            idat_chunks.append(data)
        elif ctype == b"IEND":
            break
    if width <= 0 or height <= 0 or bit_depth != 8 or color_type not in (2, 6):
        raise AssertionError(f"Unexpected PNG format: {width}x{height} depth={bit_depth} type={color_type}")
    bpp = 3 if color_type == 2 else 4
    stride = width * bpp
    raw = zlib.decompress(b"".join(idat_chunks))
    out = bytearray()
    prev = bytearray(stride)
    idx = 0

    def paeth(a: int, b: int, c: int) -> int:
        p = a + b - c
        pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
        if pa <= pb and pa <= pc:
            return a
        return b if pb <= pc else c

    for _ in range(height):
        filt = raw[idx]
        idx += 1
        row = bytearray(raw[idx : idx + stride])
        idx += stride
        if filt == 1:
            for x in range(bpp, stride):
                row[x] = (row[x] + row[x - bpp]) & 0xFF
        elif filt == 2:
            for x in range(stride):
                row[x] = (row[x] + prev[x]) & 0xFF
        elif filt == 3:
            for x in range(stride):
                a = row[x - bpp] if x >= bpp else 0
                row[x] = (row[x] + ((a + prev[x]) >> 1)) & 0xFF
        elif filt == 4:
            for x in range(stride):
                a = row[x - bpp] if x >= bpp else 0
                b = prev[x]
                c = prev[x - bpp] if x >= bpp else 0
                row[x] = (row[x] + paeth(a, b, c)) & 0xFF
        prev = row
        if bpp == 3:
            out.extend(row)
        else:
            for x in range(0, stride, 4):
                out.extend(row[x : x + 3])
    return width, height, bytes(out)


def sample_canvas_motion(page: Page, label: str, delay_s: float = 0.5) -> None:
    """Verify the #scene canvas is visible, non-blank, and actively animating."""
    page.evaluate("() => window.scrollTo(0, 0)")
    canvas = page.locator("#scene")
    box = canvas.bounding_box()
    assert box and box["width"] >= 100 and box["height"] >= 100, f"{label}: #scene canvas too small: {box}"
    frame_a = canvas.screenshot()
    w, h, rgb = decode_png_rgb(frame_a)
    # Sample every ~97th pixel to verify non-uniform rendered scene (not blank).
    samples = {rgb[i : i + 3] for i in range(0, len(rgb) - 3, 97 * 3)}
    assert len(samples) > 12, f"{label}: #scene canvas ({w}x{h}) looks blank or uniform ({len(samples)} unique colors)"
    time.sleep(delay_s)
    page.evaluate(
        """() => new Promise(resolve => {
            requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        })"""
    )
    frame_b = canvas.screenshot()
    assert frame_a != frame_b, f"{label}: #scene canvas appears static (identical frames after {delay_s}s + 3 rAF, {len(samples)} unique colors)"


def wait_for_scene_ready(page: Page, label: str) -> None:
    page.wait_for_function(
        "() => { const el = document.getElementById('loading'); return !el || el.hidden === true; }",
        timeout=15000,
    )
    sample_canvas_motion(page, label)


def check_layout_and_targets(page: Page, label: str, failures: list[str], *, desktop: bool = False) -> None:
    info = page.evaluate(
        """() => {
            const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
            const gameVisible = !document.getElementById('game').hidden;
            const hubVisible = !document.getElementById('hub').hidden;
            const buttons = [];
            const ids = hubVisible ? ['start', 'new'] : ['home', 'mute', 'continue', 'restart', 'ending-home'];
            for (const id of ids) {
                const el = document.getElementById(id);
                if (el && !el.hidden && el.offsetParent !== null) {
                    const r = el.getBoundingClientRect();
                    buttons.push({ id, w: r.width, h: r.height });
                }
            }
            const clipped = [];
            if (hubVisible) {
                for (const el of document.querySelectorAll('#hub-title, .subtitle, .hub-description, .coming p, .brand > span, .hub-footer span')) {
                    if (el.offsetParent === null || !el.textContent.trim()) continue;
                    if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
                        clipped.push({ id: el.id || el.className || el.tagName, text: el.textContent.trim(), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
                    }
                }
            }
            if (gameVisible) {
                for (const btn of document.querySelectorAll('#choices button.choice')) {
                    if (btn.offsetParent === null) continue;
                    const r = btn.getBoundingClientRect();
                    buttons.push({ id: `choice-${btn.dataset.k}`, w: r.width, h: r.height });
                }
                const textSelectors = [
                    '#chapter-number', '#chapter-place', '#chapter', '#rank',
                    '.stats span', '.stats b', '#scene-place', '.scene-live',
                    '#mute-label', '.choice-label', '.choice-hint', '.choice-lock',
                    '#outcome', '#feedback', '#ending-title', '#ending-verdict', '#ending-rank',
                ];
                for (const el of document.querySelectorAll(textSelectors.join(','))) {
                    if (el.offsetParent === null || !el.textContent.trim()) continue;
                    if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
                        clipped.push({ id: el.id || el.className, text: el.textContent.trim(), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
                    }
                }
            }
            let desktopMetrics = null;
            if (gameVisible) {
                const stage = document.getElementById('stage').getBoundingClientRect();
                const reader = document.getElementById('reader').getBoundingClientRect();
                const hud = document.getElementById('hud').getBoundingClientRect();
                desktopMetrics = {
                    stageLeft: stage.left,
                    stageWidth: stage.width,
                    readerLeft: reader.left,
                    readerWidth: reader.width,
                    hudHeight: hud.height,
                    innerWidth: window.innerWidth,
                };
            }
            return { overflow, buttons, clipped, desktopMetrics };
        }"""
    )
    if info["overflow"]:
        failures.append(f"{label}: horizontal overflow detected")
    for b in info["buttons"]:
        if b["h"] < 44:
            failures.append(f"{label}: button {b['id']} height {b['h']:.1f}px < 44px")
        if b["w"] < 44:
            failures.append(f"{label}: button {b['id']} width {b['w']:.1f}px < 44px")
    if info["clipped"]:
        failures.append(f"{label}: clipped choice text detected: {info['clipped']}")
    if desktop and info["desktopMetrics"]:
        m = info["desktopMetrics"]
        if m["readerWidth"] > 660.5:
            failures.append(f"{label}: desktop reader width {m['readerWidth']:.1f}px > 660px")
        if m["stageWidth"] < m["innerWidth"] * 0.45:
            failures.append(f"{label}: desktop stage width too narrow: {m}")
        if m["readerLeft"] < m["stageLeft"] + m["stageWidth"] * 0.85:
            failures.append(f"{label}: desktop reader not right of stage: {m}")


def read_hud(page: Page) -> dict[str, Any]:
    return page.evaluate(
        """() => ({
            rank: document.getElementById('rank').textContent.trim(),
            Glory: Number(document.getElementById('stat-glory').textContent.trim()),
            Discipline: Number(document.getElementById('stat-discipline').textContent.trim()),
            Purse: Number(document.getElementById('stat-purse').textContent.trim()),
            Favour: Number(document.getElementById('stat-favour').textContent.trim()),
            Command: Number(document.getElementById('stat-command').textContent.trim()),
        })"""
    )


def discover_witness_routes(root: Path) -> dict[str, Any]:
    """Use Node to compute 4+ distinct ending route witnesses from shared/constants.js + shared/state.js."""
    script = """
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const root = process.argv[1];
const { STORY, N, SHOTS } = await import(pathToFileURL(resolve(root, 'shared/constants.js')).href);
const { fresh, choose, advance, view } = await import(pathToFileURL(resolve(root, 'shared/state.js')).href);

function rngFor(seed) {
  let x = seed >>> 0;
  return () => {
    x += 0x6d2b79f5;
    let t = Math.imul(x ^ (x >>> 15), x | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const styles = ['glory', 'discipline', 'command', 'favour', 'purse', 'chaos'];
function pref(choice, style, rng) {
  const d = choice.delta || {};
  const v = (k) => d[k] || 0;
  if (style === 'glory') return v('Glory') * 1.5 + v('Command') * 0.5 + v('Favour') * 0.25 + rng();
  if (style === 'discipline') return v('Discipline') * 1.5 + v('Command') + v('Glory') * 0.2 + rng();
  if (style === 'command') return v('Command') * 1.5 + v('Discipline') * 0.45 + v('Favour') * 0.2 + rng();
  if (style === 'favour') return v('Favour') * 1.25 + v('Command') * 0.4 + v('Glory') * 0.2 + rng();
  if (style === 'purse') return v('Purse') * 1.25 - v('Discipline') * 0.25 + rng();
  return rng() * 12 + Object.values(d).reduce((s, n) => s + n * (rng() - 0.45), 0);
}
const witnesses = new Map();
for (let run = 0; run < 4000 && witnesses.size < 4; run += 1) {
  const style = styles[run % styles.length];
  const rng = rngFor(2166136261 ^ run);
  let state = fresh();
  const path = [];
  while (state.phase !== 'end') {
    const opts = STORY.chapters[state.i].choices
      .map((c, k) => ({ c, k }))
      .filter(({ k }) => !view(state).choices[k].locked);
    const picked = opts.reduce((a, b) => (pref(b.c, style, rng) > pref(a.c, style, rng) ? b : a), opts[0]);
    path.push(picked.k);
    state = advance(choose(state, picked.k));
  }
  const end = STORY.endings[state.end];
  if (!witnesses.has(end.id)) witnesses.set(end.id, { id: end.id, title: end.title, path });
}
console.log(JSON.stringify({ N, shots: SHOTS.length, witnesses: [...witnesses.values()] }));
"""
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", script, str(root)],
        text=True,
        capture_output=True,
        check=True,
    )
    return json.loads(proc.stdout)


OBSERVER_INIT_SCRIPT = """
(() => {
  const obs = window.__eagleObserver = {
    speeches: [],
    cancels: 0,
    audioContexts: [],
    audioGains: [],
    scoreResponses: [],
  };

  if (window.speechSynthesis) {
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    const origCancel = window.speechSynthesis.cancel.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (utterance) => {
      obs.speeches.push({ text: utterance?.text || '', ts: Date.now() });
      try { return origSpeak(utterance); } catch { return undefined; }
    };
    window.speechSynthesis.cancel = () => {
      obs.cancels += 1;
      try { return origCancel(); } catch { return undefined; }
    };
  }

  const OrigAC = window.AudioContext || window.webkitAudioContext;
  if (OrigAC) {
    const WrappedAC = function(...args) {
      const ctx = new OrigAC(...args);
      obs.audioContexts.push(ctx);
      const createGain = ctx.createGain.bind(ctx);
      ctx.createGain = (...gainArgs) => {
        const node = createGain(...gainArgs);
        obs.audioGains.push(node.gain);
        return node;
      };
      return ctx;
    };
    WrappedAC.prototype = OrigAC.prototype;
    window.AudioContext = WrappedAC;
    if (window.webkitAudioContext) window.webkitAudioContext = WrappedAC;
  }

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const res = await origFetch(input, init);
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.includes('score.mp3')) {
      obs.scoreResponses.push({ url, status: res.status, ok: res.ok });
    }
    return res;
  };
})();
"""


def attach_error_listeners(page: Page, errors: list[str]) -> None:
    page.on("pageerror", lambda err: errors.append(f"pageerror: {err}"))
    page.on(
        "console",
        lambda msg: errors.append(f"console.{msg.type}: {msg.text}")
        if msg.type == "error"
        else None,
    )


def run_acceptance(root: Path) -> int:
    campaign = discover_witness_routes(root)
    n_chapters = campaign["N"]
    witnesses = campaign["witnesses"]
    if n_chapters < EXPECTED_CHAPTERS:
        missing = f"{n_chapters + 1}..{EXPECTED_CHAPTERS}"
        print("=== MISSING CHAPTERS REPORT ===")
        print(f"Expected {EXPECTED_CHAPTERS} chapters per spec; found {n_chapters} (missing chapters {missing}).")
    assert len(witnesses) >= 4, f"Expected at least 4 distinct ending witnesses, got {len(witnesses)}"

    server, base_url = start_server(root)
    errors: list[str] = []
    failures: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            )

            # 1. Mobile 390x844 portrait context
            mobile_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                has_touch=True,
                is_mobile=True,
            )
            mobile_ctx.add_init_script(OBSERVER_INIT_SCRIPT)
            page = mobile_ctx.new_page()
            attach_error_listeners(page, errors)

            print(f"[1/7] Hub & Chapter 1 check at 390x844 ({base_url})...")
            page.goto(base_url, wait_until="networkidle")
            assert page.locator("#hub").is_visible(), "Hub should be visible on initial load"
            assert not page.locator("#game").is_visible(), "Game should be hidden on initial load"
            assert "ANIMATED TALES" in page.locator("#hub").inner_text()
            assert "Golden" in page.locator("#hub-title").inner_text()
            assert page.locator(".coming").is_visible(), "Coming soon slot should be visible"
            wait_for_scene_ready(page, "Hub 390x844")
            check_layout_and_targets(page, "Hub 390x844", failures)

            # Tap Start -> Chapter 1
            page.locator("#start").tap()
            assert page.locator("#game").is_visible(), "Game should be visible after tapping #start"
            wait_for_scene_ready(page, "Chapter 1 390x844")
            check_layout_and_targets(page, "Chapter 1 390x844", failures)

            obs = page.evaluate("() => ({ speeches: window.__eagleObserver.speeches.length, states: window.__eagleObserver.audioContexts.map(c => c.state), scores: window.__eagleObserver.scoreResponses })")
            assert obs["speeches"] >= 1, "Chapter 1 narration speechSynthesis.speak was not triggered"
            assert any(s == "running" for s in obs["states"]), f"AudioContext did not unlock to running: {obs['states']}"
            assert any(r["ok"] for r in obs["scores"]), f"score.mp3 was not fetched OK: {obs['scores']}"

            hud_before = read_hud(page)
            assert hud_before == {"rank": "Recruit", "Glory": 20, "Discipline": 30, "Purse": 15, "Favour": 20, "Command": 10}, f"Unexpected initial HUD: {hud_before}"

            # Tap Choice 0: Glory +4, Favour +3, Command +2
            page.locator('#choices button.choice[data-k="0"]').tap()
            assert page.locator("#outcome-panel").is_visible(), "Outcome panel should appear after choice"
            assert page.locator("#outcome").inner_text().strip(), "Outcome text should be non-empty"
            feedback = page.locator("#feedback").inner_text().strip()
            for token in ("Glory +4", "Favour +3", "Command +2"):
                assert token in feedback, f"Missing '{token}' in feedback: '{feedback}'"
            hud_after = read_hud(page)
            assert hud_after["Glory"] == 24 and hud_after["Favour"] == 23 and hud_after["Command"] == 12, f"HUD arithmetic mismatch: {hud_after}"

            # 2. Mute toggle check
            print("[2/7] Mute toggle check...")
            cancels_before = page.evaluate("() => window.__eagleObserver.cancels")
            page.locator("#mute").tap()
            assert page.locator("#mute").get_attribute("aria-pressed") == "true"
            assert page.locator("#mute-label").inner_text().strip() == "SOUND OFF"
            mute_gain = page.evaluate("() => window.__eagleObserver.audioGains[0]?.value")
            assert mute_gain == 0, f"Mute should silence the master audio gain, got {mute_gain}"
            cancels_after = page.evaluate("() => window.__eagleObserver.cancels")
            assert cancels_after > cancels_before, "Mute toggle should cancel active speech"
            page.locator("#mute").tap()
            assert page.locator("#mute").get_attribute("aria-pressed") == "false"
            assert page.locator("#mute-label").inner_text().strip() == "SOUND ON"
            unmute_gain = page.evaluate("() => window.__eagleObserver.audioGains[0]?.value")
            assert unmute_gain == 1, f"Unmute should restore the master audio gain, got {unmute_gain}"

            # 3. New game confirmation + Low-command route to Chapter 3 + reload + Command gate
            print("[3/7] New game confirmation, low-command route to Ch 3, reload & Command gate...")
            page.locator("#home").tap()
            assert page.locator("#hub").is_visible()
            assert page.locator("#new").is_visible()

            page.once("dialog", lambda d: d.dismiss())
            page.locator("#new").tap()
            assert page.locator("#hub").is_visible(), "Dismissing New Game confirm should stay on hub"

            page.once("dialog", lambda d: d.accept())
            page.locator("#new").tap()
            assert page.locator("#game").is_visible(), "Accepting New Game confirm should start fresh game"
            assert page.locator("#chapter-number").inner_text().strip() == "CHAPTER 01"

            # Ch 1 choice 2 (Command stays 10)
            page.locator('#choices button.choice[data-k="2"]').tap()
            page.locator("#continue").tap()
            # Ch 2 choice 2 (Command stays 10)
            page.locator('#choices button.choice[data-k="2"]').tap()
            page.locator("#continue").tap()

            assert page.locator("#chapter-number").inner_text().strip() == "CHAPTER 03"
            assert page.locator("#chapter").inner_text().strip() == "The First Watch"
            hud_ch3 = read_hud(page)
            assert hud_ch3["Command"] == 10, f"Expected Command=10 on low-command route, got {hud_ch3}"

            gated_btn = page.locator('#choices button.choice[data-k="1"]')
            assert gated_btn.is_disabled(), "Command >= 14 choice should be disabled when Command=10"
            assert gated_btn.get_attribute("aria-disabled") == "true"
            assert "Command ≥ 14" in (gated_btn.text_content() or "")

            # Reload and verify persistence at Chapter 3
            page.reload(wait_until="networkidle")
            assert "Continue the story" in (page.locator("#start").text_content() or "")
            page.locator("#start").tap()
            assert page.locator("#chapter-number").inner_text().strip() == "CHAPTER 03"
            assert read_hud(page) == hud_ch3, "HUD stats did not persist across reload at Chapter 3"
            assert page.locator('#choices button.choice[data-k="1"]').is_disabled(), "Command gate did not remain locked after reload"

            # 4. Desktop 1280x800 layout check
            print("[4/7] Desktop 1280x800 layout check...")
            desktop_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
            desktop_ctx.add_init_script(OBSERVER_INIT_SCRIPT)
            dpage = desktop_ctx.new_page()
            attach_error_listeners(dpage, errors)
            dpage.goto(base_url, wait_until="networkidle")
            check_layout_and_targets(dpage, "Hub 1280x800", failures, desktop=True)
            dpage.locator("#start").click()
            wait_for_scene_ready(dpage, "Chapter 1 1280x800")
            check_layout_and_targets(dpage, "Chapter 1 1280x800", failures, desktop=True)
            desktop_ctx.close()

            # 5. Every scene, opening narration, 4 distinct endings, and restart confirmation
            print(f"[5/7] Playing 4 distinct ending routes across all {n_chapters} chapters...")
            seen_endings: set[str] = set()
            for r_idx, witness in enumerate(witnesses[:4]):
                page.evaluate("() => localStorage.clear()")
                page.goto(base_url, wait_until="networkidle")
                page.locator("#start").tap()

                for ch_idx, choice_k in enumerate(witness["path"]):
                    expected_ch = f"CHAPTER {ch_idx + 1:02d}"
                    assert page.locator("#chapter-number").inner_text().strip() == expected_ch
                    assert page.locator("#chapter").inner_text().strip(), f"Missing title at {expected_ch}"
                    assert page.locator("#prose").inner_text().strip(), f"Missing prose at {expected_ch}"
                    assert page.locator("#choices button.choice").count() >= 2, f"Fewer than 2 choices at {expected_ch}"

                    speeches_count = page.evaluate("() => window.__eagleObserver.speeches.length")
                    assert speeches_count >= ch_idx + 1, f"Missing opening narration speech at {expected_ch}"

                    # Sample canvas motion on every chapter during the first full route.
                    if r_idx == 0:
                        wait_for_scene_ready(page, f"Route 1 {expected_ch}")

                    page.locator(f'#choices button.choice[data-k="{choice_k}"]').tap()
                    assert page.locator("#outcome-panel").is_visible()
                    page.locator("#continue").tap()

                assert page.locator("#ending").is_visible(), f"Ending panel not visible for witness {witness['id']}"
                end_title = page.locator("#ending-title").inner_text().strip()
                assert end_title == witness["title"], f"Expected ending '{witness['title']}', got '{end_title}'"
                if not page.locator("#ending-verdict").inner_text().strip():
                    failures.append(f"Ending {witness['id']}: #ending-verdict is empty")
                assert page.locator("#ending-rank").inner_text().strip()
                seen_endings.add(end_title)
                print(f"  ✓ Route {r_idx + 1}: {end_title}")

            assert len(seen_endings) == 4, f"Expected 4 distinct endings, got {len(seen_endings)}"

            # 6. Restart confirmation from ending screen
            print("[6/7] Restart confirmation check...")
            page.once("dialog", lambda d: d.dismiss())
            page.locator("#restart").tap()
            assert page.locator("#ending").is_visible(), "Dismissing restart confirm should keep ending screen"

            page.once("dialog", lambda d: d.accept())
            page.locator("#restart").tap()
            assert page.locator("#chapter-number").inner_text().strip() == "CHAPTER 01"
            assert read_hud(page) == {"rank": "Recruit", "Glory": 20, "Discipline": 30, "Purse": 15, "Favour": 20, "Command": 10}

            # 7. Offline Service Worker reload check
            print("[7/7] Offline Service Worker reload check...")
            sw_ready = page.evaluate(
                """async () => {
                    if (!('serviceWorker' in navigator)) return false;
                    const reg = await navigator.serviceWorker.ready;
                    return Boolean(reg && reg.active);
                }"""
            )
            assert sw_ready, "Service Worker did not become ready"
            page.reload(wait_until="networkidle")
            mobile_ctx.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            assert page.locator("#hub").is_visible(), "Hub did not load while offline"
            page.locator("#start").tap()
            assert page.locator("#game").is_visible(), "Game did not open while offline"
            mobile_ctx.set_offline(False)

            mobile_ctx.close()
            browser.close()
    finally:
        server.shutdown()

    assert not errors, "Uncaught browser errors occurred:\n" + "\n".join(errors)

    print("\n=== PLAYWRIGHT ACCEPTANCE SUMMARY ===")
    print(f"Passed: Hub, Ch 1 feedback/HUD math, mute, Ch 3 reload & Command>=14 gate,")
    print(f"        390x844 & 1280x800 layout/no-clip, all {n_chapters} scenes & openings,")
    print(f"        4 distinct endings, restart confirmation, offline SW reload, 0 page errors.")

    if failures:
        print("\n=== FAIL-CLOSED CHECK FAILURES ===")
        for f in failures:
            print(f"FAIL: {f}")

    return 1 if (failures or n_chapters < EXPECTED_CHAPTERS) else 0


if __name__ == "__main__":
    site_root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path.cwd().resolve()
    sys.exit(run_acceptance(site_root))
