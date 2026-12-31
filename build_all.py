#!/usr/bin/env python3
"""
Build script for Pax Ferrea Studio (Windows standalone .exe, Portable .zip, Legal Setup Installer).
Note: Python + Pillow are ONLY used here at build time. The resulting PaxFerreaStudio.exe
is 100% standalone on Windows 10/11 (.NET Framework 4.8 + bundled WebView2 DLLs).
"""
from __future__ import annotations

import argparse
import json
import math
import pathlib
import shutil
import subprocess
import zipfile

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent
SHELL_DIR = ROOT / "shell"
WEB_DIR = ROOT / "web"
INST_DIR = ROOT / "installer"
BUILD_DIR = ROOT / "build"
DIST_DIR = ROOT / "dist"
PORTABLE_DIR = DIST_DIR / "portable"

CSC = pathlib.Path(r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe")
WEBVIEW2_CANDIDATES = [
    pathlib.Path(r"C:\Program Files\Microsoft Office\root\Office16\ADDINS\Microsoft Power Query for Excel Integrated\bin"),
    pathlib.Path(r"C:\Users\Respe\.gemini\antigravity\worktrees\continent_test\fix_focus_app_blurry\apps\focus_studio\dist"),
]
WEBVIEW2_DLLS = ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll")

DPI_MANIFEST = """<?xml version="1.0" encoding="utf-8"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1">
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2, PerMonitor</dpiAwareness>
    </windowsSettings>
  </application>
</assembly>
"""


def find_webview2_bin() -> pathlib.Path:
    for c in WEBVIEW2_CANDIDATES:
        if all((c / d).is_file() for d in WEBVIEW2_DLLS):
            return c
    raise FileNotFoundError("WebView2 DLLs not found in known locations.")


def generate_logo_and_ico() -> tuple[pathlib.Path, pathlib.Path]:
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    assets_dir = WEB_DIR / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)

    size = 512
    custom_emblem = assets_dir / "pax_ferrea_emblem.png"
    logo_png = assets_dir / "logo.png"
    ico_path = BUILD_DIR / "pax_ferrea_studio.ico"
    if custom_emblem.is_file():
        src = Image.open(custom_emblem).convert("RGBA")
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        src.thumbnail((size - 24, size - 24), Image.Resampling.LANCZOS)
        ox = (size - src.width) // 2
        oy = (size - src.height) // 2
        canvas.paste(src, (ox, oy), src)
        canvas.save(logo_png, format="PNG")
        canvas.save(ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
        return logo_png, ico_path

    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded dark navy background
    draw.rounded_rectangle([16, 16, size - 16, size - 16], radius=96, fill=(14, 20, 32, 255), outline=(212, 175, 99, 255), width=16)
    # Inner brass compass ring
    cx = cy = size // 2
    draw.ellipse([86, 86, size - 86, size - 86], outline=(212, 175, 99, 255), width=12)
    draw.ellipse([120, 120, size - 120, size - 120], fill=(24, 34, 54, 255), outline=(240, 210, 140, 160), width=4)

    # 8-point star emblem
    pts = []
    for i in range(16):
        ang = (math.pi / 8.0) * i - math.pi / 2.0
        r = 162 if i % 2 == 0 else 66
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    draw.polygon(pts, fill=(212, 175, 99, 255), outline=(255, 241, 198, 255))
    draw.ellipse([cx - 32, cy - 32, cx + 32, cy + 32], fill=(14, 20, 32, 255), outline=(240, 210, 140, 255), width=6)

    logo_png = assets_dir / "logo.png"
    ico_path = BUILD_DIR / "pax_ferrea_studio.ico"
    img.save(logo_png, format="PNG")
    img.save(ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    return logo_png, ico_path


def run_csc(args: list[str], label: str) -> None:
    cmd = [str(CSC), "/nologo", "/optimize+", "/warn:4"] + args
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[FAIL] {label}")
        if res.stdout:
            print(res.stdout)
        if res.stderr:
            print(res.stderr)
        raise SystemExit(res.returncode)
    print(f"[OK] {label}")


def build_all() -> None:
    assert CSC.is_file(), f"csc.exe not found at {CSC}"
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    PORTABLE_DIR.mkdir(parents=True, exist_ok=True)
    BUILD_DIR.mkdir(parents=True, exist_ok=True)

    _, ico_path = generate_logo_and_ico()
    logo_png = WEB_DIR / "assets" / "logo.png"
    manifest_path = BUILD_DIR / "dpi_aware.manifest"
    manifest_path.write_text(DPI_MANIFEST, encoding="utf-8")

    wv2 = find_webview2_bin()
    for dll in WEBVIEW2_DLLS:
        shutil.copy2(wv2 / dll, PORTABLE_DIR / dll)

    shutil.copy2(ico_path, PORTABLE_DIR / "pax_ferrea_studio.ico")
    for doc in ("version.json", "LICENSE", "DISCLAIMER.md", "README.md", "CHANGELOG.md"):
        shutil.copy2(ROOT / doc, PORTABLE_DIR / doc)
    shutil.copytree(WEB_DIR, PORTABLE_DIR / "web")
    if (ROOT / "languages").is_dir():
        shutil.copytree(ROOT / "languages", PORTABLE_DIR / "languages")

    # 1. Compile main standalone EXE
    shell_sources = [str(p) for p in sorted(SHELL_DIR.glob("*.cs"))]
    exe_out = PORTABLE_DIR / "PaxFerreaStudio.exe"
    run_csc([
        "/target:winexe",
        f"/win32icon:{ico_path}",
        f"/win32manifest:{manifest_path}",
        f"/out:{exe_out}",
        f"/r:{PORTABLE_DIR / 'Microsoft.Web.WebView2.Core.dll'}",
        f"/r:{PORTABLE_DIR / 'Microsoft.Web.WebView2.WinForms.dll'}",
        "/r:System.dll",
        "/r:System.Drawing.dll",
        "/r:System.Windows.Forms.dll",
        "/r:System.Web.Extensions.dll",
        "/r:System.IO.Compression.dll",
        "/r:System.IO.Compression.FileSystem.dll",
    ] + shell_sources, "PaxFerreaStudio.exe")

    # 2. Compile Uninstaller
    uninst_out = PORTABLE_DIR / "Uninstall_PaxFerreaStudio.exe"
    run_csc([
        "/target:winexe",
        f"/win32icon:{ico_path}",
        f"/win32manifest:{manifest_path}",
        f"/resource:{logo_png},logo.png",
        f"/out:{uninst_out}",
        "/r:System.dll",
        "/r:System.Drawing.dll",
        "/r:System.Windows.Forms.dll",
        str(INST_DIR / "Uninstaller.cs"),
    ], "Uninstall_PaxFerreaStudio.exe")

    # 3. Create Portable ZIP & payload ZIP
    portable_zip = DIST_DIR / "PaxFerreaStudio_Portable.zip"
    with zipfile.ZipFile(portable_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(PORTABLE_DIR.rglob("*")):
            if f.is_file():
                zf.write(f, arcname=f.relative_to(PORTABLE_DIR))
    print(f"[OK] {portable_zip.name} ({portable_zip.stat().st_size / 1024:.1f} KB)")

    # 4. Compile single-file Setup Installer with embedded payload
    setup_exe = DIST_DIR / "PaxFerreaStudio_Setup.exe"
    run_csc([
        "/target:winexe",
        f"/win32icon:{ico_path}",
        f"/win32manifest:{manifest_path}",
        f"/resource:{portable_zip},app_payload.zip",
        f"/resource:{logo_png},logo.png",
        f"/out:{setup_exe}",
        "/r:System.dll",
        "/r:System.Drawing.dll",
        "/r:System.Windows.Forms.dll",
        "/r:System.IO.Compression.dll",
        "/r:System.IO.Compression.FileSystem.dll",
        "/r:Microsoft.CSharp.dll",
        str(INST_DIR / "SetupWizard.cs"),
    ], "PaxFerreaStudio_Setup.exe")
    print(f"[OK] {setup_exe.name} ({setup_exe.stat().st_size / 1024:.1f} KB)")


def bump_version(ver: str) -> None:
    vp = ROOT / "version.json"
    data = json.loads(vp.read_text(encoding="utf-8"))
    data["version"] = ver
    vp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[OK] Bumped version to {ver}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--bump", help="Bump version in version.json")
    args = ap.parse_args()
    if args.bump:
        bump_version(args.bump)
    build_all()
