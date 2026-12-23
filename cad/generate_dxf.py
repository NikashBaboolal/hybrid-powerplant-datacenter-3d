"""Generates AutoCAD DXF R2010 drawings (Site Plot Plan + P&ID) from design_report.json."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import ezdxf
from ezdxf import enums

ROOT = Path(__file__).resolve().parents[1]
REPORT_PATH = ROOT / "docs" / "generated" / "design_report.json"
OUT_DIR = ROOT / "cad" / "exports"


def _setup_layers(doc: ezdxf.document.Drawing) -> None:
    layers = [
        ("BORDER", 7),
        ("ZONES", 252),
        ("ROADS", 254),
        ("GAS_OTSG", 30),
        ("CFB_BOILER", 1),
        ("STEAM_HP", 1),
        ("FEEDWATER", 5),
        ("CONDENSATE", 4),
        ("COOLING_WATER", 134),
        ("TURBINE", 5),
        ("ELECTRICAL", 6),
        ("DATA_CENTER", 3),
        ("CONTROLS", 170),
        ("TEXT_TAGS", 7),
        ("TITLE", 7),
    ]
    for name, color in layers:
        if name not in doc.layers:
            doc.layers.add(name, color=color)


def _draw_title_block(msp, x0: float, y0: float, w: float, title: str, dwg_no: str, rev: str = "A") -> None:
    h = 22.0
    msp.add_lwpolyline([(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h), (x0, y0)], dxfattribs={"layer": "BORDER"})
    msp.add_line((x0 + w * 0.62, y0), (x0 + w * 0.62, y0 + h), dxfattribs={"layer": "BORDER"})
    msp.add_line((x0 + w * 0.84, y0), (x0 + w * 0.84, y0 + h), dxfattribs={"layer": "BORDER"})
    msp.add_text(title, height=3.8, dxfattribs={"layer": "TITLE"}).set_placement((x0 + 4.0, y0 + 13.0))
    msp.add_text("Hybrid 140 MWe Power Plant + 60 MW IT Data Center (Tier III)", height=2.2, dxfattribs={"layer": "TEXT_TAGS"}).set_placement((x0 + 4.0, y0 + 5.0))
    msp.add_text(f"DWG: {dwg_no}", height=2.8, dxfattribs={"layer": "TITLE"}).set_placement((x0 + w * 0.64, y0 + 12.5))
    msp.add_text("UNITS: m / bar(a) / C", height=2.0, dxfattribs={"layer": "TEXT_TAGS"}).set_placement((x0 + w * 0.64, y0 + 5.0))
    msp.add_text(f"REV {rev}", height=3.0, dxfattribs={"layer": "TITLE"}).set_placement((x0 + w * 0.86, y0 + 12.0))
    msp.add_text("ISSUED FOR DESIGN", height=1.8, dxfattribs={"layer": "TEXT_TAGS"}).set_placement((x0 + w * 0.86, y0 + 5.0))


def _group_layer(group: str) -> str:
    return {
        "gas_otsg": "GAS_OTSG",
        "cfb_boiler": "CFB_BOILER",
        "steam_header": "STEAM_HP",
        "turbine": "TURBINE",
        "feedwater": "FEEDWATER",
        "cooling": "COOLING_WATER",
        "wtp": "CONDENSATE",
        "electrical": "ELECTRICAL",
        "data_center": "DATA_CENTER",
        "controls": "CONTROLS",
    }.get(group, "TEXT_TAGS")


def generate_plot_plan(report: dict, out_path: Path) -> None:
    doc = ezdxf.new("R2010")
    _setup_layers(doc)
    msp = doc.modelspace()
    layout = report["layout"]
    c = layout["campus"]

    # Sheet border
    msp.add_lwpolyline([
        (c["x_min"] - 12, c["y_min"] - 32),
        (c["x_max"] + 12, c["y_min"] - 32),
        (c["x_max"] + 12, c["y_max"] + 16),
        (c["x_min"] - 12, c["y_max"] + 16),
        (c["x_min"] - 12, c["y_min"] - 32),
    ], dxfattribs={"layer": "BORDER"})
    msp.add_lwpolyline([
        (c["x_min"], c["y_min"]),
        (c["x_max"], c["y_min"]),
        (c["x_max"], c["y_max"]),
        (c["x_min"], c["y_max"]),
        (c["x_min"], c["y_min"]),
    ], dxfattribs={"layer": "ROADS"})

    # Zone boxes
    for z in layout["zones"].values():
        x0, x1 = z["x"] - z["w"] / 2, z["x"] + z["w"] / 2
        y0, y1 = z["y"] - z["d"] / 2, z["y"] + z["d"] / 2
        msp.add_lwpolyline([(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)], dxfattribs={"layer": "ZONES"})
        msp.add_text(z["label"], height=2.6, dxfattribs={"layer": "ZONES"}).set_placement((x0 + 1.5, y1 - 3.8))

    # Grounded and elevated assets (clean centered/offset labels to prevent stacked overlaps)
    for a in layout["assets"]:
        lyr = _group_layer(a["group"])
        x, y = float(a["x"]), float(a["y"])
        if "r" in a and "sx" in a:
            hw, hd = float(a["sx"]) / 2, float(a["r"])
            msp.add_lwpolyline([(x - hw, y - hd), (x + hw, y - hd), (x + hw, y + hd), (x - hw, y + hd), (x - hw, y - hd)], dxfattribs={"layer": lyr})
        elif "r" in a:
            msp.add_circle((x, y), radius=float(a["r"]), dxfattribs={"layer": lyr})
        else:
            hw, hd = float(a["sx"]) / 2, float(a["sy"]) / 2
            msp.add_lwpolyline([(x - hw, y - hd), (x + hw, y - hd), (x + hw, y + hd), (x - hw, y + hd), (x - hw, y - hd)], dxfattribs={"layer": lyr})

        if a["type"] == "condenser":
            ty = y - 6.3
            th = 1.15
        elif a["type"] == "stg":
            ty = y + 1.0
            th = 1.35
        elif a["type"] == "fwh_bank":
            ty = y + (2.0 if "LP" in a["label"] else -2.2)
            th = 1.1
        else:
            ty = y + 0.5
            th = 1.3
        msp.add_text(a["tag"], height=th, dxfattribs={"layer": "TEXT_TAGS"}).set_placement(
            (x, ty + 0.6), align=enums.TextEntityAlignment.MIDDLE_CENTER
        )
        msp.add_text(a["label"], height=th * 0.8, dxfattribs={"layer": "TEXT_TAGS"}).set_placement(
            (x, ty - 1.2), align=enums.TextEntityAlignment.MIDDLE_CENTER
        )

    # North arrow
    nx, ny = c["x_max"] - 10, c["y_max"] + 4
    msp.add_line((nx, ny), (nx, ny + 8), dxfattribs={"layer": "TITLE"})
    msp.add_text("N", height=3.2, dxfattribs={"layer": "TITLE"}).set_placement((nx - 1.2, ny + 8.8))

    # Overall campus dimension
    dim = msp.add_linear_dim(base=(0, c["y_max"] + 8), p1=(c["x_min"], c["y_max"]), p2=(c["x_max"], c["y_max"]), dxfattribs={"layer": "TITLE"})
    dim.render()

    _draw_title_block(msp, c["x_min"] - 10, c["y_min"] - 30, 310.0, "MASTER SITE PLOT PLAN (290m x 190m)", "HYB-GEN-001")
    doc.saveas(out_path)


def _box(msp, cx: float, cy: float, w: float, h: float, title: str, subtitle: str, layer: str) -> None:
    x0, y0 = cx - w / 2, cy - h / 2
    msp.add_lwpolyline([(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h), (x0, y0)], dxfattribs={"layer": layer})
    msp.add_text(title, height=2.3, dxfattribs={"layer": "TEXT_TAGS"}).set_placement((x0 + 2.0, cy + 1.0))
    msp.add_text(subtitle, height=1.6, dxfattribs={"layer": "TEXT_TAGS"}).set_placement((x0 + 2.0, cy - 2.8))


def _valve_symbol(msp, x: float, y: float, layer: str = "STEAM_HP") -> None:
    s = 1.6
    msp.add_lwpolyline([(x - s, y - s), (x + s, y + s), (x + s, y - s), (x - s, y + s), (x - s, y - s)], dxfattribs={"layer": layer})


def generate_pid(report: dict, out_path: Path) -> None:
    doc = ezdxf.new("R2010")
    _setup_layers(doc)
    msp = doc.modelspace()

    normal = report["modes"][0]
    s_hdr = normal["streams"]["S01_HP_HDR"]

    # Sheet border (420 x 260 A3-proportioned schematic)
    msp.add_lwpolyline([(0, 0), (420, 0), (420, 260), (0, 260), (0, 0)], dxfattribs={"layer": "BORDER"})
    msp.add_text("SIMPLIFIED P&ID — REDUNDANT STEAM, FEEDWATER, MULTIFUEL, GRID & DATA CENTER", height=4.2, dxfattribs={"layer": "TITLE"}).set_placement((12, 246))

    # Gas & OTSG Trains (left lower)
    _box(msp, 36, 178, 44, 20, "10EKG10/20", "NG Import 2x100%", "GAS_OTSG")
    _box(msp, 36, 142, 44, 20, "10MBA10/20", "2x28 MW GT (N+1)", "GAS_OTSG")
    _box(msp, 96, 142, 44, 24, "10HAA10/20", f"2x OTSG {normal['otsg_steam_kg_s']:.1f} kg/s", "GAS_OTSG")
    msp.add_line((36, 168), (36, 152), dxfattribs={"layer": "GAS_OTSG"})
    msp.add_line((58, 142), (74, 142), dxfattribs={"layer": "GAS_OTSG"})

    # Coal / Biomass CFB Trains (left upper)
    _box(msp, 36, 218, 44, 18, "20HFA/HFB", "Coal + Biomass Feed", "CFB_BOILER")
    _box(msp, 96, 210, 44, 24, "20HAA10/20", f"2x CFB {normal['cfb_steam_kg_s']:.1f} kg/s", "CFB_BOILER")
    msp.add_line((58, 218), (74, 218), dxfattribs={"layer": "CFB_BOILER"})

    # Sectionalized HP Ring Steam Header
    msp.add_line((142, 224), (142, 128), dxfattribs={"layer": "STEAM_HP", "lineweight": 50})
    msp.add_line((146, 224), (146, 128), dxfattribs={"layer": "STEAM_HP", "lineweight": 50})
    _valve_symbol(msp, 142, 182, "STEAM_HP")
    _valve_symbol(msp, 146, 182, "STEAM_HP")
    msp.add_text("30LBA10/20 RING HDR", height=1.9, dxfattribs={"layer": "STEAM_HP"}).set_placement((124, 232))
    msp.add_text(f"{s_hdr['p_bar']:.0f} bar(a) / {s_hdr['t_c']:.0f} C", height=1.7, dxfattribs={"layer": "STEAM_HP"}).set_placement((124, 227.5))
    msp.add_line((118, 210), (142, 210), dxfattribs={"layer": "STEAM_HP"})
    msp.add_line((118, 142), (142, 142), dxfattribs={"layer": "STEAM_HP"})

    # Steam Turbines
    _box(msp, 198, 200, 48, 24, "30MAA10 (STG-1)", "42 MW HP/IP/LP", "TURBINE")
    _box(msp, 198, 152, 48, 24, "30MAA20 (STG-2)", "42 MW HP/IP/LP", "TURBINE")
    msp.add_line((146, 200), (174, 200), dxfattribs={"layer": "STEAM_HP"})
    msp.add_line((146, 152), (174, 152), dxfattribs={"layer": "STEAM_HP"})
    _valve_symbol(msp, 160, 200, "STEAM_HP")
    _valve_symbol(msp, 160, 152, "STEAM_HP")

    # Condensers & Cooling Tower (orthogonal Manhattan routing)
    _box(msp, 198, 108, 48, 20, "40MAG10/20", f"Cond 0.075 bar ({normal['condenser_duty_mwth']:.0f} MWth)", "CONDENSATE")
    msp.add_lwpolyline([(190, 188), (190, 118)], dxfattribs={"layer": "CONDENSATE"})
    msp.add_lwpolyline([(206, 140), (206, 118)], dxfattribs={"layer": "CONDENSATE"})
    _box(msp, 274, 62, 54, 22, "50PAC10..60", "6-Cell Hybrid CT (5+1)", "COOLING_WATER")
    msp.add_lwpolyline([(222, 108), (256, 108), (256, 73)], dxfattribs={"layer": "COOLING_WATER"})

    # Redundant Feedwater Loop (strictly orthogonal routing)
    _box(msp, 198, 62, 44, 18, "40LCB10/20/30", "3x50% CEPs", "CONDENSATE")
    _box(msp, 140, 62, 44, 18, "40LCD10/20", "LP FWH 1&2 (Byp)", "FEEDWATER")
    _box(msp, 96, 86, 44, 20, "40LAA10/20", "2x100% DA 4.2 bar", "FEEDWATER")
    _box(msp, 40, 86, 44, 20, "40LAC10/20/30", "3x50% VFD BFPs", "FEEDWATER")
    _box(msp, 40, 114, 44, 16, "40LAD10/20", "HP FWH 3&4 -> 207 C", "FEEDWATER")
    _box(msp, 140, 44, 44, 14, "40GCA10/20", "RO/EDI WTP + WHR", "CONDENSATE")

    msp.add_line((198, 98), (198, 71), dxfattribs={"layer": "CONDENSATE"})
    msp.add_line((176, 62), (162, 62), dxfattribs={"layer": "CONDENSATE"})
    msp.add_lwpolyline([(118, 62), (96, 62), (96, 76)], dxfattribs={"layer": "FEEDWATER"})
    msp.add_line((74, 86), (62, 86), dxfattribs={"layer": "FEEDWATER"})
    msp.add_line((40, 96), (40, 106), dxfattribs={"layer": "FEEDWATER"})
    # Final FW feed line up to OTSG & CFB
    msp.add_lwpolyline([(62, 114), (70, 114), (70, 204), (74, 204)], dxfattribs={"layer": "FEEDWATER"})
    msp.add_line((70, 136), (74, 136), dxfattribs={"layer": "FEEDWATER"})
    # WTP makeup into condenser hotwell (orthogonal)
    msp.add_lwpolyline([(162, 44), (228, 44), (228, 100), (222, 100)], dxfattribs={"layer": "CONDENSATE"})

    # Electrical & Data Center (right column, orthogonal bus bars)
    _box(msp, 294, 198, 52, 24, "60ABA10/20", "132 kV GIS Import/Export", "ELECTRICAL")
    _box(msp, 294, 152, 52, 22, "60BAT10/20", "2x100 MVA 132/33 kV", "ELECTRICAL")
    _box(msp, 368, 198, 54, 24, "70UPS10/20", "2N UPS + 15 min BESS", "ELECTRICAL")
    _box(msp, 368, 152, 54, 28, "70HDA10..40", f"60 MW IT ({normal['dc_total_mw']:.1f} MW Tot)", "DATA_CENTER")
    _box(msp, 368, 108, 54, 22, "70KCH10..60", "N+1 Chillers + DLC CDU", "COOLING_WATER")
    _box(msp, 294, 110, 52, 18, "80DCS10/20", "DCS / EPMS / DCIM", "CONTROLS")
    _box(msp, 368, 62, 54, 18, "60BKA10..60", "6x3 MW Black-Start", "ELECTRICAL")

    # Orthogonal electrical bus links
    msp.add_line((222, 200), (268, 200), dxfattribs={"layer": "ELECTRICAL"})
    msp.add_line((222, 152), (268, 152), dxfattribs={"layer": "ELECTRICAL"})
    msp.add_line((294, 186), (294, 163), dxfattribs={"layer": "ELECTRICAL"})
    msp.add_lwpolyline([(320, 152), (331, 152), (331, 198), (341, 198)], dxfattribs={"layer": "ELECTRICAL"})
    msp.add_line((331, 152), (341, 152), dxfattribs={"layer": "ELECTRICAL"})
    msp.add_line((368, 186), (368, 166), dxfattribs={"layer": "ELECTRICAL"})
    msp.add_line((368, 138), (368, 119), dxfattribs={"layer": "COOLING_WATER"})
    # DC WHR low-grade preheat link back to WTP (clean bottom corridor above title block)
    msp.add_lwpolyline([(395, 108), (406, 108), (406, 34), (140, 34), (140, 37)], dxfattribs={"layer": "COOLING_WATER"})

    _draw_title_block(msp, 12, 8, 396.0, "PROCESS & INSTRUMENTATION DIAGRAM (SCHEMATIC)", "HYB-PID-001")
    doc.saveas(out_path)


def main() -> int:
    report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    generate_plot_plan(report, OUT_DIR / "site_plot_plan.dxf")
    generate_pid(report, OUT_DIR / "plant_pid.dxf")
    print("DXF exports written to:", OUT_DIR)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
