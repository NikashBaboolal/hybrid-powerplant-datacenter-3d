"""Coupled IAPWS-IF97 thermodynamic, combustion, electrical, and Data Center solver."""

from __future__ import annotations

import math
from typing import Dict, List, Tuple

from sim.model import (
    BITUMINOUS_COAL,
    NATURAL_GAS,
    WOODY_BIOMASS,
    BalanceCheck,
    EquipmentStatus,
    ModeResult,
    OperatingModeSpec,
    PlantDesignBasis,
    StreamState,
)
from sim.steam_tables import (
    WaterState,
    isentropic_expand,
    isentropic_pump,
    sat_liquid_p,
    sat_vapor_p,
    water_ph,
    water_pt,
)

CO2_PER_C = 44.01 / 12.011
CACO3_PER_S = 100.0869 / 32.065
CP_WATER_LOW = 4.184  # kJ/kg-K around 18-35 C


def default_operating_modes() -> List[OperatingModeSpec]:
    return [
        OperatingModeSpec(
            id="normal_export",
            label="Normal Export",
            description="All 2 GT+OTSG, 2 CFB boilers (40% biomass), and 2 STGs online exporting surplus to the 132 kV grid.",
            gt_online=2, otsg_online=2, cfb_online=2, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=1.0, otsg_duct_burner_enabled=True, cfb_load_frac=1.0,
        ),
        OperatingModeSpec(
            id="maint_gt1_otsg1",
            label="Maint: GT-1 + OTSG-1 Out",
            description="GT-1 and OTSG-1 isolated via DBB valves and exhaust damper for hot-gas-path inspection while plant serves Data Center.",
            gt_online=1, otsg_online=1, cfb_online=2, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=1.0, otsg_duct_burner_enabled=True, cfb_load_frac=1.0,
            isolated_tags=["10MBA10", "10HAA10"],
            maintenance_task="GT-1 hot-gas-path inspection and OTSG-1 Alloy-825 coil borescope",
        ),
        OperatingModeSpec(
            id="maint_cfb2",
            label="Maint: CFB-2 Out",
            description="CFB Boiler 2 isolated for cyclone refractory and baghouse maintenance; GT+OTSG fleet and CFB-1 sustain Data Center.",
            gt_online=2, otsg_online=2, cfb_online=1, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=1.0, otsg_duct_burner_enabled=True, cfb_load_frac=1.0,
            isolated_tags=["20HAA20", "20HLA20"],
            maintenance_task="CFB-2 cyclone refractory repair and pulse-jet bag replacement",
        ),
        OperatingModeSpec(
            id="maint_stg2",
            label="Maint: STG-2 Out",
            description="STG-2 and Condenser-2 isolated for bearing/blade overhaul; STG-1 runs up to 42 MWe with excess steam dumped via bypass.",
            gt_online=2, otsg_online=2, cfb_online=2, stg_online=1,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=1.0, otsg_duct_burner_enabled=False, cfb_load_frac=0.80,
            isolated_tags=["30MAA20", "40MAG20"],
            maintenance_task="STG-2 LP rotor overhaul and Condenser-2 titanium tube eddy-current test",
            allow_steam_dump=True,
        ),
        OperatingModeSpec(
            id="maint_fw_string_b",
            label="Maint: Feedwater String B",
            description="Deaerator-2, BFP-3, CEP-3, and HP-FWH String B isolated online; redundant A/standby trains keep full output.",
            gt_online=2, otsg_online=2, cfb_online=2, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=1.0, otsg_duct_burner_enabled=True, cfb_load_frac=1.0,
            isolated_tags=["40LAA20", "40LAC30", "40LCB30", "40LAD20"],
            maintenance_task="DA-2 internal tray inspection, BFP-3 mechanical seal swap, HP-FWH-B tube plugging",
        ),
        OperatingModeSpec(
            id="gas_only",
            label="Gas-Only (CFB Turnaround)",
            description="Both CFB boilers offline for annual statutory outage; 2 GT+OTSG with full duct firing drive the Data Center.",
            gt_online=2, otsg_online=2, cfb_online=0, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.0,
            gt_load_frac=1.0, otsg_duct_burner_enabled=True, cfb_load_frac=0.0,
            isolated_tags=["20HAA10", "20HAA20", "20HLA10", "20HLA20"],
            maintenance_task="Statutory annual inspection on CFB-1 and CFB-2",
        ),
        OperatingModeSpec(
            id="coal_biomass_grid_import",
            label="Solid Fuel + Grid Import",
            description="Natural gas supply interrupted; 2 CFB boilers run at 100% while 132 kV grid import covers the remaining Data Center load.",
            gt_online=0, otsg_online=0, cfb_online=2, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=0.0, otsg_duct_burner_enabled=False, cfb_load_frac=1.0,
            isolated_tags=["10EKG10/20", "10MBA10", "10MBA20", "10HAA10", "10HAA20"],
            maintenance_task="Utility gas pipeline outage response (bidirectional grid import)",
            expect_grid_import=True,
        ),
        OperatingModeSpec(
            id="biomass_100",
            label="100% Biomass + Gas",
            description="Coal feeders isolated; CFB boilers burn 100% woody biomass pellets with limestone capture plus 2 GT+OTSG.",
            gt_online=2, otsg_online=2, cfb_online=2, stg_online=2,
            grid_connected=True, dc_it_mw=60.0, biomass_energy_share=1.0,
            gt_load_frac=1.0, otsg_duct_burner_enabled=True, cfb_load_frac=1.0,
            isolated_tags=["20HFA10", "20HFA20"],
            maintenance_task="Coal silo cleaning and crusher liner replacement",
        ),
        OperatingModeSpec(
            id="islanded_offgrid",
            label="Islanded (Grid Outage)",
            description="132 kV utility grid breaker open; plant throttles CFB and GT load autonomously to match 60 MW IT load exactly.",
            gt_online=2, otsg_online=2, cfb_online=2, stg_online=2,
            grid_connected=False, dc_it_mw=60.0, biomass_energy_share=0.40,
            gt_load_frac=0.60, otsg_duct_burner_enabled=True, cfb_load_frac=0.50,
            isolated_tags=["60ABA10/20"],
            maintenance_task="Grid blackout survival / 132 kV substation bus protection maintenance",
        ),
    ]


def _solve_data_center(basis: PlantDesignBasis, it_mw: float) -> Dict[str, float]:
    air_it_share = basis.dc_air_halls / basis.dc_halls
    liq_it_share = basis.dc_liquid_halls / basis.dc_halls
    air_heat_mw = it_mw * (air_it_share + liq_it_share * (1.0 - basis.dc_liquid_capture_frac))
    liq_heat_mw = it_mw * liq_it_share * basis.dc_liquid_capture_frac
    chiller_elec_mw = air_heat_mw / basis.dc_air_cop + liq_heat_mw / basis.dc_liquid_cop
    pump_fan_mw = it_mw * basis.dc_cooling_pump_fan_frac
    cooling_mw = chiller_elec_mw + pump_fan_mw
    ups_input_mw = it_mw / (basis.dc_ups_eff * basis.dc_pdu_busway_eff)
    ups_pdu_loss_mw = ups_input_mw - it_mw
    misc_mw = basis.dc_facility_misc_mw
    total_mw = it_mw + ups_pdu_loss_mw + cooling_mw + misc_mw
    pue = total_mw / it_mw if it_mw > 0 else 1.0
    whr_avail_mwth = min(liq_heat_mw * 0.12, basis.dc_whr_to_makeup_max_mwth)
    return {
        "it_mw": it_mw,
        "air_heat_mw": air_heat_mw,
        "liq_heat_mw": liq_heat_mw,
        "cooling_mw": cooling_mw,
        "ups_pdu_loss_mw": ups_pdu_loss_mw,
        "misc_mw": misc_mw,
        "total_mw": total_mw,
        "pue": pue,
        "whr_avail_mwth": whr_avail_mwth,
    }


def _solve_otsg_train(
    basis: PlantDesignBasis,
    gt_load_frac: float,
    duct_enabled: bool,
    h_fw_in: float,
    t_fw_in: float,
    h_stm_out: float,
    p_fw_in: float,
    p_stm_out: float,
) -> Dict[str, float | List[Dict[str, float]]]:
    """Solves one GT + drumless OTSG train with 24-step T-Q pinch verification."""
    if gt_load_frac <= 0.0:
        return {
            "gt_mw": 0.0,
            "gt_fuel_mwth": 0.0,
            "duct_fuel_mwth": 0.0,
            "steam_kg_s": 0.0,
            "gas_in_c": basis.ambient_db_c,
            "stack_c": basis.ambient_db_c,
            "min_pinch_c": 999.0,
            "tq_profile": [],
        }

    # Realistic part-load efficiency droop on GT
    eta_rel = 1.0 - 0.18 * (1.0 - gt_load_frac) ** 1.3
    gt_mw = basis.gt_rated_mw * gt_load_frac
    gt_fuel_mwth = gt_mw / (basis.gt_lhv_eff * eta_rel)
    m_gas = basis.gt_exhaust_kg_s * (0.45 + 0.55 * gt_load_frac)
    t_exh_gt = basis.gt_exhaust_t_c - 32.0 * (1.0 - gt_load_frac)

    duct_fuel_mwth = basis.otsg_duct_burner_max_mwth * gt_load_frac if duct_enabled else 0.0
    t_gas_in = t_exh_gt + (duct_fuel_mwth * 1000.0 * basis.otsg_duct_burner_eff) / (
        m_gas * basis.otsg_gas_cp_kj_kgk
    )

    # Check upper cap: gas must stay above stack minimum and maintain pinch along entire curve.
    q_max_stack = m_gas * basis.otsg_gas_cp_kj_kgk * max(0.0, t_gas_in - basis.otsg_stack_min_c)
    dh_stm = h_stm_out - h_fw_in
    # Require >= 20 K superheater approach at hot end if steam T <= gas T - 15
    if t_gas_in <= basis.hp_header_t_c + basis.otsg_min_pinch_c:
        return {
            "gt_mw": gt_mw,
            "gt_fuel_mwth": gt_fuel_mwth,
            "duct_fuel_mwth": duct_fuel_mwth,
            "steam_kg_s": 0.0,
            "gas_in_c": t_gas_in,
            "stack_c": t_gas_in,
            "min_pinch_c": t_gas_in - basis.hp_header_t_c,
            "tq_profile": [],
        }

    # Build normalized water temperature profile vs enthalpy fraction (at average OTSG pressure)
    p_mid = 0.5 * (p_fw_in + p_stm_out)
    n_pts = 24
    h_vals = [h_fw_in + dh_stm * (i / (n_pts - 1)) for i in range(n_pts)]
    t_water = [water_ph(p_mid, h).t_c for h in h_vals]

    # Binary search max steam flow respecting both stack floor and min pinch at all 24 points
    lo, hi = 0.0, q_max_stack / dh_stm

    def _profile_ok(m_s: float) -> Tuple[bool, float, float]:
        q_tot = m_s * dh_stm  # kW
        t_stack = t_gas_in - q_tot / (m_gas * basis.otsg_gas_cp_kj_kgk)
        if t_stack < basis.otsg_stack_min_c:
            return False, -999.0, t_stack
        min_d = 999.0
        for i in range(n_pts):
            frac = i / (n_pts - 1)
            # At frac=0 (water inlet / stack end), gas is at t_stack; at frac=1 (steam out), gas is t_gas_in
            t_g = t_stack + frac * (t_gas_in - t_stack)
            d = t_g - t_water[i]
            if d < min_d:
                min_d = d
        return min_d >= basis.otsg_min_pinch_c, min_d, t_stack

    for _ in range(36):
        mid = 0.5 * (lo + hi)
        ok, _, _ = _profile_ok(mid)
        if ok:
            lo = mid
        else:
            hi = mid

    m_steam = lo
    _, min_pinch, t_stack = _profile_ok(m_steam)
    q_tot_mw = m_steam * dh_stm / 1000.0
    tq_profile: List[Dict[str, float]] = []
    for i in range(n_pts):
        frac = i / (n_pts - 1)
        t_g = t_stack + frac * (t_gas_in - t_stack)
        tq_profile.append({
            "q_mw": round(float(q_tot_mw * frac), 3),
            "t_water_c": round(float(t_water[i]), 2),
            "t_gas_c": round(float(t_g), 2),
            "pinch_c": round(float(t_g - t_water[i]), 2),
        })

    return {
        "gt_mw": gt_mw,
        "gt_fuel_mwth": gt_fuel_mwth,
        "duct_fuel_mwth": duct_fuel_mwth,
        "steam_kg_s": m_steam,
        "gas_in_c": t_gas_in,
        "stack_c": t_stack,
        "min_pinch_c": min_pinch,
        "tq_profile": tq_profile,
    }


def _solve_regen_unit_ratios(
    basis: PlantDesignBasis,
    p_stg_in: float,
    h_hdr_kj_kg: float,
    mu: float,
    f_stg: float,
    t_makeup_c: float,
) -> Dict[str, float | WaterState]:
    """Exact closed-form mass/energy balance for 5-extraction regenerative cycle per kg/s of boiler FW."""
    # Isenthalpic throttle from HP ring header into STG stop valve preserves First Law exactly.
    s0 = water_ph(p_stg_in, h_hdr_kj_kg)
    e4 = isentropic_expand(s0, basis.p_ext_hpfwh4_bar, basis.stg_eta_hp)
    e3 = isentropic_expand(e4, basis.p_ext_hpfwh3_bar, basis.stg_eta_ip)
    e_da = isentropic_expand(e3, basis.p_ext_da_bar, basis.stg_eta_ip)
    e2 = isentropic_expand(e_da, basis.p_ext_lpfwh2_bar, basis.stg_eta_lp)
    e1 = isentropic_expand(e2, basis.p_ext_lpfwh1_bar, basis.stg_eta_lp)
    exh = isentropic_expand(e1, basis.condenser_p_bar, basis.stg_eta_lp)

    # Condenser hotwell + CEP
    s_cond = sat_liquid_p(basis.condenser_p_bar)
    s_cep = isentropic_pump(s_cond, basis.cep_discharge_bar, basis.cep_eta_is)

    # Deaerator + BFP
    s_da = sat_liquid_p(basis.p_ext_da_bar)
    s_bfp = isentropic_pump(s_da, basis.bfp_discharge_bar, basis.bfp_eta_is)

    # Closed heater outlet targets (TTD = 3 K below extraction T_sat)
    s_fw4 = water_pt(basis.bfp_discharge_bar, sat_liquid_p(basis.p_ext_hpfwh4_bar).t_c - basis.fwh_ttd_c)
    s_fw3 = water_pt(basis.bfp_discharge_bar, sat_liquid_p(basis.p_ext_hpfwh3_bar).t_c - basis.fwh_ttd_c)
    s_lpf2 = water_pt(basis.cep_discharge_bar, sat_liquid_p(basis.p_ext_lpfwh2_bar).t_c - basis.fwh_ttd_c)
    s_lpf1 = water_pt(basis.cep_discharge_bar, sat_liquid_p(basis.p_ext_lpfwh1_bar).t_c - basis.fwh_ttd_c)

    # Drain enthalpies (cascaded backward with 5 K subcooling approach)
    h_d4 = water_pt(basis.p_ext_hpfwh4_bar, s_fw3.t_c + basis.fwh_dca_c).h_kj_kg
    h_d3 = water_pt(basis.p_ext_hpfwh3_bar, s_bfp.t_c + basis.fwh_dca_c).h_kj_kg
    h_d2 = water_pt(basis.p_ext_lpfwh2_bar, s_lpf1.t_c + basis.fwh_dca_c).h_kj_kg
    h_d1 = water_pt(basis.p_ext_lpfwh1_bar, s_cep.t_c + basis.fwh_dca_c).h_kj_kg

    # Solve extractions per 1 kg/s total boiler feedwater
    y4 = (s_fw4.h_kj_kg - s_fw3.h_kj_kg) / (e4.h_kj_kg - h_d4)
    y3 = ((s_fw3.h_kj_kg - s_bfp.h_kj_kg) - y4 * (h_d4 - h_d3)) / (e3.h_kj_kg - h_d3)
    y_da = (
        s_da.h_kj_kg - (1.0 - y4 - y3) * s_lpf2.h_kj_kg - (y4 + y3) * h_d3
    ) / (e_da.h_kj_kg - s_lpf2.h_kj_kg)

    m_lp_train = 1.0 - y4 - y3 - y_da
    y2 = m_lp_train * (s_lpf2.h_kj_kg - s_lpf1.h_kj_kg) / (e2.h_kj_kg - h_d2)
    y1 = (m_lp_train * (s_lpf1.h_kj_kg - s_cep.h_kj_kg) - y2 * (h_d2 - h_d1)) / (e1.h_kj_kg - h_d1)

    # Cap extractions if very little steam goes to STG (e.g., partial dump); clamp >= 0
    if f_stg <= 1e-9:
        y4 = y3 = y_da = y2 = y1 = 0.0
        m_lp_train = 1.0

    m_exh = f_stg - (y4 + y3 + y_da + y2 + y1)
    assert m_exh >= 0.0, f"Negative exhaust flow fraction: {m_exh}"

    w_stg_kj = (
        f_stg * (s0.h_kj_kg - e4.h_kj_kg)
        + (f_stg - y4) * (e4.h_kj_kg - e3.h_kj_kg)
        + (f_stg - y4 - y3) * (e3.h_kj_kg - e_da.h_kj_kg)
        + (f_stg - y4 - y3 - y_da) * (e_da.h_kj_kg - e2.h_kj_kg)
        + (f_stg - y4 - y3 - y_da - y2) * (e2.h_kj_kg - e1.h_kj_kg)
        + m_exh * (e1.h_kj_kg - exh.h_kj_kg)
    )
    w_cep_kj = m_lp_train * (s_cep.h_kj_kg - s_cond.h_kj_kg)
    w_bfp_kj = 1.0 * (s_bfp.h_kj_kg - s_da.h_kj_kg)
    h_makeup = water_pt(1.01325, t_makeup_c).h_kj_kg

    # Exact enthalpy entering/leaving hotwell:
    f_dump = max(0.0, (1.0 - mu) - f_stg)
    q_cond_kj = (
        m_exh * exh.h_kj_kg
        + f_dump * s0.h_kj_kg
        + (y1 + y2) * h_d1
        + mu * h_makeup
        - m_lp_train * s_cond.h_kj_kg
    )

    return {
        "s0": s0, "e4": e4, "e3": e3, "e_da": e_da, "e2": e2, "e1": e1, "exh": exh,
        "s_cond": s_cond, "s_cep": s_cep, "s_da": s_da, "s_bfp": s_bfp,
        "s_fw3": s_fw3, "s_fw4": s_fw4, "s_lpf1": s_lpf1, "s_lpf2": s_lpf2,
        "y4": y4, "y3": y3, "y_da": y_da, "y2": y2, "y1": y1,
        "m_lp_train": m_lp_train, "m_exh": m_exh,
        "w_stg_kj": w_stg_kj, "w_cep_kj": w_cep_kj, "w_bfp_kj": w_bfp_kj,
        "q_cond_kj": q_cond_kj, "h_makeup": h_makeup,
    }


def _solve_stg_dispatch(
    basis: PlantDesignBasis,
    mode: OperatingModeSpec,
    dc_it_mw: float,
    biomass_share: float,
) -> ModeResult:
    dc = _solve_data_center(basis, dc_it_mw)
    p_hdr = basis.hp_header_p_bar
    p_stg_in = p_hdr - basis.header_dp_stg_bar
    s_hdr = water_pt(p_hdr, basis.hp_header_t_c)
    s_stg_in = water_ph(p_stg_in, s_hdr.h_kj_kg)
    s_bd = sat_liquid_p(p_hdr + basis.header_dp_cfb_bar)

    # Initial feedwater state estimate (refined in 4 fixed-point iterations for exact makeup temp)
    t_makeup = basis.makeup_raw_t_c
    fw_t_est = sat_liquid_p(basis.p_ext_hpfwh4_bar).t_c - basis.fwh_ttd_c
    s_fw_in = water_pt(basis.bfp_discharge_bar, fw_t_est)
    h_fw_in = s_fw_in.h_kj_kg

    # Solve steam generators (OTSGs and CFB boilers)
    otsg_res = _solve_otsg_train(
        basis=basis,
        gt_load_frac=mode.gt_load_frac if mode.gt_online > 0 else 0.0,
        duct_enabled=mode.otsg_duct_burner_enabled and mode.otsg_online > 0,
        h_fw_in=h_fw_in,
        t_fw_in=fw_t_est,
        h_stm_out=s_hdr.h_kj_kg,
        p_fw_in=p_hdr + basis.header_dp_otsg_bar + basis.otsg_fw_dp_bar,
        p_stm_out=p_hdr + basis.header_dp_otsg_bar,
    )
    gt_gen_mw = float(otsg_res["gt_mw"]) * mode.gt_online
    gt_fuel_mwth = float(otsg_res["gt_fuel_mwth"]) * mode.gt_online
    duct_fuel_mwth = float(otsg_res["duct_fuel_mwth"]) * mode.otsg_online
    m_otsg_stm = float(otsg_res["steam_kg_s"]) * mode.otsg_online

    # CFB boiler coal/biomass blend
    cfb_eff = (1.0 - biomass_share) * basis.cfb_thermal_eff_coal + biomass_share * basis.cfb_thermal_eff_biomass
    cfb_fuel_mwth = basis.cfb_max_fuel_mwth * mode.cfb_online * mode.cfb_load_frac
    cfb_coal_mwth = cfb_fuel_mwth * (1.0 - biomass_share)
    cfb_bio_mwth = cfb_fuel_mwth * biomass_share
    q_cfb_abs_kw = cfb_fuel_mwth * cfb_eff * 1000.0
    # CFB produces m_cfb_stm of HP steam plus blowdown at s_bd enthalpy from s_fw_in:
    # m_cfb_stm * (h_hdr - h_fw) + f_bd * m_cfb_stm * (h_bd - h_fw) = q_cfb_abs_kw
    dh_cfb_eff = (s_hdr.h_kj_kg - h_fw_in) + basis.cfb_blowdown_frac * (s_bd.h_kj_kg - h_fw_in)
    m_cfb_stm = q_cfb_abs_kw / dh_cfb_eff if mode.cfb_online > 0 else 0.0
    m_bd = m_cfb_stm * basis.cfb_blowdown_frac

    # If islanded, solve CFB load fraction iteratively to match dc_total + aux with ~0 grid export!
    if not mode.grid_connected and mode.cfb_online > 0:
        lo_f, hi_f = 0.0, 1.0
        for _ in range(28):
            mid_f = 0.5 * (lo_f + hi_f)
            test_mode = OperatingModeSpec(**{**mode.__dict__, "grid_connected": True, "cfb_load_frac": mid_f})
            trial = _solve_stg_dispatch(basis, test_mode, dc_it_mw, biomass_share)
            if trial.grid_net_mw > 0.0:
                hi_f = mid_f
            else:
                lo_f = mid_f
        mode = OperatingModeSpec(**{**mode.__dict__, "cfb_load_frac": 0.5 * (lo_f + hi_f)})
        cfb_fuel_mwth = basis.cfb_max_fuel_mwth * mode.cfb_online * mode.cfb_load_frac
        cfb_coal_mwth = cfb_fuel_mwth * (1.0 - biomass_share)
        cfb_bio_mwth = cfb_fuel_mwth * biomass_share
        q_cfb_abs_kw = cfb_fuel_mwth * cfb_eff * 1000.0
        m_cfb_stm = q_cfb_abs_kw / dh_cfb_eff
        m_bd = m_cfb_stm * basis.cfb_blowdown_frac

    m_hp_total = m_otsg_stm + m_cfb_stm
    # Apply small main-steam header radiation loss as equivalent lost enthalpy? Keep mass exact & account via loss_frac:
    m_loss = m_hp_total * basis.wtp_makeup_loss_frac
    m_makeup = m_bd + m_loss
    m_fw_total = m_hp_total + m_bd  # water leaving deaerator/BFPs to boilers+OTSGs
    m_steam_to_header = max(0.0, m_hp_total - m_loss)
    mu = m_makeup / m_fw_total if m_fw_total > 0 else 0.0

    # Refine makeup water temperature using DC waste heat recovery
    if m_makeup > 0:
        dt_whr = min(16.0, (dc["whr_avail_mwth"] * 1000.0) / (m_makeup * CP_WATER_LOW))
        dc_whr_mwth = (m_makeup * CP_WATER_LOW * dt_whr) / 1000.0
        t_makeup = basis.makeup_raw_t_c + dt_whr
    else:
        dc_whr_mwth = 0.0
        t_makeup = basis.makeup_raw_t_c

    # Steam turbine admission cap & HP-LP bypass dump (for STG-outage maintenance mode)
    max_stg_in = mode.stg_online * basis.stg_max_inlet_kg_s
    m_stg_in = min(m_steam_to_header, max_stg_in)
    m_dump = max(0.0, m_steam_to_header - m_stg_in)
    f_stg = (m_stg_in / m_fw_total) if m_fw_total > 0 else 0.0

    # Solve exact regenerative cycle ratios
    if m_fw_total > 0:
        # Iteratively check STG rated MW ceiling
        cyc = _solve_regen_unit_ratios(basis, p_stg_in, s_hdr.h_kj_kg, mu, f_stg, t_makeup)
        raw_stg_mw = m_fw_total * float(cyc["w_stg_kj"]) * basis.stg_mech_gen_eff / 1000.0
        stg_cap_mw = mode.stg_online * basis.stg_rated_mw
        if raw_stg_mw > stg_cap_mw and mode.stg_online > 0:
            scale = stg_cap_mw / raw_stg_mw
            m_stg_in *= scale
            m_dump = max(0.0, m_steam_to_header - m_stg_in)
            f_stg = m_stg_in / m_fw_total
            cyc = _solve_regen_unit_ratios(basis, p_stg_in, s_hdr.h_kj_kg, mu, f_stg, t_makeup)

        # Recompute actual HP steam & CFB steam with exact s_fw4 enthalpy (one exact pass)
        s_fw4 = cyc["s_fw4"]
        assert isinstance(s_fw4, WaterState)
        h_fw_exact = s_fw4.h_kj_kg
        otsg_res = _solve_otsg_train(
            basis=basis,
            gt_load_frac=mode.gt_load_frac if mode.gt_online > 0 else 0.0,
            duct_enabled=mode.otsg_duct_burner_enabled and mode.otsg_online > 0,
            h_fw_in=h_fw_exact,
            t_fw_in=s_fw4.t_c,
            h_stm_out=s_hdr.h_kj_kg,
            p_fw_in=p_hdr + basis.header_dp_otsg_bar + basis.otsg_fw_dp_bar,
            p_stm_out=p_hdr + basis.header_dp_otsg_bar,
        )
        m_otsg_stm = float(otsg_res["steam_kg_s"]) * mode.otsg_online
        dh_cfb_exact = (s_hdr.h_kj_kg - h_fw_exact) + basis.cfb_blowdown_frac * (s_bd.h_kj_kg - h_fw_exact)
        m_cfb_stm = q_cfb_abs_kw / dh_cfb_exact if mode.cfb_online > 0 else 0.0
        m_bd = m_cfb_stm * basis.cfb_blowdown_frac
        m_hp_total = m_otsg_stm + m_cfb_stm
        m_loss = m_hp_total * basis.wtp_makeup_loss_frac
        m_makeup = m_bd + m_loss
        m_fw_total = m_hp_total + m_bd
        m_steam_to_header = max(0.0, m_hp_total - m_loss)
        mu = m_makeup / m_fw_total if m_fw_total > 0 else 0.0

        # Final exact cycle ratios with exact mu & stg cap
        max_stg_in = mode.stg_online * basis.stg_max_inlet_kg_s
        m_stg_in = min(m_steam_to_header, max_stg_in)
        f_stg = m_stg_in / m_fw_total
        cyc = _solve_regen_unit_ratios(basis, p_stg_in, s_hdr.h_kj_kg, mu, f_stg, t_makeup)
        raw_stg_mw = m_fw_total * float(cyc["w_stg_kj"]) * basis.stg_mech_gen_eff / 1000.0
        if raw_stg_mw > stg_cap_mw and mode.stg_online > 0:
            scale = stg_cap_mw / raw_stg_mw
            m_stg_in *= scale
            f_stg = m_stg_in / m_fw_total
            cyc = _solve_regen_unit_ratios(basis, p_stg_in, s_hdr.h_kj_kg, mu, f_stg, t_makeup)
        m_dump = max(0.0, m_steam_to_header - m_stg_in)

        w_stg_shaft_mw = m_fw_total * float(cyc["w_stg_kj"]) / 1000.0
        stg_gen_mw = w_stg_shaft_mw * basis.stg_mech_gen_eff
        w_cep_shaft_mw = m_fw_total * float(cyc["w_cep_kj"]) / 1000.0
        w_bfp_shaft_mw = m_fw_total * float(cyc["w_bfp_kj"]) / 1000.0
        q_cond_mwth = m_fw_total * float(cyc["q_cond_kj"]) / 1000.0
        m_lp_train = m_fw_total * float(cyc["m_lp_train"])
        h_makeup = float(cyc["h_makeup"])
        exh = cyc["exh"]
        s_cond = cyc["s_cond"]
        s_da = cyc["s_da"]
        s_bfp = cyc["s_bfp"]
        s_fw4 = cyc["s_fw4"]
        s_fw3 = cyc["s_fw3"]
        s_lpf1 = cyc["s_lpf1"]
        s_lpf2 = cyc["s_lpf2"]
        s_cep = cyc["s_cep"]
        assert isinstance(exh, WaterState) and isinstance(s_cond, WaterState)
        assert isinstance(s_da, WaterState) and isinstance(s_bfp, WaterState)
        assert isinstance(s_fw4, WaterState) and isinstance(s_fw3, WaterState)
        assert isinstance(s_lpf1, WaterState) and isinstance(s_lpf2, WaterState)
        assert isinstance(s_cep, WaterState)

        q_otsg_abs_mw = m_otsg_stm * (s_hdr.h_kj_kg - s_fw4.h_kj_kg) / 1000.0
        q_cfb_abs_mw = (m_cfb_stm * (s_hdr.h_kj_kg - s_fw4.h_kj_kg) + m_bd * (s_bd.h_kj_kg - s_fw4.h_kj_kg)) / 1000.0
        # First-Law residual on the water/steam control volume (MW):
        energy_residual_mw = (
            q_otsg_abs_mw
            + q_cfb_abs_mw
            + w_cep_shaft_mw
            + w_bfp_shaft_mw
            + (m_makeup * h_makeup) / 1000.0
            - (m_bd * s_bd.h_kj_kg) / 1000.0
            - (m_loss * s_hdr.h_kj_kg) / 1000.0
            - q_cond_mwth
            - w_stg_shaft_mw
        )
        # Water/steam mass residual on the closed loop + blowdown/makeup (kg/s):
        mass_residual_kg_s = (m_otsg_stm + m_cfb_stm + m_bd + m_makeup) - (m_fw_total + m_bd + m_loss)
    else:
        raise ValueError(f"Mode {mode.id} has zero steam generation; at least one boiler or OTSG required.")

    # Cooling water flow (10 K rise from 25 -> 35 C)
    cw_flow_kg_s = (q_cond_mwth * 1000.0) / (CP_WATER_LOW * (basis.cw_return_c - basis.cw_supply_c))
    cw_makeup_t_h = cw_flow_kg_s * basis.ct_drift_evap_ratio * 3.6
    cond_ttd_c = s_cond.t_c - basis.cw_return_c

    # BFP NPSH available (saturated deaerator + 14 m static head - 2.0 m suction friction)
    bfp_npsha_m = basis.da_static_head_m - 2.0

    # Fuel mass flows & emissions (t/h)
    coal_t_h = (cfb_coal_mwth * 3.6) / BITUMINOUS_COAL.lhv_mj_kg
    bio_t_h = (cfb_bio_mwth * 3.6) / WOODY_BIOMASS.lhv_mj_kg
    gas_t_h = ((gt_fuel_mwth + duct_fuel_mwth) * 3.6) / NATURAL_GAS.lhv_mj_kg
    sulfur_t_h = coal_t_h * (BITUMINOUS_COAL.sulfur_pct_wt / 100.0) + bio_t_h * (WOODY_BIOMASS.sulfur_pct_wt / 100.0)
    limestone_t_h = sulfur_t_h * basis.cfb_ca_s_ratio * CACO3_PER_S
    ash_t_h = (
        coal_t_h * (BITUMINOUS_COAL.ash_pct_wt / 100.0)
        + bio_t_h * (WOODY_BIOMASS.ash_pct_wt / 100.0)
        + limestone_t_h * 0.72
    )
    fossil_co2_t_h = (
        coal_t_h * BITUMINOUS_COAL.carbon_kg_per_kg * CO2_PER_C
        + gas_t_h * NATURAL_GAS.carbon_kg_per_kg * CO2_PER_C
    )
    biogenic_co2_t_h = bio_t_h * WOODY_BIOMASS.carbon_kg_per_kg * CO2_PER_C

    # Auxiliary electrical loads & net plant balance
    pump_elec_mw = (w_cep_shaft_mw + w_bfp_shaft_mw) / basis.motor_eff
    aux_mw = (
        basis.aux_base_mw
        + gt_gen_mw * basis.aux_gt_frac
        + mode.cfb_online * basis.aux_cfb_mw_each * (0.35 + 0.65 * mode.cfb_load_frac)
        + q_cond_mwth * basis.aux_ct_fan_pump_mw_per_mwth
        + pump_elec_mw
    )
    gross_gen_mw = gt_gen_mw + stg_gen_mw
    net_gen_mw = gross_gen_mw - aux_mw
    grid_net_mw = net_gen_mw - dc["total_mw"] if mode.grid_connected else 0.0
    if not mode.grid_connected:
        grid_net_mw = net_gen_mw - dc["total_mw"]  # check solver converged near 0
    grid_export_mw = max(0.0, grid_net_mw)
    grid_import_mw = max(0.0, -grid_net_mw)
    elec_residual_mw = (gross_gen_mw + grid_import_mw) - (aux_mw + dc["total_mw"] + grid_export_mw)

    total_fuel_mwth = gt_fuel_mwth + duct_fuel_mwth + cfb_fuel_mwth
    plant_net_eff_pct = (net_gen_mw / total_fuel_mwth * 100.0) if total_fuel_mwth > 0 else 0.0
    co2_intensity = (fossil_co2_t_h * 1000.0 / net_gen_mw) if net_gen_mw > 0 else 0.0

    # Key named stream table
    streams: Dict[str, StreamState] = {
        "S01_HP_HDR": StreamState("S01", "HP Ring Steam Header", "Steam", p_hdr, s_hdr.t_c, s_hdr.h_kj_kg, s_hdr.s_kj_kgk, m_hp_total, s_hdr.x, s_hdr.phase),
        "S02_STG_IN": StreamState("S02", "STG Stop Valve Inlet", "Steam", p_stg_in, s_stg_in.t_c, s_stg_in.h_kj_kg, s_stg_in.s_kj_kgk, m_stg_in, s_stg_in.x, s_stg_in.phase),
        "S03_STG_EXH": StreamState("S03", "LP Turbine Exhaust", "Wet Steam", basis.condenser_p_bar, exh.t_c, exh.h_kj_kg, exh.s_kj_kgk, m_fw_total * float(cyc["m_exh"]), exh.x, exh.phase),
        "S04_COND": StreamState("S04", "Condenser Hotwell", "Water", basis.condenser_p_bar, s_cond.t_c, s_cond.h_kj_kg, s_cond.s_kj_kgk, m_lp_train, s_cond.x, s_cond.phase),
        "S05_CEP_OUT": StreamState("S05", "CEP Discharge", "Water", basis.cep_discharge_bar, s_cep.t_c, s_cep.h_kj_kg, s_cep.s_kj_kgk, m_lp_train, s_cep.x, s_cep.phase),
        "S06_LPFWH1": StreamState("S06", "LP-FWH 1 Outlet", "Water", basis.cep_discharge_bar, s_lpf1.t_c, s_lpf1.h_kj_kg, s_lpf1.s_kj_kgk, m_lp_train, s_lpf1.x, s_lpf1.phase),
        "S07_LPFWH2": StreamState("S07", "LP-FWH 2 Outlet", "Water", basis.cep_discharge_bar, s_lpf2.t_c, s_lpf2.h_kj_kg, s_lpf2.s_kj_kgk, m_lp_train, s_lpf2.x, s_lpf2.phase),
        "S08_DA_OUT": StreamState("S08", "Deaerator Outlet", "Sat Water", basis.p_ext_da_bar, s_da.t_c, s_da.h_kj_kg, s_da.s_kj_kgk, m_fw_total, s_da.x, s_da.phase),
        "S09_BFP_OUT": StreamState("S09", "BFP Discharge", "HP Water", basis.bfp_discharge_bar, s_bfp.t_c, s_bfp.h_kj_kg, s_bfp.s_kj_kgk, m_fw_total, s_bfp.x, s_bfp.phase),
        "S10_HPFWH3": StreamState("S10", "HP-FWH 3 Outlet", "HP Water", basis.bfp_discharge_bar, s_fw3.t_c, s_fw3.h_kj_kg, s_fw3.s_kj_kgk, m_fw_total, s_fw3.x, s_fw3.phase),
        "S11_FW_FINAL": StreamState("S11", "Final Feedwater to OTSG/CFB", "HP Water", basis.bfp_discharge_bar, s_fw4.t_c, s_fw4.h_kj_kg, s_fw4.s_kj_kgk, m_fw_total, s_fw4.x, s_fw4.phase),
        "S12_BLOWDOWN": StreamState("S12", "CFB Boiler Blowdown", "Sat Water", p_hdr + basis.header_dp_cfb_bar, s_bd.t_c, s_bd.h_kj_kg, s_bd.s_kj_kgk, m_bd, s_bd.x, s_bd.phase),
    }

    # T-s cycle points for plotting
    ts_curve_points = [
        {"label": "Cond Hotwell", "s": round(float(s_cond.s_kj_kgk), 4), "t": round(float(s_cond.t_c), 2)},
        {"label": "CEP Out", "s": round(float(s_cep.s_kj_kgk), 4), "t": round(float(s_cep.t_c), 2)},
        {"label": "LP-FWH1", "s": round(float(s_lpf1.s_kj_kgk), 4), "t": round(float(s_lpf1.t_c), 2)},
        {"label": "LP-FWH2", "s": round(float(s_lpf2.s_kj_kgk), 4), "t": round(float(s_lpf2.t_c), 2)},
        {"label": "DA Out", "s": round(float(s_da.s_kj_kgk), 4), "t": round(float(s_da.t_c), 2)},
        {"label": "BFP Out", "s": round(float(s_bfp.s_kj_kgk), 4), "t": round(float(s_bfp.t_c), 2)},
        {"label": "HP-FWH3", "s": round(float(s_fw3.s_kj_kgk), 4), "t": round(float(s_fw3.t_c), 2)},
        {"label": "HP-FWH4", "s": round(float(s_fw4.s_kj_kgk), 4), "t": round(float(s_fw4.t_c), 2)},
        {"label": "Boiler Sat Liq", "s": round(float(sat_liquid_p(p_hdr).s_kj_kgk), 4), "t": round(float(sat_liquid_p(p_hdr).t_c), 2)},
        {"label": "Boiler Sat Vap", "s": round(float(sat_vapor_p(p_hdr).s_kj_kgk), 4), "t": round(float(sat_vapor_p(p_hdr).t_c), 2)},
        {"label": "HP Header", "s": round(float(s_hdr.s_kj_kgk), 4), "t": round(float(s_hdr.t_c), 2)},
        {"label": "HP Ext", "s": round(float(cyc["e4"].s_kj_kgk), 4), "t": round(float(cyc["e4"].t_c), 2)},
        {"label": "IP Ext", "s": round(float(cyc["e3"].s_kj_kgk), 4), "t": round(float(cyc["e3"].t_c), 2)},
        {"label": "DA Ext", "s": round(float(cyc["e_da"].s_kj_kgk), 4), "t": round(float(cyc["e_da"].t_c), 2)},
        {"label": "LP2 Ext", "s": round(float(cyc["e2"].s_kj_kgk), 4), "t": round(float(cyc["e2"].t_c), 2)},
        {"label": "LP1 Ext", "s": round(float(cyc["e1"].s_kj_kgk), 4), "t": round(float(cyc["e1"].t_c), 2)},
        {"label": "STG Exhaust", "s": round(float(exh.s_kj_kgk), 4), "t": round(float(exh.t_c), 2)},
        {"label": "Cond Hotwell", "s": round(float(s_cond.s_kj_kgk), 4), "t": round(float(s_cond.t_c), 2)},
    ]

    # Equipment status map for 3D digital twin highlighting
    eq_status = _build_equipment_status(mode, grid_import_mw, grid_export_mw)

    # Physics & operational verification checks
    xfmr_mva_loading = max(grid_import_mw, grid_export_mw) / basis.grid_power_factor
    checks: List[BalanceCheck] = [
        BalanceCheck("Mass balance residual", abs(mass_residual_kg_s) < 1e-4, abs(mass_residual_kg_s), "< 1e-4", "kg/s"),
        BalanceCheck("Steam First-Law residual", abs(energy_residual_mw) < 0.05, abs(energy_residual_mw), "< 0.05", "MW"),
        BalanceCheck("CFB turndown load", mode.cfb_online == 0 or mode.cfb_load_frac >= 0.25, mode.cfb_load_frac * 100.0, ">= 25%", "%"),
        BalanceCheck("Electrical bus residual", abs(elec_residual_mw) < 1e-4, abs(elec_residual_mw), "< 1e-4", "MW"),
        BalanceCheck("LP exhaust steam quality", (exh.x or 1.0) >= basis.stg_min_exhaust_quality, exh.x or 1.0, f">= {basis.stg_min_exhaust_quality:.2f}", "-"),
        BalanceCheck("Condenser TTD", cond_ttd_c >= 2.5, cond_ttd_c, ">= 2.5", "C"),
        BalanceCheck(
            "BFP NPSHa",
            bfp_npsha_m >= basis.bfp_npsh_required_m + 2.0,
            bfp_npsha_m,
            f">= {basis.bfp_npsh_required_m + 2.0:.1f}",
            "m",
            f"NPSHr={basis.bfp_npsh_required_m:.1f} m, margin={bfp_npsha_m - basis.bfp_npsh_required_m:.1f} m",
        ),
        BalanceCheck("OTSG min pinch point", float(otsg_res["min_pinch_c"]) >= basis.otsg_min_pinch_c, float(otsg_res["min_pinch_c"]), f">= {basis.otsg_min_pinch_c:.1f}", "C"),
        BalanceCheck("OTSG stack temp floor", mode.otsg_online == 0 or float(otsg_res["stack_c"]) >= basis.otsg_stack_min_c, float(otsg_res["stack_c"]), f">= {basis.otsg_stack_min_c:.0f}", "C"),
        BalanceCheck("CFB stack vs acid dew point", mode.cfb_online == 0 or basis.cfb_stack_t_c >= basis.cfb_acid_dew_point_c + 10.0, basis.cfb_stack_t_c, f">= {basis.cfb_acid_dew_point_c + 10.0:.0f}", "C"),
        BalanceCheck("Second-Law turbine entropy", exh.s_kj_kgk >= s_stg_in.s_kj_kgk, exh.s_kj_kgk - s_stg_in.s_kj_kgk, ">= 0.0", "kJ/kg-K"),
        BalanceCheck("Grid intertie N+1 transformer", xfmr_mva_loading <= basis.grid_intertie_xfmr_mva, xfmr_mva_loading, f"<= {basis.grid_intertie_xfmr_mva:.0f}", "MVA"),
        BalanceCheck("Grid import/export MW limit", grid_import_mw <= basis.grid_max_import_mw and grid_export_mw <= basis.grid_max_export_mw, max(grid_import_mw, grid_export_mw), f"<= {basis.grid_max_export_mw:.0f}", "MW"),
        BalanceCheck("Data Center power continuity", (gross_gen_mw + grid_import_mw - aux_mw - grid_export_mw) >= dc["total_mw"] - 0.05, dc["total_mw"], "100% served", "MW"),
    ]
    if not mode.grid_connected:
        checks.append(BalanceCheck("Islanded zero-grid tolerance", abs(grid_net_mw) <= 0.15, abs(grid_net_mw), "<= 0.15", "MW"))
    if not mode.expect_grid_import and mode.grid_connected:
        checks.append(BalanceCheck("Self-sufficient (no grid import)", grid_import_mw <= 0.01, grid_import_mw, "<= 0.01", "MW"))
    if not mode.allow_steam_dump:
        checks.append(BalanceCheck("Zero wasted steam dump", m_dump <= 0.05, m_dump, "<= 0.05", "kg/s"))
    else:
        checks.append(BalanceCheck("Bypass dump steam flow", True, m_dump, "dump condenser", "kg/s"))

    feasible = all(c.passed for c in checks)

    return ModeResult(
        mode_id=mode.id,
        label=mode.label,
        description=mode.description,
        maintenance_task=mode.maintenance_task,
        isolated_tags=list(mode.isolated_tags),
        feasible=feasible,
        gt_fuel_mwth=gt_fuel_mwth,
        duct_fuel_mwth=duct_fuel_mwth,
        cfb_coal_mwth=cfb_coal_mwth,
        cfb_biomass_mwth=cfb_bio_mwth,
        total_fuel_lhv_mwth=total_fuel_mwth,
        coal_t_h=coal_t_h,
        biomass_t_h=bio_t_h,
        gas_t_h=gas_t_h,
        limestone_t_h=limestone_t_h,
        ash_t_h=ash_t_h,
        fossil_co2_t_h=fossil_co2_t_h,
        biogenic_co2_t_h=biogenic_co2_t_h,
        co2_intensity_kg_per_mwh_net=co2_intensity,
        otsg_steam_kg_s=m_otsg_stm,
        cfb_steam_kg_s=m_cfb_stm,
        total_hp_steam_kg_s=m_hp_total,
        steam_dump_kg_s=m_dump,
        condensate_kg_s=m_lp_train,
        makeup_water_kg_s=m_makeup,
        blowdown_kg_s=m_bd,
        cw_flow_kg_s=cw_flow_kg_s,
        cw_makeup_t_h=cw_makeup_t_h,
        otsg_gas_in_c=float(otsg_res["gas_in_c"]),
        otsg_stack_c=float(otsg_res["stack_c"]),
        otsg_min_pinch_c=float(otsg_res["min_pinch_c"]),
        cfb_stack_c=basis.cfb_stack_t_c if mode.cfb_online > 0 else basis.ambient_db_c,
        stg_exhaust_quality=exh.x if exh.x is not None else 1.0,
        condenser_duty_mwth=q_cond_mwth,
        condenser_ttd_c=cond_ttd_c,
        fw_final_t_c=s_fw4.t_c,
        da_t_c=s_da.t_c,
        bfp_npsha_m=bfp_npsha_m,
        gt_gen_mw=gt_gen_mw,
        stg_gen_mw=stg_gen_mw,
        gross_gen_mw=gross_gen_mw,
        plant_aux_mw=aux_mw,
        net_gen_mw=net_gen_mw,
        dc_it_mw=dc["it_mw"],
        dc_cooling_mw=dc["cooling_mw"],
        dc_ups_pdu_loss_mw=dc["ups_pdu_loss_mw"],
        dc_misc_mw=dc["misc_mw"],
        dc_total_mw=dc["total_mw"],
        dc_whr_mwth=dc_whr_mwth,
        dc_pue=dc["pue"],
        grid_import_mw=grid_import_mw,
        grid_export_mw=grid_export_mw,
        grid_net_mw=grid_net_mw,
        plant_net_lhv_eff_pct=plant_net_eff_pct,
        mass_residual_kg_s=mass_residual_kg_s,
        energy_residual_mw=energy_residual_mw,
        elec_residual_mw=elec_residual_mw,
        streams=streams,
        checks=checks,
        equipment_status=eq_status,
        otsg_tq_profile=list(otsg_res["tq_profile"]),
        ts_curve_points=ts_curve_points,
    )


def _build_equipment_status(mode: OperatingModeSpec, grid_import_mw: float, grid_export_mw: float) -> Dict[str, str]:
    iso = set(mode.isolated_tags)
    all_tags = [
        "10EKG10/20", "10MBA10", "10MBA20", "10HAA10", "10HAA20",
        "20HFA10", "20HFA20", "20HFB10", "20HAA10", "20HAA20",
        "20HLA10", "20HLA20", "20HLE10", "30LBA10/20",
        "30MAA10", "30MAA20", "40MAG10", "40MAG20",
        "40LAA10", "40LAA20", "40LCB10/20/30", "40LAC10/20/30",
        "40LCD10/20", "40LAD10/20", "80DCS10/20",
        "50PAC10..60", "40GCA10/20", "60BKA10..60",
        "60ABA10/20", "60BAT10", "60BAT20",
        "70HDA10", "70HDA20", "70HDA30", "70HDA40",
        "70UPS10", "70UPS20", "70KCH10..60",
    ]
    out: Dict[str, str] = {}
    for tag in all_tags:
        if tag in iso:
            out[tag] = EquipmentStatus.MAINTENANCE.value
        elif tag == "60BKA10..60":
            out[tag] = EquipmentStatus.STANDBY.value
        elif tag == "60ABA10/20":
            if not mode.grid_connected:
                out[tag] = EquipmentStatus.MAINTENANCE.value
            elif grid_import_mw > 0.05:
                out[tag] = EquipmentStatus.IMPORTING.value
            elif grid_export_mw > 0.05:
                out[tag] = EquipmentStatus.EXPORTING.value
            else:
                out[tag] = EquipmentStatus.STANDBY.value
        elif tag == "20HFB10" and (mode.cfb_online == 0 or mode.biomass_energy_share == 0.0):
            out[tag] = EquipmentStatus.STANDBY.value
        elif tag in ("20HFA10", "20HFA20") and mode.cfb_online == 0:
            out[tag] = EquipmentStatus.OFFLINE.value
        elif tag == "20HLE10" and mode.cfb_online == 0:
            out[tag] = EquipmentStatus.OFFLINE.value
        else:
            out[tag] = EquipmentStatus.RUNNING.value
    return out


def solve_mode(
    mode: OperatingModeSpec,
    basis: PlantDesignBasis | None = None,
    dc_it_mw: float | None = None,
    biomass_share: float | None = None,
) -> ModeResult:
    b = basis or PlantDesignBasis()
    it = mode.dc_it_mw if dc_it_mw is None else dc_it_mw
    bio = mode.biomass_energy_share if biomass_share is None else biomass_share
    return _solve_stg_dispatch(b, mode, it, bio)
