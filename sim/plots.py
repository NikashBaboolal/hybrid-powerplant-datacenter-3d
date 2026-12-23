"""Engineering diagram generator (T-s, OTSG T-Q pinch, mode dispatch, energy balance)."""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

from sim.model import ModeResult


plt.rcParams.update({
    "figure.facecolor": "#0f172a",
    "axes.facecolor": "#1e293b",
    "axes.edgecolor": "#475569",
    "axes.labelcolor": "#e2e8f0",
    "text.color": "#f1f5f9",
    "xtick.color": "#cbd5e1",
    "ytick.color": "#cbd5e1",
    "grid.color": "#334155",
    "grid.alpha": 0.65,
    "font.size": 9.5,
})


def generate_all_plots(
    results: List[ModeResult],
    dome: List[Dict[str, float]],
    out_dir: Path,
) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    normal = results[0]

    # 1. T-s Diagram
    fig, ax = plt.subplots(figsize=(8.8, 5.6), dpi=160)
    ds = [p["s"] for p in dome]
    dt = [p["t"] for p in dome]
    ax.plot(ds, dt, color="#64748b", lw=1.6, ls="--", label="Water saturation dome (IAPWS-IF97)")
    cs = [p["s"] for p in normal.ts_curve_points]
    ct = [p["t"] for p in normal.ts_curve_points]
    ax.plot(cs, ct, color="#38bdf8", lw=2.5, marker="o", ms=3.8, label="Regenerative Rankine cycle (72 bar / 525 C)")
    offsets = {
        "Cond Hotwell": (8, 8),
        "DA Out": (-66, 10),
        "HP-FWH4": (-68, 12),
        "HP Header": (-78, 10),
        "STG Exhaust": (8, 6),
    }
    for p in normal.ts_curve_points[:-1]:
        if p["label"] in offsets:
            ax.annotate(
                f"{p['label']}\n({p['t']:.0f} C)",
                (p["s"], p["t"]),
                textcoords="offset points",
                xytext=offsets[p["label"]],
                fontsize=7.8,
                color="#e2e8f0",
                arrowprops={"arrowstyle": "-", "color": "#64748b", "lw": 0.7},
            )
    ax.set_ylim(-5, 585)
    ax.set_xlim(0.0, 9.1)
    ax.set_xlabel("Specific entropy s (kJ/kg·K)")
    ax.set_ylabel("Temperature T (C)")
    ax.set_title("T-s diagram: Normal export mode (72 bar(a), 525 C, 5-stage regeneration)")
    ax.grid(True)
    ax.legend(loc="upper left", facecolor="#0f172a", edgecolor="#475569")
    fig.tight_layout()
    fig.savefig(out_dir / "ts_diagram.png", dpi=160)
    plt.close(fig)

    # 2. OTSG T-Q Pinch Profile
    if normal.otsg_tq_profile:
        fig, ax = plt.subplots(figsize=(8.4, 5.0), dpi=160)
        q = [p["q_mw"] for p in normal.otsg_tq_profile]
        tg = [p["t_gas_c"] for p in normal.otsg_tq_profile]
        tw = [p["t_water_c"] for p in normal.otsg_tq_profile]
        ax.plot(q, tg, color="#f97316", lw=2.6, label=f"Flue gas ({normal.otsg_gas_in_c:.0f} -> {normal.otsg_stack_c:.0f} C)")
        ax.plot(q, tw, color="#0ea5e9", lw=2.6, label=f"Water / steam ({normal.fw_final_t_c:.0f} -> 525 C)")
        ax.fill_between(q, tw, tg, color="#f97316", alpha=0.14)
        min_pt = min(normal.otsg_tq_profile, key=lambda p: p["pinch_c"])
        ax.annotate(
            f"Min pinch = {min_pt['pinch_c']:.1f} C\n(at FW inlet)",
            xy=(min_pt["q_mw"], 0.5 * (min_pt["t_gas_c"] + min_pt["t_water_c"])),
            xytext=(min_pt["q_mw"] + 5.5, min_pt["t_gas_c"] + 150),
            arrowprops={"arrowstyle": "->", "color": "#facc15", "lw": 1.3},
            color="#facc15",
            fontweight="bold",
            fontsize=8.6,
        )
        ax.set_ylim(175, 815)
        ax.set_xlabel("Cumulative heat duty per OTSG (MWth)")
        ax.set_ylabel("Temperature (C)")
        ax.set_title("Drumless OTSG heat-recovery T-Q profile and pinch verification")
        ax.grid(True)
        ax.legend(loc="upper left", facecolor="#0f172a", edgecolor="#475569")
        fig.tight_layout()
        fig.savefig(out_dir / "otsg_tq_pinch.png", dpi=160)
        plt.close(fig)

    # 3. Mode Dispatch & N-1 Margin Stacked Chart
    fig, ax = plt.subplots(figsize=(10.6, 5.4), dpi=160)
    labels = [r.label.replace("Maint: ", "M: ") for r in results]
    x = np.arange(len(results))
    w = 0.36
    gt = np.array([r.gt_gen_mw for r in results])
    stg = np.array([r.stg_gen_mw for r in results])
    imp = np.array([r.grid_import_mw for r in results])
    dc = np.array([r.dc_total_mw for r in results])
    aux = np.array([r.plant_aux_mw for r in results])
    exp = np.array([r.grid_export_mw for r in results])

    ax.bar(x - w / 2, gt, width=w, color="#f59e0b", label="Gas turbines (MW)")
    ax.bar(x - w / 2, stg, width=w, bottom=gt, color="#0284c7", label="Steam turbines (MW)")
    ax.bar(x - w / 2, imp, width=w, bottom=gt + stg, color="#a855f7", label="Grid import (MW)")

    ax.bar(x + w / 2, dc, width=w, color="#10b981", label="Data Center load (MW)")
    ax.bar(x + w / 2, aux, width=w, bottom=dc, color="#64748b", label="Plant aux (MW)")
    ax.bar(x + w / 2, exp, width=w, bottom=dc + aux, color="#22d3ee", label="Grid export (MW)")

    ax.set_xticks(x)
    ax.set_xticklabels(labels, rotation=24, ha="right", fontsize=8.3)
    ax.set_ylim(0, 160)
    ax.set_ylabel("Power (MW)")
    ax.set_title("Electrical dispatch balance across all 9 operating and N-1 maintenance modes", pad=48)
    ax.grid(True, axis="y")
    ax.legend(
        ncol=3, loc="lower center", bbox_to_anchor=(0.5, 1.01),
        fontsize=8.2, facecolor="#0f172a", edgecolor="#475569", frameon=True,
    )
    fig.tight_layout()
    fig.savefig(out_dir / "mode_dispatch.png", dpi=160)
    plt.close(fig)

    # 4. Energy Balance Waterfall (Normal Export)
    fig, ax = plt.subplots(figsize=(8.6, 4.8), dpi=160)
    cats = [
        "Fuel LHV In",
        "Flue/Stack &\nGen Losses",
        "Condenser\nRejection",
        "Plant Aux\nLoad",
        "Data Center\n(IT+Cool+UPS)",
        "Grid\nExport",
    ]
    boiler_loss = normal.total_fuel_lhv_mwth - normal.gross_gen_mw - normal.condenser_duty_mwth + normal.dc_whr_mwth
    vals = [
        normal.total_fuel_lhv_mwth,
        -boiler_loss,
        -normal.condenser_duty_mwth,
        -normal.plant_aux_mw,
        -normal.dc_total_mw,
        -normal.grid_export_mw,
    ]
    colors = ["#f59e0b", "#64748b", "#0ea5e9", "#94a3b8", "#10b981", "#22d3ee"]
    bars = ax.bar(cats, [abs(v) for v in vals], color=colors, width=0.62)
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 4, f"{abs(v):.1f} MW", ha="center", fontsize=8.8)
    ax.set_ylabel("Energy flow (MW)")
    ax.set_title(f"Campus energy balance: Normal export (net plant eff. {normal.plant_net_lhv_eff_pct:.1f}% LHV, PUE {normal.dc_pue:.3f})")
    ax.grid(True, axis="y")
    fig.tight_layout()
    fig.savefig(out_dir / "energy_balance.png", dpi=160)
    plt.close(fig)
