"""Parametric 3D B-Rep CAD master model (Build123d / OpenCASCADE).

Scale: 1 mm model space = 1.0 m real site (1:1000 campus scale, 290 m x 190 m mat).
Matches sim/layout.py coordinates used by ezdxf Plot Plan and the Three.js viewer.
"""

from __future__ import annotations

from pathlib import Path

from build123d import (
    Box,
    Color,
    Compound,
    Cylinder,
    Pos,
    Rot,
    Sphere,
)

solids = []


def add_solid(shape, name: str, rgb: tuple[float, float, float]) -> None:
    s = shape
    s.label = name
    s.color = Color(*rgb)
    solids.append(s)


def box_at(x: float, y: float, z0: float, sx: float, sy: float, sz: float, name: str, rgb: tuple[float, float, float]) -> None:
    b = Pos(x, y, z0 + sz * 0.5) * Box(sx, sy, sz)
    add_solid(b, name, rgb)


def cyl_v(x: float, y: float, z0: float, r: float, h: float, name: str, rgb: tuple[float, float, float]) -> None:
    c = Pos(x, y, z0 + h * 0.5) * Cylinder(radius=r, height=h)
    add_solid(c, name, rgb)


def cyl_hx(x: float, y: float, z_c: float, r: float, length: float, name: str, rgb: tuple[float, float, float]) -> None:
    c = Pos(x, y, z_c) * Rot(0, 90, 0) * Cylinder(radius=r, height=length)
    add_solid(c, name, rgb)


# 0. Reinforced concrete campus mat slab (top surface at EXACT Z = 0.0)
box_at(0.0, 0.0, -3.0, 290.0, 190.0, 3.0, "Campus_Base_Slab", (0.62, 0.65, 0.70))

# ---- 1. Natural Gas Import Skid, 2x Gas Turbines & 2x Drumless OTSGs ----
box_at(-125.0, -58.0, 0.0, 14.0, 10.0, 0.8, "Gas_Skid_Pad", (0.45, 0.48, 0.52))
cyl_hx(-125.0, -60.5, 1.8, 1.0, 10.0, "Gas_Filter_Sep_A", (0.86, 0.49, 0.08))
cyl_hx(-125.0, -55.5, 1.8, 1.0, 10.0, "Gas_Filter_Sep_B", (0.86, 0.49, 0.08))

for idx, gy in enumerate((-54.0, -30.0), start=1):
    # GT inlet filter house + turbine enclosure + generator + exhaust diffuser
    box_at(-108.0, gy, 0.0, 5.5, 6.8, 7.2, f"GT{idx}_Air_Inlet", (0.68, 0.72, 0.76))
    cyl_hx(-99.5, gy, 3.0, 2.4, 11.2, f"GT{idx}_Casing", (0.94, 0.62, 0.09))
    box_at(-99.5, gy, 0.0, 10.8, 4.8, 0.6, f"GT{idx}_Base", (0.35, 0.38, 0.42))
    # OTSG drumless insulated module + transition seated on pier + bypass stack + main stack
    box_at(-75.0, gy, 0.0, 15.0, 9.2, 14.5, f"OTSG{idx}_Module", (0.88, 0.35, 0.08))
    box_at(-88.0, gy, 1.2, 11.0, 5.0, 5.0, f"OTSG{idx}_Transition", (0.68, 0.36, 0.16))
    box_at(-88.0, gy, 0.0, 1.6, 3.6, 1.2, f"OTSG{idx}_Trans_Pier", (0.48, 0.52, 0.56))
    cyl_v(-71.0, gy, 14.5, 1.45, 14.0, f"OTSG{idx}_Stack", (0.68, 0.72, 0.78))
    cyl_v(-85.0, gy, 6.2, 0.9, 13.0, f"OTSG{idx}_Bypass_Stack", (0.62, 0.66, 0.72))

# ---- 2. Coal Silos, Biomass Dome, 2x CFB Boilers, Baghouses & Twin-Flue Stack ----
for idx, sy in enumerate((24.0, 42.0), start=1):
    cyl_v(-128.0, sy, 0.0, 5.8, 19.0, f"Coal_Silo_{idx}", (0.44, 0.47, 0.52))
    cyl_v(-128.0, sy, 19.0, 6.1, 1.4, f"Coal_Silo_{idx}_Cap", (0.56, 0.59, 0.64))
    box_at(-110.0, sy, 11.0, 24.4, 2.0, 1.8, f"Coal_Conveyor_{idx}", (0.52, 0.56, 0.62))
    box_at(-110.0, sy, 0.0, 1.0, 1.8, 11.0, f"Coal_Conveyor_Trestle_{idx}", (0.46, 0.50, 0.56))

# Biomass Dome (ring wall + dome cap)
cyl_v(-124.0, 64.0, 0.0, 9.2, 5.0, "Biomass_Dome_Wall", (0.46, 0.50, 0.46))
hemi = Pos(-124.0, 64.0, 5.0) * Sphere(9.2)
slab_cut = Pos(-124.0, 64.0, -5.0) * Box(22.0, 22.0, 20.0)
add_solid(hemi - slab_cut, "Biomass_Dome_Cap", (0.10, 0.52, 0.25))

for idx, by in enumerate((24.0, 54.0), start=1):
    # CFB waterwall furnace + cyclone separator + backpass + baghouse
    box_at(-91.0, by, 0.0, 13.0, 11.0, 32.0, f"CFB{idx}_Furnace", (0.62, 0.14, 0.14))
    cyl_v(-81.2, by, 9.0, 3.0, 15.0, f"CFB{idx}_Cyclone", (0.76, 0.20, 0.18))
    box_at(-81.2, by, 0.0, 6.2, 6.2, 9.0, f"CFB{idx}_Dipleg_Support", (0.40, 0.43, 0.48))
    box_at(-75.2, by, 0.0, 5.4, 9.0, 22.0, f"CFB{idx}_Backpass", (0.50, 0.24, 0.22))
    box_at(-65.0, by, 0.0, 10.5, 11.0, 15.5, f"Baghouse_{idx}", (0.40, 0.46, 0.54))
    # Flue duct running north/south along baghouse line toward common twin-flue stack
    fy = 32.8 if idx == 1 else 45.2
    box_at(-63.5, fy, 11.0, 2.4, 6.6, 2.6, f"Flue_Duct_{idx}", (0.50, 0.54, 0.60))
    box_at(-63.5, fy, 0.0, 1.0, 1.0, 11.0, f"Flue_Duct_Pier_{idx}", (0.38, 0.42, 0.48))

cyl_v(-56.5, 39.0, 0.0, 3.1, 56.0, "Twin_Flue_Stack", (0.62, 0.66, 0.72))

# ---- 3. Main Sectionalized HP Steam Ring Header Pipe Rack ----
for ry in range(-45, 50, 15):
    box_at(-48.0, float(ry), 0.0, 6.8, 1.0, 9.0, f"Rack_Bent_{ry}", (0.36, 0.40, 0.46))
box_at(-48.0, 0.0, 9.0, 6.8, 100.0, 0.6, "Rack_Deck", (0.42, 0.46, 0.52))
# Color-coded header pipes seated tangent on top of Rack_Deck (Z = 9.6)
cyl_hx_y = lambda x, y0, zc, r, length, name, rgb: add_solid(
    Pos(x, y0 + length * 0.5, zc) * Rot(90, 0, 0) * Cylinder(radius=r, height=length), name, rgb
)
cyl_hx_y(-50.0, -50.0, 9.6 + 0.65, 0.65, 100.0, "HP_Steam_Ring_A", (0.88, 0.16, 0.16))
cyl_hx_y(-48.4, -50.0, 9.6 + 0.65, 0.65, 100.0, "HP_Steam_Ring_B", (0.88, 0.16, 0.16))
cyl_hx_y(-46.6, -50.0, 9.6 + 0.55, 0.55, 100.0, "HP_Feedwater_Hdr", (0.08, 0.48, 0.90))
cyl_hx_y(-45.1, -50.0, 9.6 + 0.45, 0.45, 100.0, "Gas_Supply_Hdr", (0.94, 0.62, 0.09))

# ---- 4. Turbine & Feedwater Hall (open cutaway steel frame!) ----
for idx, ty in enumerate((-16.0, 14.0), start=1):
    # Surface Condenser (divided waterbox) below STG
    box_at(-18.0, ty, 0.0, 13.5, 8.2, 6.0, f"Condenser_{idx}", (0.06, 0.62, 0.88))
    # Table-top pedestal piers supporting STG deck at Z = 6.5 (clear of condenser)
    box_at(-27.8, ty, 0.0, 3.6, 8.6, 6.5, f"STG{idx}_Pier_W", (0.42, 0.45, 0.50))
    box_at(-8.2, ty, 0.0, 3.6, 8.6, 6.5, f"STG{idx}_Pier_E", (0.42, 0.45, 0.50))
    box_at(-18.0, ty, 6.5, 25.0, 9.0, 0.8, f"STG{idx}_Table_Deck", (0.48, 0.52, 0.58))
    # Multistage STG casing seated tangent on Z = 7.3 deck
    cyl_hx(-26.5, ty, 7.3 + 1.5, 1.5, 4.4, f"STG{idx}_HP_Casing", (0.04, 0.45, 0.78))
    cyl_hx(-21.2, ty, 7.3 + 1.9, 1.9, 5.2, f"STG{idx}_IP_Casing", (0.05, 0.54, 0.86))
    box_at(-15.0, ty, 7.3, 6.8, 6.2, 5.4, f"STG{idx}_LP_Hood", (0.06, 0.62, 0.92))
    cyl_hx(-8.5, ty, 7.3 + 2.1, 2.1, 5.6, f"STG{idx}_Generator", (0.20, 0.34, 0.64))

# Elevated Spray-Tray Deaerators (EL +14.0 m for BFP NPSH, clear of STG decks and pipe rack)
for idx, dy in enumerate((-10.0, 10.0), start=1):
    box_at(-41.5, dy, 0.0, 1.6, 3.2, 11.7, f"DA{idx}_Saddle_W", (0.52, 0.56, 0.62))
    box_at(-34.1, dy, 0.0, 1.6, 3.2, 11.7, f"DA{idx}_Saddle_E", (0.52, 0.56, 0.62))
    cyl_hx(-37.8, dy, 14.0, 2.3, 11.5, f"Deaerator_{idx}_Tank", (0.28, 0.76, 0.98))
    cyl_v(-37.8, dy, 16.3, 1.15, 2.6, f"Deaerator_{idx}_Dome", (0.36, 0.82, 0.99))

# 3x50% CEPs & 3x50% BFPs
box_at(-2.0, -1.0, 0.0, 6.6, 9.6, 0.6, "CEP_Skid_Pad", (0.36, 0.40, 0.45))
for i, py in enumerate((-4.0, -1.0, 2.0), start=1):
    cyl_v(-3.6, py, 0.6, 0.65, 2.6, f"CEP_{i}", (0.04, 0.42, 0.66))
    cyl_hx(-0.8, py, 0.6 + 0.55, 0.55, 2.4, f"CEP_Motor_{i}", (0.14, 0.28, 0.50))

box_at(-34.0, -28.0, 0.0, 8.6, 10.4, 0.7, "BFP_Skid_Pad", (0.36, 0.40, 0.45))
for i, py in enumerate((-31.2, -28.0, -24.8), start=1):
    cyl_hx(-35.6, py, 0.7 + 0.85, 0.85, 3.6, f"BFP_{i}_Barrel", (0.11, 0.31, 0.85))
    cyl_hx(-31.6, py, 0.7 + 0.85, 0.85, 3.2, f"BFP_{i}_VFD_Motor", (0.18, 0.24, 0.48))

# LP & HP Feedwater Heater Strings (elevated frame)
for base_x, lbl, col in [(-34.0, "LP_FWH", (0.05, 0.57, 0.70)), (-22.0, "HP_FWH", (0.05, 0.46, 0.58))]:
    box_at(base_x, 28.0, 0.0, 7.6, 9.0, 6.0, f"{lbl}_Frame", (0.38, 0.42, 0.48))
    cyl_hx(base_x, 25.8, 6.0 + 1.25, 1.25, 7.4, f"{lbl}_String_A", col)
    cyl_hx(base_x, 30.2, 6.0 + 1.25, 1.25, 7.4, f"{lbl}_String_B", col)

# Integrated DCS / EPMS / DCIM Control Room
box_at(6.0, 24.0, 0.0, 14.0, 16.0, 8.5, "DCS_EPMS_Control_Room", (0.31, 0.27, 0.88))

# ---- 5. 6-Cell Hybrid Cooling Tower Bank (5+1 N+1) & WTP ----
box_at(-22.0, -64.0, 0.0, 44.0, 17.6, 2.0, "CT_Cold_Basin", (0.34, 0.40, 0.46))
box_at(-22.0, -64.0, 2.0, 42.6, 16.2, 8.0, "CT_Fill_Housing", (0.08, 0.65, 0.78))
for idx in range(6):
    cx = -39.5 + idx * 7.0
    cyl_v(cx, -64.0, 10.0, 2.7, 3.0, f"CT_Fan_Shroud_{idx+1}", (0.76, 0.82, 0.88))

# Water Treatment Plant (RO + EDI + Demin Tank)
box_at(10.0, -66.5, 0.0, 11.5, 9.5, 6.2, "WTP_RO_EDI_Building", (0.08, 0.72, 0.65))
cyl_v(10.0, -58.5, 0.0, 2.9, 6.8, "WTP_Demin_Tank", (0.58, 0.82, 0.80))

# ---- 6. 6x3 MW Black-Start Genset Yard ----
box_at(-18.0, 64.0, 0.0, 42.0, 13.6, 0.5, "BlackStart_Pad", (0.36, 0.39, 0.44))
for i in range(6):
    gx = -35.5 + i * 7.0
    box_at(gx, 64.0, 0.5, 5.2, 10.0, 4.6, f"BlackStart_Genset_{i+1}", (0.90, 0.70, 0.08))

# ---- 7. 132 kV GIS Switchyard & 2x100 MVA Transformers ----
box_at(42.0, -56.0, 0.0, 41.0, 33.0, 0.6, "Switchyard_Pad", (0.35, 0.37, 0.42))
box_at(42.0, -62.0, 0.6, 32.0, 12.0, 7.6, "GIS_132kV_Building", (0.46, 0.24, 0.88))
for gx in (28.0, 56.0):
    box_at(gx, -46.0, 0.6, 1.2, 1.2, 10.5, f"HV_Gantry_Leg_{int(gx)}", (0.60, 0.64, 0.70))
box_at(42.0, -46.0, 11.1, 29.2, 1.2, 1.1, "HV_Gantry_Beam", (0.66, 0.70, 0.76))

for idx, tx in enumerate((28.0, 48.0), start=1):
    box_at(tx, -32.0, 0.0, 7.8, 6.4, 5.6, f"TX{idx}_100MVA_Tank", (0.40, 0.18, 0.82))
    for bx in (-2.0, 0.0, 2.0):
        cyl_v(tx + bx, -32.0, 5.6, 0.35, 2.4, f"TX{idx}_Bushing_{bx}", (0.82, 0.84, 0.88))

# ---- 8. 60 MW IT Data Center Campus (4x15 MW Halls + 2N UPS/BESS + Chillers) ----
for tag, hx, hy, is_dlc, cutaway in [
    ("DC_H1_Air", 76.0, -6.0, False, False),
    ("DC_H2_Air", 76.0, 24.0, False, False),
    ("DC_H3_DLC", 116.0, -6.0, True, False),
    ("DC_H4_DLC_Cutaway", 116.0, 24.0, True, True),
]:
    col = (0.06, 0.58, 0.54) if is_dlc else (0.16, 0.38, 0.90)
    if cutaway:
        # Open-top cutaway showing 5 interior AI/HPC server rack rows!
        box_at(hx, hy, 0.0, 34.0, 24.0, 0.8, f"{tag}_Floor", (0.34, 0.38, 0.44))
        box_at(hx, hy - 11.5, 0.8, 34.0, 1.0, 9.2, f"{tag}_Wall_S", col)
        box_at(hx, hy + 11.5, 0.8, 34.0, 1.0, 9.2, f"{tag}_Wall_N", col)
        box_at(hx + 16.5, hy, 0.8, 1.0, 22.0, 9.2, f"{tag}_Wall_E", col)
        for ri in range(5):
            ry = hy - 8.0 + ri * 4.0
            box_at(hx - 1.0, ry, 0.8, 25.0, 1.8, 4.6, f"{tag}_Rack_Row_{ri+1}", (0.16, 0.20, 0.28))
            box_at(hx - 1.0, ry, 5.4, 25.0, 0.6, 0.6, f"{tag}_Busway_{ri+1}", (0.95, 0.55, 0.10))
    else:
        box_at(hx, hy, 0.0, 34.0, 24.0, 10.6, f"{tag}_Shell", col)
        for ci in range(4):
            cx = hx - 10.5 + ci * 7.0
            box_at(cx, hy, 10.6, 4.4, 15.0, 1.6, f"{tag}_Roof_AHU_{ci+1}", (0.68, 0.74, 0.82))

# 2N UPS + Li-ion BESS Vaults
for tag, uy in [("UPS_BESS_A", -6.0), ("UPS_BESS_B", 24.0)]:
    box_at(50.0, uy, 0.0, 12.0, 22.0, 7.8, tag, (0.95, 0.45, 0.10))

# N+1 Chillers & Adiabatic Dry Coolers Yard
box_at(96.0, 54.0, 0.0, 64.0, 17.6, 0.6, "DC_Chiller_Pad", (0.35, 0.39, 0.44))
for i in range(6):
    cx = 69.5 + i * 10.6
    box_at(cx, 54.0, 0.6, 8.2, 13.5, 5.8, f"DC_Chiller_Unit_{i+1}", (0.06, 0.56, 0.70))

part = Compound(children=solids, label="Hybrid_PowerPlant_DataCenter_1to1000")
result = part

if __name__ == "__main__":
    from build123d import export_step, export_stl

    out_dir = Path(__file__).resolve().parent / "exports"
    out_dir.mkdir(parents=True, exist_ok=True)
    export_step(part, str(out_dir / "plant_master.step"))
    export_stl(part, str(out_dir / "plant_master.stl"))
    print(f"Exported {len(solids)} solids to {out_dir}")
