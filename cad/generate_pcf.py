"""Generates spec-compliant ISOGEN PCF piping files from design_report.json.

Produces one .pcf file per major piping system under cad/exports/piping/ plus
a JSON manifest with velocity checks, BOM totals, and strict connectivity
validation. Coordinates use real site meters converted to millimeters
(1 m = 1000 mm; X = East, Y = North, Z = Up).

Compatible with ISOGEN-based plant tools: AVEVA E3D (Isodraft), Hexagon Smart 3D
(SmartPlant Isometrics / Spoolgen), Bentley OpenPlant, Autodesk AutoCAD Plant 3D,
CADMATIC, and CAESAR II.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
REPORT_PATH = ROOT / "docs" / "generated" / "design_report.json"
OUT_DIR = ROOT / "cad" / "exports" / "piping"

# ASME B16.9 Long-Radius 90-deg elbow center-to-end (mm), equal tee C-to-end (mm),
# approximate steel pipe ID (mm) and unit linear mass (kg/m) by pressure class.
LR_ELBOW_C2E_MM: Dict[int, float] = {
    150: 229.0,
    200: 305.0,
    250: 381.0,
    300: 457.0,
    350: 533.0,
    400: 610.0,
    600: 914.0,
    1200: 1829.0,
}

TEE_C2E_MM: Dict[int, float] = {
    150: 143.0,
    200: 178.0,
    250: 216.0,
    300: 254.0,
    350: 279.0,
    400: 305.0,
    600: 432.0,
    1200: 864.0,
}

VALVE_F2F_MM: Dict[int, float] = {
    150: 559.0,
    200: 660.0,
    250: 787.0,
    300: 838.0,
    350: 889.0,
    400: 991.0,
    600: 1143.0,
    1200: 1500.0,
}

FLANGE_LEN_MM: Dict[int, float] = {
    150: 100.0,
    200: 110.0,
    250: 120.0,
    300: 130.0,
    350: 140.0,
    400: 150.0,
    600: 180.0,
    1200: 220.0,
}

# Representative pipe ID (mm) and mass (kg/m) per (DN, piping_spec)
PIPE_PROPS: Dict[Tuple[int, str], Tuple[float, float]] = {
    (150, "A335-P91-CL900"): (139.0, 42.6),
    (200, "A335-P91-CL900"): (186.0, 64.6),
    (250, "A335-P91-CL900"): (232.0, 96.0),
    (300, "A335-P91-CL900"): (278.0, 132.0),
    (400, "A335-P91-CL900"): (364.0, 185.0),
    (150, "A106B-CL900"): (146.3, 36.4),
    (250, "A106B-CL900"): (242.9, 81.5),
    (250, "A106B-CL150"): (254.5, 60.3),
    (150, "A106B-CL300"): (154.1, 28.3),
    (200, "TP304L-CL150"): (202.7, 42.5),
    (1200, "A106B-CL150-CW"): (1194.0, 298.0),
}

Vec3 = Tuple[float, float, float]


def _sub(a: Vec3, b: Vec3) -> Vec3:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _add(a: Vec3, b: Vec3) -> Vec3:
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def _mul(a: Vec3, s: float) -> Vec3:
    return (a[0] * s, a[1] * s, a[2] * s)


def _dot(a: Vec3, b: Vec3) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _norm(a: Vec3) -> float:
    return math.sqrt(_dot(a, a))


def _unit(a: Vec3) -> Vec3:
    n = _norm(a)
    if n < 1e-6:
        raise ValueError(f"Zero-length vector: {a}")
    return (a[0] / n, a[1] / n, a[2] / n)


def _dist(a: Vec3, b: Vec3) -> float:
    return _norm(_sub(a, b))


def _pt_key(p: Vec3) -> Tuple[int, int, int]:
    return (round(p[0]), round(p[1]), round(p[2]))


@dataclass
class Component:
    ctype: str
    cid: int
    endpoints: List[Tuple[Vec3, int]]
    item_code: str
    spec: str
    category: str = "FABRICATION"
    skey: Optional[str] = None
    centre: Optional[Vec3] = None
    branch1: Optional[Tuple[Vec3, int]] = None
    angle: Optional[float] = None
    tag: Optional[str] = None
    length_m: float = 0.0


@dataclass
class PipelineModel:
    reference: str
    service: str
    spec: str
    dn: int
    design_p_bar: float
    design_t_c: float
    flow_kg_s: float
    fluid_density_kg_m3: float
    components: List[Component] = field(default_factory=list)
    materials: Dict[str, Tuple[str, float]] = field(default_factory=dict)
    tie_ins: Dict[Tuple[int, int, int], str] = field(default_factory=dict)
    _next_id: int = 1

    def next_id(self) -> int:
        cid = self._next_id
        self._next_id += 1
        return cid

    def register_mat(self, code: str, desc: str, weight_kg: float) -> None:
        if code not in self.materials:
            self.materials[code] = (desc, round(weight_kg, 2))

    def _pipe_code(self, dn: int) -> str:
        _, wt_per_m = PIPE_PROPS[(dn, self.spec)]
        code = f"PIPE-DN{dn}-{self.spec}"
        self.register_mat(code, f"PIPE DN{dn} {self.spec} SEAMLESS", wt_per_m)
        return code

    def _elbow_code(self, dn: int) -> str:
        _, wt_per_m = PIPE_PROPS[(dn, self.spec)]
        code = f"ELB90-DN{dn}-{self.spec}"
        wt = wt_per_m * (math.pi * 0.5 * LR_ELBOW_C2E_MM[dn] / 1000.0) * 1.15
        self.register_mat(code, f"ELBOW 90 DEG LR BW DN{dn} {self.spec}", wt)
        return code

    def _tee_code(self, dn: int, branch_dn: int) -> str:
        _, wt_per_m = PIPE_PROPS[(dn, self.spec)]
        code = f"TEE-DN{dn}x{branch_dn}-{self.spec}"
        wt = wt_per_m * (3.0 * TEE_C2E_MM[dn] / 1000.0) * 1.25
        tag = "EQUAL" if dn == branch_dn else "REDUCING"
        self.register_mat(code, f"TEE {tag} BW DN{dn}x{branch_dn} {self.spec}", wt)
        return code

    def _valve_code(self, dn: int, skey: str) -> str:
        _, wt_per_m = PIPE_PROPS[(dn, self.spec)]
        end_lbl = "FLG" if skey.endswith("FL") else "BW"
        code = f"VLV-GATE-{end_lbl}-DN{dn}-{self.spec}"
        wt = wt_per_m * (VALVE_F2F_MM[dn] / 1000.0) * 3.8
        self.register_mat(code, f"VALVE GATE ISOLATION {end_lbl} DN{dn} {self.spec}", wt)
        return code

    def _flange_code(self, dn: int) -> str:
        _, wt_per_m = PIPE_PROPS[(dn, self.spec)]
        code = f"FLG-WN-DN{dn}-{self.spec}"
        wt = wt_per_m * (FLANGE_LEN_MM[dn] / 1000.0) * 2.4
        self.register_mat(code, f"FLANGE WELD NECK RF DN{dn} {self.spec}", wt)
        return code

    def add_pipe(self, p0: Vec3, p1: Vec3, dn: int) -> None:
        dist_mm = _dist(p0, p1)
        if dist_mm < 1.0:
            raise ValueError(f"{self.reference}: zero-length pipe {p0} -> {p1}")
        self.components.append(
            Component(
                ctype="PIPE",
                cid=self.next_id(),
                endpoints=[(p0, dn), (p1, dn)],
                item_code=self._pipe_code(dn),
                spec=self.spec,
                category="FABRICATION",
                length_m=dist_mm / 1000.0,
            )
        )

    def add_elbow(self, p_in: Vec3, corner: Vec3, p_out: Vec3, dn: int) -> None:
        self.components.append(
            Component(
                ctype="ELBOW",
                cid=self.next_id(),
                endpoints=[(p_in, dn), (p_out, dn)],
                centre=corner,
                angle=90.0,
                skey="ELBW",
                item_code=self._elbow_code(dn),
                spec=self.spec,
                category="FABRICATION",
            )
        )

    def add_tee(self, p_in: Vec3, centre: Vec3, p_out: Vec3, p_branch: Vec3, dn: int, branch_dn: int) -> None:
        self.components.append(
            Component(
                ctype="TEE",
                cid=self.next_id(),
                endpoints=[(p_in, dn), (p_out, dn)],
                centre=centre,
                branch1=(p_branch, branch_dn),
                skey="TEBW",
                item_code=self._tee_code(dn, branch_dn),
                spec=self.spec,
                category="FABRICATION",
            )
        )

    def add_valve(self, p0: Vec3, p1: Vec3, dn: int, tag: str, flanged: bool = False) -> None:
        skey = "VGFL" if flanged else "VGBW"
        self.components.append(
            Component(
                ctype="VALVE",
                cid=self.next_id(),
                endpoints=[(p0, dn), (p1, dn)],
                centre=_mul(_add(p0, p1), 0.5),
                skey=skey,
                item_code=self._valve_code(dn, skey),
                spec=self.spec,
                category="ERECTION",
                tag=tag,
            )
        )

    def add_flange(self, p0: Vec3, p1: Vec3, dn: int) -> None:
        self.components.append(
            Component(
                ctype="FLANGE",
                cid=self.next_id(),
                endpoints=[(p0, dn), (p1, dn)],
                skey="FLWN",
                item_code=self._flange_code(dn),
                spec=self.spec,
                category="FABRICATION",
            )
        )

    def route(
        self,
        waypoints_m: List[Vec3],
        dn: int,
        start_tie: str,
        end_tie: str,
        start_flange: bool = True,
        end_flange: bool = True,
        valve_specs: Optional[List[Tuple[int, float, str, bool]]] = None,
    ) -> None:
        """Routes orthogonal pipe segments in site meters with exact LR elbows, flanges, and valves.

        valve_specs: list of (segment_index, frac_along_segment, tag, flanged).
        """
        pts = [(p[0] * 1000.0, p[1] * 1000.0, p[2] * 1000.0) for p in waypoints_m]
        n = len(pts)
        if n < 2:
            raise ValueError("Need at least 2 waypoints")

        self.tie_ins[_pt_key(pts[0])] = start_tie
        self.tie_ins[_pt_key(pts[-1])] = end_tie

        # Precompute elbow tangent trim per interior vertex
        r_elb = LR_ELBOW_C2E_MM[dn]
        seg_starts: List[Vec3] = []
        seg_ends: List[Vec3] = []
        for i in range(n - 1):
            d_vec = _unit(_sub(pts[i + 1], pts[i]))
            s_pt = pts[i] if i == 0 else _add(pts[i], _mul(d_vec, r_elb))
            e_pt = pts[i + 1] if i == n - 2 else _sub(pts[i + 1], _mul(d_vec, r_elb))
            if _dist(s_pt, e_pt) < 50.0:
                raise ValueError(f"{self.reference}: segment {i} too short after elbow trim")
            seg_starts.append(s_pt)
            seg_ends.append(e_pt)

        # Group valves by segment
        valves_by_seg: Dict[int, List[Tuple[float, str, bool]]] = {}
        for seg_idx, frac, tag, flanged in valve_specs or []:
            valves_by_seg.setdefault(seg_idx, []).append((frac, tag, flanged))

        for i in range(n - 1):
            p_cur = seg_starts[i]
            p_end = seg_ends[i]
            d_vec = _unit(_sub(p_end, p_cur))
            seg_len = _dist(p_cur, p_end)

            # Start flange at tie-in
            if i == 0 and start_flange:
                f_end = _add(p_cur, _mul(d_vec, FLANGE_LEN_MM[dn]))
                self.add_flange(p_cur, f_end, dn)
                p_cur = f_end

            # Reserve space for end flange on last segment
            eff_end = p_end
            end_flg_start = None
            if i == n - 2 and end_flange:
                end_flg_start = _sub(p_end, _mul(d_vec, FLANGE_LEN_MM[dn]))
                eff_end = end_flg_start

            # Insert inline valves sorted along segment
            for frac, tag, flanged in sorted(valves_by_seg.get(i, []), key=lambda t: t[0]):
                v_center = _add(seg_starts[i], _mul(d_vec, seg_len * frac))
                v_half = VALVE_F2F_MM[dn] * 0.5
                v0 = _sub(v_center, _mul(d_vec, v_half))
                v1 = _add(v_center, _mul(d_vec, v_half))
                # If flanged valve, insert mating weld-neck flanges on both sides
                if flanged:
                    fl_len = FLANGE_LEN_MM[dn]
                    f0_start = _sub(v0, _mul(d_vec, fl_len))
                    f1_end = _add(v1, _mul(d_vec, fl_len))
                    if _dist(p_cur, f0_start) < 20.0 or _dist(f1_end, eff_end) < 20.0:
                        raise ValueError(f"{self.reference}: insufficient room for flanged valve {tag}")
                    self.add_pipe(p_cur, f0_start, dn)
                    self.add_flange(f0_start, v0, dn)
                    self.add_valve(v0, v1, dn, tag=tag, flanged=True)
                    self.add_flange(v1, f1_end, dn)
                    p_cur = f1_end
                else:
                    if _dist(p_cur, v0) < 20.0 or _dist(v1, eff_end) < 20.0:
                        raise ValueError(f"{self.reference}: insufficient room for BW valve {tag}")
                    self.add_pipe(p_cur, v0, dn)
                    self.add_valve(v0, v1, dn, tag=tag, flanged=False)
                    p_cur = v1

            if _dist(p_cur, eff_end) >= 20.0:
                self.add_pipe(p_cur, eff_end, dn)
            else:
                raise ValueError(f"{self.reference}: residual spool too short on seg {i}")

            if end_flg_start is not None:
                self.add_flange(end_flg_start, p_end, dn)

            if i < n - 2:
                self.add_elbow(seg_ends[i], pts[i + 1], seg_starts[i + 1], dn)

    def add_header_with_branches(
        self,
        header_p0_m: Vec3,
        header_p1_m: Vec3,
        dn: int,
        start_tie: str,
        end_tie: str,
        branches: List[Tuple[Vec3, Vec3, int, str, str]],
        bus_tie_valves: Optional[List[Tuple[float, str]]] = None,
    ) -> None:
        """Builds a straight header with exact tees and orthogonal branches.

        branches: list of (tee_center_m, branch_end_m, branch_dn, branch_tag, valve_tag).
        """
        p0 = _mul(header_p0_m, 1000.0)
        p1 = _mul(header_p1_m, 1000.0)
        d_hdr = _unit(_sub(p1, p0))
        hdr_len = _dist(p0, p1)
        self.tie_ins[_pt_key(p0)] = start_tie
        self.tie_ins[_pt_key(p1)] = end_tie

        events: List[Tuple[float, str, object]] = []
        for tc_m, be_m, b_dn, b_tag, v_tag in branches:
            tc = _mul(tc_m, 1000.0)
            proj = _dot(_sub(tc, p0), d_hdr)
            events.append((proj, "tee", (tc, _mul(be_m, 1000.0), b_dn, b_tag, v_tag)))
        for frac, v_tag in bus_tie_valves or []:
            events.append((hdr_len * frac, "valve", v_tag))
        events.sort(key=lambda e: e[0])

        c2e = TEE_C2E_MM[dn]
        p_cur = p0
        fl_len = FLANGE_LEN_MM[dn]
        f0 = _add(p_cur, _mul(d_hdr, fl_len))
        self.add_flange(p_cur, f0, dn)
        p_cur = f0

        for proj, kind, payload in events:
            center = _add(p0, _mul(d_hdr, proj))
            if kind == "tee":
                tc, be, b_dn, b_tag, v_tag = payload  # type: ignore[misc]
                if _dist(tc, center) > 1.0:
                    raise ValueError(f"{self.reference}: tee center {tc} not on header axis")
                t_in = _sub(center, _mul(d_hdr, c2e))
                t_out = _add(center, _mul(d_hdr, c2e))
                b_vec = _unit(_sub(be, center))
                if abs(_dot(b_vec, d_hdr)) > 1e-4:
                    raise ValueError(f"{self.reference}: branch {b_tag} not orthogonal to header")
                b_pt = _add(center, _mul(b_vec, c2e))
                self.add_pipe(p_cur, t_in, dn)
                self.add_tee(t_in, center, t_out, b_pt, dn, b_dn)
                p_cur = t_out

                # Branch valve + spool + end flange
                b_len = _dist(b_pt, be)
                v_half = VALVE_F2F_MM[b_dn] * 0.5
                v0 = _add(b_pt, _mul(b_vec, min(1500.0, b_len * 0.3)))
                v1 = _add(v0, _mul(b_vec, 2.0 * v_half))
                bf0 = _sub(be, _mul(b_vec, FLANGE_LEN_MM[b_dn]))
                self.add_pipe(b_pt, v0, b_dn)
                self.add_valve(v0, v1, b_dn, tag=v_tag, flanged=False)
                self.add_pipe(v1, bf0, b_dn)
                self.add_flange(bf0, be, b_dn)
                self.tie_ins[_pt_key(be)] = b_tag
            else:
                v_tag = str(payload)
                v_half = VALVE_F2F_MM[dn] * 0.5
                v0 = _sub(center, _mul(d_hdr, v_half))
                v1 = _add(center, _mul(d_hdr, v_half))
                self.add_pipe(p_cur, v0, dn)
                self.add_valve(v0, v1, dn, tag=v_tag, flanged=False)
                p_cur = v1

        f_end = _sub(p1, _mul(d_hdr, fl_len))
        self.add_pipe(p_cur, f_end, dn)
        self.add_flange(f_end, p1, dn)

    def render_pcf(self) -> str:
        lines = [
            "ISOGEN-FILES ISOGEN.FLS",
            "UNITS-BORE MM",
            "UNITS-CO-ORDS MM",
            "UNITS-BOLT-DIA MM",
            "UNITS-BOLT-LENGTH MM",
            "UNITS-WEIGHT KGS",
            f"PIPELINE-REFERENCE {self.reference}",
            f"PIPING-SPEC {self.spec}",
            "DATE-DMY 26/12/2026",
            f"ATTRIBUTE1 {self.service}",
            f"ATTRIBUTE2 DESIGN {self.design_p_bar:.2f} BAR(A) / {self.design_t_c:.1f} C",
            f"ATTRIBUTE3 MASS-FLOW {self.flow_kg_s:.2f} KG/S",
            "",
        ]
        for c in self.components:
            lines.append(c.ctype)
            lines.append(f"  COMPONENT-IDENTIFIER {c.cid}")
            for pt, bore in c.endpoints:
                lines.append(f"  END-POINT {pt[0]:.2f} {pt[1]:.2f} {pt[2]:.2f} {bore}")
            if c.centre is not None:
                lines.append(f"  CENTRE-POINT {c.centre[0]:.2f} {c.centre[1]:.2f} {c.centre[2]:.2f}")
            if c.branch1 is not None:
                bp, bb = c.branch1
                lines.append(f"  BRANCH1-POINT {bp[0]:.2f} {bp[1]:.2f} {bp[2]:.2f} {bb}")
            if c.angle is not None:
                lines.append(f"  ANGLE {c.angle:.2f}")
            if c.skey is not None:
                lines.append(f"  SKEY {c.skey}")
            if c.tag is not None:
                lines.append(f"  TAG {c.tag}")
            lines.append(f"  ITEM-CODE {c.item_code}")
            lines.append(f"  PIPING-SPEC {c.spec}")
            lines.append(f"  CATEGORY {c.category}")
            lines.append("")

        lines.append("MATERIALS")
        for code in sorted(self.materials):
            desc, wt = self.materials[code]
            lines.append(f"  ITEM-CODE {code}")
            lines.append(f"  DESCRIPTION {desc}")
            lines.append(f"  WEIGHT {wt:.2f}")
            lines.append("")
        return "\n".join(lines)


def validate_pcf_text(path: Path, tie_ins: Dict[Tuple[int, int, int], str]) -> Dict[str, object]:
    """Parses a written .pcf file back from disk and verifies syntax, geometry, BOM, and connectivity."""
    text = path.read_text(encoding="utf-8")
    allowed_types = {"PIPE", "ELBOW", "TEE", "VALVE", "FLANGE", "CAP", "REDUCER-CONCENTRIC"}
    headers: Dict[str, str] = {}
    comps: List[Dict[str, object]] = []
    materials: Dict[str, Dict[str, object]] = {}
    in_materials = False
    cur: Optional[Dict[str, object]] = None
    cur_mat: Optional[str] = None

    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if not raw.startswith("  "):
            if line == "MATERIALS":
                if cur is not None:
                    comps.append(cur)
                    cur = None
                in_materials = True
                continue
            token = line.split()[0]
            if token in allowed_types:
                if cur is not None:
                    comps.append(cur)
                cur = {"type": token, "endpoints": [], "branch1": None, "centre": None}
                continue
            headers[token] = line[len(token):].strip()
        else:
            if in_materials:
                k, v = line.split(" ", 1)
                if k == "ITEM-CODE":
                    cur_mat = v.strip()
                    materials[cur_mat] = {}
                elif cur_mat is not None:
                    materials[cur_mat][k] = v.strip()
            elif cur is not None:
                k, v = line.split(" ", 1)
                if k == "END-POINT":
                    parts = v.split()
                    assert len(parts) == 4, f"{path.name}: END-POINT must have 4 fields: {line}"
                    cur["endpoints"].append(((float(parts[0]), float(parts[1]), float(parts[2])), int(float(parts[3]))))
                elif k == "BRANCH1-POINT":
                    parts = v.split()
                    assert len(parts) == 4, f"{path.name}: BRANCH1-POINT must have 4 fields: {line}"
                    cur["branch1"] = ((float(parts[0]), float(parts[1]), float(parts[2])), int(float(parts[3])))
                elif k == "CENTRE-POINT":
                    parts = v.split()
                    assert len(parts) == 3, f"{path.name}: CENTRE-POINT must have 3 fields: {line}"
                    cur["centre"] = (float(parts[0]), float(parts[1]), float(parts[2]))
                else:
                    cur[k] = v.strip()

    if cur is not None:
        comps.append(cur)

    for req in ("ISOGEN-FILES", "UNITS-BORE", "UNITS-CO-ORDS", "PIPELINE-REFERENCE", "PIPING-SPEC"):
        assert req in headers, f"{path.name}: missing header {req}"

    port_counts: Dict[Tuple[int, int, int], List[int]] = {}
    total_pipe_m = 0.0
    for c in comps:
        ctype = str(c["type"])
        assert c["ITEM-CODE"] in materials, f"{path.name}: missing material {c['ITEM-CODE']}"
        eps = c["endpoints"]
        assert isinstance(eps, list) and len(eps) == 2, f"{path.name}: {ctype} needs 2 END-POINTs"
        (p0, b0), (p1, b1) = eps
        for p, b in ((p0, b0), (p1, b1)):
            port_counts.setdefault(_pt_key(p), []).append(b)
        if ctype == "PIPE":
            d = _dist(p0, p1)
            assert d > 10.0 and b0 == b1, f"{path.name}: invalid PIPE length={d} bores={b0}/{b1}"
            total_pipe_m += d / 1000.0
        elif ctype == "ELBOW":
            ctr = c["centre"]
            assert ctr is not None, f"{path.name}: ELBOW missing CENTRE-POINT"
            v0, v1 = _sub(p0, ctr), _sub(p1, ctr)
            assert abs(_norm(v0) - _norm(v1)) < 0.5, f"{path.name}: ELBOW unequal arms"
            assert abs(_dot(_unit(v0), _unit(v1))) < 1e-4, f"{path.name}: ELBOW not 90 deg"
        elif ctype == "TEE":
            ctr = c["centre"]
            br = c["branch1"]
            assert ctr is not None and br is not None, f"{path.name}: TEE missing CENTRE/BRANCH1"
            bp, bb = br
            port_counts.setdefault(_pt_key(bp), []).append(bb)
            mid = _mul(_add(p0, p1), 0.5)
            assert _dist(mid, ctr) < 0.5, f"{path.name}: TEE centre not midpoint"
            assert abs(_dot(_unit(_sub(bp, ctr)), _unit(_sub(p1, p0)))) < 1e-4, f"{path.name}: TEE branch not orthogonal"
        elif ctype in ("VALVE", "FLANGE"):
            assert _dist(p0, p1) > 10.0 and b0 == b1, f"{path.name}: invalid {ctype}"

    dangling = []
    matched_tie_ins = 0
    for key, bores in port_counts.items():
        if len(bores) == 2:
            assert bores[0] == bores[1], f"{path.name}: bore mismatch at {key}: {bores}"
        elif len(bores) == 1:
            if key in tie_ins:
                matched_tie_ins += 1
            else:
                dangling.append((key, bores[0]))
        else:
            raise AssertionError(f"{path.name}: >2 ports at {key}: {bores}")

    assert not dangling, f"{path.name}: dangling open ends {dangling}"
    assert matched_tie_ins == len(tie_ins), f"{path.name}: expected {len(tie_ins)} tie-ins, matched {matched_tie_ins}"

    counts: Dict[str, int] = {}
    for c in comps:
        counts[str(c["type"])] = counts.get(str(c["type"]), 0) + 1

    return {
        "file": path.name,
        "reference": headers["PIPELINE-REFERENCE"],
        "spec": headers["PIPING-SPEC"],
        "components": len(comps),
        "counts": counts,
        "total_pipe_m": round(total_pipe_m, 2),
        "tie_ins_verified": matched_tie_ins,
        "materials": len(materials),
        "status": "PASS",
    }


def _velocity_m_s(flow_kg_s: float, rho_kg_m3: float, id_mm: float) -> float:
    area = math.pi * (id_mm / 1000.0) ** 2 * 0.25
    return flow_kg_s / (rho_kg_m3 * area)


def build_pipelines(report: dict) -> List[PipelineModel]:
    normal = report["modes"][0]
    s_hdr = normal["streams"]["S01_HP_HDR"]
    s_fw = normal["streams"]["S11_FW_FINAL"]
    s_cep = normal["streams"]["S05_CEP_OUT"]

    # Approximate real fluid densities at design conditions via IAPWS-IF97 when available,
    # keeping constants exact fallback for pure-stdlib invocation.
    try:
        from iapws import IAPWS97

        rho_stm = IAPWS97(P=s_hdr["p_bar"] * 0.1, T=s_hdr["t_c"] + 273.15).rho
        rho_fw = IAPWS97(P=s_fw["p_bar"] * 0.1, T=s_fw["t_c"] + 273.15).rho
        rho_cond = IAPWS97(P=s_cep["p_bar"] * 0.1, T=s_cep["t_c"] + 273.15).rho
    except Exception:
        rho_stm, rho_fw, rho_cond = 20.51, 862.5, 992.5

    pipelines: List[PipelineModel] = []

    # 1. Sectionalized HP Steam Ring Header + Boiler/OTSG/STG branches (EL +10.25 m on rack x=-48.0)
    hp_hdr = PipelineModel(
        reference="30LBA10-HP-STM-HDR-001",
        service="HIGH-PRESSURE SUPERHEATED STEAM RING HEADER",
        spec="A335-P91-CL900",
        dn=400,
        design_p_bar=float(s_hdr["p_bar"]),
        design_t_c=float(s_hdr["t_c"]),
        flow_kg_s=float(normal["total_hp_steam_kg_s"]),
        fluid_density_kg_m3=float(rho_stm),
    )
    hp_hdr.add_header_with_branches(
        header_p0_m=(-48.0, -54.0, 10.25),
        header_p1_m=(-48.0, 54.0, 10.25),
        dn=400,
        start_tie="30LBA10-LOOP-SOUTH-TIE",
        end_tie="30LBA20-LOOP-NORTH-TIE",
        branches=[
            ((-48.0, -30.0, 10.25), (-67.0, -30.0, 10.25), 250, "10HAA20-N1-STEAM-OUT", "30LBA10-AA001"),
            ((-48.0, -16.0, 10.25), (-30.5, -16.0, 10.25), 300, "30MAA10-N1-HP-IN", "30LBA10-AA002"),
            ((-48.0, 14.0, 10.25), (-30.5, 14.0, 10.25), 300, "30MAA20-N1-HP-IN", "30LBA20-AA001"),
            ((-48.0, 24.0, 10.25), (-72.5, 24.0, 10.25), 250, "20HAA10-N1-STEAM-OUT", "30LBA20-AA002"),
        ],
        bus_tie_valves=[
            (0.28, "30LBA10-BT001"),
            (0.50, "30LBA10-BT002"),
            (0.70, "30LBA20-BT001"),
        ],
    )
    pipelines.append(hp_hdr)

    # 2. OTSG-1 -> HP Header (south end feeder, x=-67..-48, y=-54)
    otsg1 = PipelineModel(
        reference="10LBA10-HP-STM-002",
        service="OTSG-1 HP STEAM OUTLET TO RING HEADER",
        spec="A335-P91-CL900",
        dn=250,
        design_p_bar=float(s_hdr["p_bar"]),
        design_t_c=float(s_hdr["t_c"]),
        flow_kg_s=float(normal["otsg_steam_kg_s"]) * 0.5,
        fluid_density_kg_m3=float(rho_stm),
    )
    otsg1.route(
        waypoints_m=[
            (-67.5, -54.0, 12.5),
            (-58.0, -54.0, 12.5),
            (-58.0, -54.0, 10.25),
            (-48.0, -54.0, 10.25),
        ],
        dn=250,
        start_tie="10HAA10-N1-STEAM-OUT",
        end_tie="30LBA10-LOOP-SOUTH-TIE",
        valve_specs=[(2, 0.50, "10LBA10-AA001", True)],
    )
    pipelines.append(otsg1)

    # 3. CFB-2 -> HP Header (north end feeder)
    cfb2 = PipelineModel(
        reference="20LBA20-HP-STM-003",
        service="CFB-2 HP STEAM OUTLET TO RING HEADER",
        spec="A335-P91-CL900",
        dn=250,
        design_p_bar=float(s_hdr["p_bar"]),
        design_t_c=float(s_hdr["t_c"]),
        flow_kg_s=float(normal["cfb_steam_kg_s"]) * 0.5,
        fluid_density_kg_m3=float(rho_stm),
    )
    cfb2.route(
        waypoints_m=[
            (-72.5, 54.0, 15.0),
            (-53.0, 54.0, 15.0),
            (-53.0, 54.0, 10.25),
            (-48.0, 54.0, 10.25),
        ],
        dn=250,
        start_tie="20HAA20-N1-STEAM-OUT",
        end_tie="30LBA20-LOOP-NORTH-TIE",
        valve_specs=[(0, 0.50, "20LBA20-AA001", True)],
    )
    pipelines.append(cfb2)

    # 4. HP Feedwater Supply (BFP -> HP FWH -> Pipe Rack -> Boilers)
    fw = PipelineModel(
        reference="40LAB10-HP-FW-001",
        service="HIGH-PRESSURE FEEDWATER HEADER (BFP TO HP-FWH)",
        spec="A106B-CL900",
        dn=250,
        design_p_bar=float(s_fw["p_bar"]),
        design_t_c=float(s_fw["t_c"]),
        flow_kg_s=float(normal["total_hp_steam_kg_s"] + normal["blowdown_kg_s"]),
        fluid_density_kg_m3=float(rho_fw),
    )
    fw.route(
        waypoints_m=[
            (-34.0, -24.0, 1.5),
            (-34.0, -24.0, 10.15),
            (-46.6, -24.0, 10.15),
            (-46.6, 28.0, 10.15),
            (-22.0, 28.0, 10.15),
            (-22.0, 28.0, 8.5),
        ],
        dn=250,
        start_tie="40LAC10-BFP-DISCH-HDR",
        end_tie="40LAD10-HPFWH-INLET",
        valve_specs=[(3, 0.25, "40LAB10-AA001", False), (3, 0.75, "40LAB10-AA002", False)],
    )
    pipelines.append(fw)

    # 5. Condensate Extraction Header (Condenser -> CEP -> LP-FWH)
    cond = PipelineModel(
        reference="40LCB10-COND-001",
        service="CONDENSATE DISCHARGE HEADER (CEP TO LP-FWH)",
        spec="A106B-CL150",
        dn=250,
        design_p_bar=float(s_cep["p_bar"]),
        design_t_c=float(s_cep["t_c"]),
        flow_kg_s=float(normal["condensate_kg_s"]),
        fluid_density_kg_m3=float(rho_cond),
    )
    cond.route(
        waypoints_m=[
            (-2.0, -1.0, 2.0),
            (-2.0, -1.0, 7.25),
            (-2.0, 28.0, 7.25),
            (-30.0, 28.0, 7.25),
        ],
        dn=250,
        start_tie="40LCB10-CEP-DISCH-HDR",
        end_tie="40LCD10-LPFWH-INLET",
        valve_specs=[(2, 0.50, "40LCB10-AA001", True)],
    )
    pipelines.append(cond)

    # 6. Circulating Cooling Water Supply (CT Cold Basin -> Condenser 1 & 2)
    cw = PipelineModel(
        reference="50PAC10-CW-SUP-001",
        service="CIRCULATING COOLING WATER SUPPLY HEADER",
        spec="A106B-CL150-CW",
        dn=1200,
        design_p_bar=4.0,
        design_t_c=float(report["basis"]["cw_supply_c"]),
        flow_kg_s=float(normal["cw_flow_kg_s"]),
        fluid_density_kg_m3=997.0,
    )
    cw.route(
        waypoints_m=[
            (-22.0, -55.0, 2.2),
            (-22.0, -40.0, 2.2),
            (-18.0, -40.0, 2.2),
            (-18.0, -20.1, 2.2),
        ],
        dn=1200,
        start_tie="50PAC10-CT-BASIN-OUT",
        end_tie="40MAG10-CW-BOX-IN",
        valve_specs=[(1, 0.50, "50PAC10-AA001", True)],
    )
    pipelines.append(cw)

    # 7. Natural Gas Fuel Supply (PRDS Skid -> GT-1 & Pipe Rack Header)
    ng = PipelineModel(
        reference="10EKG10-NG-001",
        service="NATURAL GAS IMPORT FUEL SUPPLY (PRDS TO GT-1)",
        spec="A106B-CL300",
        dn=150,
        design_p_bar=32.0,
        design_t_c=35.0,
        flow_kg_s=14.2 / 3.6,  # peak gas flow 14.2 t/h per datasheet
        fluid_density_kg_m3=23.0,
    )
    ng.route(
        waypoints_m=[
            (-118.0, -58.0, 1.8),
            (-112.0, -58.0, 1.8),
            (-112.0, -54.0, 1.8),
            (-108.0, -54.0, 1.8),
        ],
        dn=150,
        start_tie="10EKG10-PRDS-OUT",
        end_tie="10MBA10-FUEL-IN",
        valve_specs=[(0, 0.50, "10EKG10-ESDV001", True)],
    )
    pipelines.append(ng)

    # 8. Data Center Waste Heat Recovery Loop (Chiller Yard -> WTP Preheat)
    whr = PipelineModel(
        reference="70KCH10-WHR-001",
        service="DC WASTE HEAT RECOVERY PREHEAT LOOP (DESIGN CAP 1.8 MWTH)",
        spec="TP304L-CL150",
        dn=200,
        design_p_bar=4.0,
        design_t_c=38.0,
        flow_kg_s=1.8e6 / (4186.0 * 10.0),  # 43.0 kg/s @ 10 C dT design cap
        fluid_density_kg_m3=993.0,
    )
    whr.route(
        waypoints_m=[
            (64.0, 54.0, 2.0),
            (64.0, -76.0, 2.0),
            (10.0, -76.0, 2.0),
            (10.0, -71.3, 2.0),
        ],
        dn=200,
        start_tie="70KCH10-WHR-HX-OUT",
        end_tie="40GCA10-MAKEUP-PREHEAT-IN",
        valve_specs=[(1, 0.50, "70KCH10-AA001", True)],
    )
    pipelines.append(whr)

    return pipelines


def main() -> int:
    report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove stale PCF files so rerun matches current pipeline list
    for old in OUT_DIR.glob("*.pcf"):
        old.unlink()

    manifest = []
    for pl in build_pipelines(report):
        out_path = OUT_DIR / f"{pl.reference}.pcf"
        out_path.write_text(pl.render_pcf(), encoding="utf-8")
        check = validate_pcf_text(out_path, pl.tie_ins)
        pipe_id_mm, _ = PIPE_PROPS[(pl.dn, pl.spec)]
        vel = _velocity_m_s(pl.flow_kg_s, pl.fluid_density_kg_m3, pipe_id_mm)
        check["dn"] = pl.dn
        check["design_p_bar"] = pl.design_p_bar
        check["design_t_c"] = pl.design_t_c
        check["flow_kg_s"] = round(pl.flow_kg_s, 2)
        check["velocity_m_s"] = round(vel, 2)
        manifest.append(check)
        print(
            f"PASS {out_path.name}: {check['components']} comps, "
            f"{check['total_pipe_m']} m pipe, {check['tie_ins_verified']} tie-ins, "
            f"DN{pl.dn} v={vel:.2f} m/s"
        )

    (OUT_DIR / "pcf_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {len(manifest)} PCF files + pcf_manifest.json to {OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
