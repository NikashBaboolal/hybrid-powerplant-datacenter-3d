"""Thin unit-safe wrapper around IAPWS-IF97 steam tables (iapws.IAPWS97)."""

from __future__ import annotations

from dataclasses import dataclass
from iapws import IAPWS97


BAR_TO_MPA = 0.1
K_OFFSET = 273.15


@dataclass(frozen=True)
class WaterState:
    p_bar: float
    t_c: float
    h_kj_kg: float
    s_kj_kgk: float
    rho_kg_m3: float
    x: float | None
    phase: str


def _wrap(state: IAPWS97) -> WaterState:
    return WaterState(
        p_bar=state.P / BAR_TO_MPA,
        t_c=state.T - K_OFFSET,
        h_kj_kg=float(state.h),
        s_kj_kgk=float(state.s),
        rho_kg_m3=float(state.rho),
        x=None if state.x is None else float(state.x),
        phase=str(state.phase),
    )


def water_pt(p_bar: float, t_c: float) -> WaterState:
    return _wrap(IAPWS97(P=p_bar * BAR_TO_MPA, T=t_c + K_OFFSET))


def water_ph(p_bar: float, h_kj_kg: float) -> WaterState:
    return _wrap(IAPWS97(P=p_bar * BAR_TO_MPA, h=h_kj_kg))


def water_ps(p_bar: float, s_kj_kgk: float) -> WaterState:
    return _wrap(IAPWS97(P=p_bar * BAR_TO_MPA, s=s_kj_kgk))


def sat_liquid_p(p_bar: float) -> WaterState:
    return _wrap(IAPWS97(P=p_bar * BAR_TO_MPA, x=0.0))


def sat_vapor_p(p_bar: float) -> WaterState:
    return _wrap(IAPWS97(P=p_bar * BAR_TO_MPA, x=1.0))


def sat_liquid_t(t_c: float) -> WaterState:
    return _wrap(IAPWS97(T=t_c + K_OFFSET, x=0.0))


def sat_vapor_t(t_c: float) -> WaterState:
    return _wrap(IAPWS97(T=t_c + K_OFFSET, x=1.0))


def isentropic_expand(inlet: WaterState, p_out_bar: float, eta_is: float) -> WaterState:
    s_out = water_ps(p_out_bar, inlet.s_kj_kgk)
    h_actual = inlet.h_kj_kg - eta_is * (inlet.h_kj_kg - s_out.h_kj_kg)
    return water_ph(p_out_bar, h_actual)


def isentropic_pump(inlet: WaterState, p_out_bar: float, eta_is: float) -> WaterState:
    s_out = water_ps(p_out_bar, inlet.s_kj_kgk)
    w_is = s_out.h_kj_kg - inlet.h_kj_kg
    h_actual = inlet.h_kj_kg + w_is / eta_is
    return water_ph(p_out_bar, h_actual)


def saturation_dome_points(n_per_side: int = 80) -> list[dict[str, float]]:
    """Returns T-s dome coordinates from 0.05 bar up to the critical point."""
    temps = [
        20.0 + (373.9 - 20.0) * (i / (n_per_side - 1)) ** 0.85
        for i in range(n_per_side)
    ]
    pts: list[dict[str, float]] = []
    for t in temps:
        liq = sat_liquid_t(t)
        pts.append({"s": round(liq.s_kj_kgk, 4), "t": round(t, 2), "side": "liq"})
    for t in reversed(temps):
        vap = sat_vapor_t(t)
        pts.append({"s": round(vap.s_kj_kgk, 4), "t": round(t, 2), "side": "vap"})
    return pts
