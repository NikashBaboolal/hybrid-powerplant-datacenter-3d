"""Verification runner generating design_report.json, equipment/maintenance Markdown, and plots."""

from __future__ import annotations

import json
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sim.cycle_solver import default_operating_modes, solve_mode
from sim.layout import build_equipment_schedule, build_site_layout
from sim.model import ModeResult, PlantDesignBasis
from sim.plots import generate_all_plots
from sim.steam_tables import saturation_dome_points


def _check_layout_collisions(layout: Dict[str, Any]) -> List[str]:
    """2D XY footprint collision checker for all grounded assets."""
    assets = layout["assets"]
    issues: List[str] = []

    def _bbox(a: Dict[str, Any]) -> tuple[float, float, float, float]:
        z0 = float(a.get("z", 0.0))
        if "r" in a and "sx" in a:
            # Horizontal drum/deaerator cylinder along X
            hw, hd = float(a["sx"]) / 2.0, float(a["r"])
        elif "r" in a:
            hw = hd = float(a["r"])
        else:
            hw, hd = float(a["sx"]) / 2.0, float(a["sy"]) / 2.0
        return (a["x"] - hw, a["x"] + hw, a["y"] - hd, a["y"] + hd)

    for i in range(len(assets)):
        ai = assets[i]
        zi0 = float(ai.get("z", 0.0))
        zi1 = zi0 + float(ai.get("sz", ai.get("r", 2.0) * 2.0))
        xi0, xi1, yi0, yi1 = _bbox(ai)
        for j in range(i + 1, len(assets)):
            aj = assets[j]
            zj0 = float(aj.get("z", 0.0))
            zj1 = zj0 + float(aj.get("sz", aj.get("r", 2.0) * 2.0))
            # Allow vertical stacking (e.g., STG resting above Condenser mezzanine)
            if zi1 <= zj0 + 0.01 or zj1 <= zi0 + 0.01:
                continue
            xj0, xj1, yj0, yj1 = _bbox(aj)
            ox = min(xi1, xj1) - max(xi0, xj0)
            oy = min(yi1, yj1) - max(yi0, yj0)
            if ox > 0.05 and oy > 0.05:
                issues.append(f"COLLISION: {ai['tag']} overlaps {aj['tag']} by {ox:.2f}m x {oy:.2f}m")
    return issues


def _render_equipment_md(items: list) -> str:
    lines = [
        "# Equipment schedule",
        "",
        "Generated from `sim/layout.py` by `sim/verify_plant.py`. Do not edit by hand.",
        "",
        "| Tag | Equipment | Redundancy | Qty (Inst/Req) | Rated Capacity | Design P/T | Isolation Valves | Online Maint. |",
        "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for it in items:
        lines.append(
            f"| `{it.tag}` | {it.name} | {it.redundancy.value} | {it.quantity_installed}/{it.quantity_required} "
            f"| {it.rated_capacity} | {it.design_p_t} | {it.isolation_valves} | {'Yes' if it.online_maintainable else 'No'} |"
        )
    return "\n".join(lines) + "\n"


def _render_maintenance_md(results: List[ModeResult]) -> str:
    lines = [
        "# Operating modes and maintenance matrix",
        "",
        "Generated from real IAPWS-IF97 solutions by `sim/verify_plant.py`. Do not edit by hand.",
        "",
        "| Mode | Isolated Tags | GT (MW) | STG (MW) | Aux (MW) | DC Total (MW) | PUE | Grid Net (MW) | Eff (%) | Fossil CO2 (t/h) | HP Steam (kg/s) | OTSG Pinch (C) | LP x | Status |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for r in results:
        iso = ", ".join(f"`{t}`" for t in r.isolated_tags) if r.isolated_tags else "None"
        status = "PASS" if r.feasible else "FAIL"
        pinch_str = f"{r.otsg_min_pinch_c:.1f}" if r.otsg_steam_kg_s > 0.0 else "N/A"
        lines.append(
            f"| **{r.label}** | {iso} | {r.gt_gen_mw:.1f} | {r.stg_gen_mw:.1f} | {r.plant_aux_mw:.1f} "
            f"| {r.dc_total_mw:.1f} | {r.dc_pue:.3f} | {r.grid_net_mw:+.1f} | {r.plant_net_lhv_eff_pct:.1f} "
            f"| {r.fossil_co2_t_h:.1f} | {r.total_hp_steam_kg_s:.1f} | {pinch_str} | {r.stg_exhaust_quality:.3f} | {status} |"
        )
    lines += ["", "## Detailed verification checks", ""]
    for r in results:
        lines.append(f"### {r.label} (`{r.mode_id}`)")
        if r.maintenance_task:
            lines.append(f"Maintenance task: {r.maintenance_task}.")
        lines.append("")
        lines.append("| Check | Actual | Limit | Unit | Result |")
        lines.append("| --- | --- | --- | --- | --- |")
        for c in r.checks:
            if c.name in ("OTSG min pinch point", "OTSG stack temp floor") and r.otsg_steam_kg_s <= 0.0:
                lines.append(f"| {c.name} | N/A (offline) | {c.limit} | {c.unit} | PASS |")
            elif c.name in ("CFB stack vs acid dew point", "CFB turndown load") and r.cfb_steam_kg_s <= 0.0:
                lines.append(f"| {c.name} | N/A (offline) | {c.limit} | {c.unit} | PASS |")
            else:
                lines.append(f"| {c.name} | {c.actual:.5g} | {c.limit} | {c.unit} | {'PASS' if c.passed else 'FAIL'} |")
        lines.append("")
    return "\n".join(lines) + "\n"


def _render_stream_table_md(normal: ModeResult) -> str:
    lines = [
        "# Design-case steam and feedwater stream table",
        "",
        f"Mode: `{normal.mode_id}` (`{normal.label}`), generated by `sim/verify_plant.py`.",
        "",
        "| Stream | Description | Fluid | P (bar a) | T (C) | h (kJ/kg) | s (kJ/kg-K) | Flow (kg/s) | Quality |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for st in normal.streams.values():
        q = f"{st.quality:.3f}" if st.quality is not None else "-"
        lines.append(
            f"| `{st.tag}` | {st.description} | {st.fluid} | {st.p_bar:.3f} | {st.t_c:.1f} "
            f"| {st.h_kj_kg:.1f} | {st.s_kj_kgk:.4f} | {st.mass_flow_kg_s:.2f} | {q} |"
        )
    return "\n".join(lines) + "\n"


def main() -> int:
    basis = PlantDesignBasis()
    modes = default_operating_modes()
    results = [solve_mode(m, basis) for m in modes]
    equipment = build_equipment_schedule(basis)
    layout = build_site_layout()
    collisions = _check_layout_collisions(layout)
    dome = saturation_dome_points()

    # Enforce datasheet peak-duty margins structurally against solved operating modes
    datasheet_checks: List[str] = []
    peak_gas_t_h = max(r.gas_t_h for r in results)
    peak_hdr_t_h = max(r.total_hp_steam_kg_s * 3.6 for r in results)
    peak_ct_mwth = max(r.condenser_duty_mwth for r in results)
    peak_otsg_each_t_h = max(r.otsg_steam_kg_s * 3.6 / 2.0 for r in results)
    peak_cond_single_mwth = max(r.condenser_duty_mwth for r in results if "40MAG20" in r.isolated_tags)
    if peak_gas_t_h > 15.8:
        datasheet_checks.append(f"Gas skid under-rated: peak {peak_gas_t_h:.2f} > 15.8 t/h")
    if peak_hdr_t_h > 330.0:
        datasheet_checks.append(f"HP ring header under-rated: peak {peak_hdr_t_h:.1f} > 330.0 t/h")
    if peak_ct_mwth > 140.0:
        datasheet_checks.append(f"CT 5-cell N+1 under-rated: peak {peak_ct_mwth:.1f} > 140.0 MWth")
    if peak_otsg_each_t_h > 72.0:
        datasheet_checks.append(f"OTSG under-rated: peak {peak_otsg_each_t_h:.1f} > 72.0 t/h each")
    if peak_cond_single_mwth > 105.0:
        datasheet_checks.append(f"Single condenser dump under-rated: peak {peak_cond_single_mwth:.1f} > 105.0 MWth")

    # Build JSON report shared by CAD, DXF, Docs, and Three.js viewer
    report = {
        "project": "hybrid-powerplant-datacenter-3d",
        "basis": asdict(basis),
        "layout": layout,
        "saturation_dome": dome,
        "equipment": [
            {**asdict(e), "discipline": e.discipline.value, "redundancy": e.redundancy.value}
            for e in equipment
        ],
        "modes": [asdict(r) for r in results],
        "layout_collisions": collisions,
        "datasheet_failures": datasheet_checks,
        "all_checks_passed": all(r.feasible for r in results) and len(collisions) == 0 and len(datasheet_checks) == 0,
    }

    gen_dir = ROOT / "docs" / "generated"
    gen_dir.mkdir(parents=True, exist_ok=True)
    web_data_dir = ROOT / "web" / "public" / "data"
    web_data_dir.mkdir(parents=True, exist_ok=True)

    json_text = json.dumps(report, indent=2)
    (gen_dir / "design_report.json").write_text(json_text, encoding="utf-8")
    (web_data_dir / "design_report.json").write_text(json_text, encoding="utf-8")

    (gen_dir / "equipment-schedule.md").write_text(_render_equipment_md(equipment), encoding="utf-8")
    (gen_dir / "maintenance-matrix.md").write_text(_render_maintenance_md(results), encoding="utf-8")
    (gen_dir / "stream-table.md").write_text(_render_stream_table_md(results[0]), encoding="utf-8")

    generate_all_plots(results, dome, ROOT / "docs" / "images")

    print("=== VERIFICATION SUMMARY ===")
    for r in results:
        failed = [c for c in r.checks if not c.passed]
        tag = "PASS" if r.feasible else f"FAIL ({len(failed)})"
        print(
            f"[{tag:10s}] {r.mode_id:24s} | GT={r.gt_gen_mw:4.1f} STG={r.stg_gen_mw:4.1f} "
            f"Aux={r.plant_aux_mw:4.1f} DC={r.dc_total_mw:4.1f} (PUE {r.dc_pue:.3f}) "
            f"Grid={r.grid_net_mw:+6.1f} MW | Eff={r.plant_net_lhv_eff_pct:4.1f}% "
            f"Pinch={r.otsg_min_pinch_c:5.1f}C x={r.stg_exhaust_quality:.3f} dump={r.steam_dump_kg_s:.2f}"
        )
        for c in failed:
            print(f"    -> FAILED: {c.name} actual={c.actual:.5g} limit={c.limit} {c.unit}")

    if collisions:
        for col in collisions:
            print(f"[FAIL      ] {col}")
    else:
        print("[PASS      ] Site layout 3D footprint collision check: 0 overlaps")

    if datasheet_checks:
        for df in datasheet_checks:
            print(f"[FAIL      ] {df}")
    else:
        print(
            f"[PASS      ] Datasheet peak margins: gas={peak_gas_t_h:.1f}/15.8 t/h, "
            f"hdr={peak_hdr_t_h:.1f}/330 t/h, CT={peak_ct_mwth:.1f}/140 MWth, "
            f"OTSG={peak_otsg_each_t_h:.1f}/72 t/h, dump={peak_cond_single_mwth:.1f}/105 MWth"
        )

    return 0 if report["all_checks_passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
