"""Core typed domain model for the hybrid power plant and data center."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional


class RedundancyScheme(str, Enum):
    N_PLUS_1 = "N+1"
    TWO_N = "2N"
    THREE_X_50 = "3x50%"
    TWO_X_100 = "2x100%"
    ONE_PLUS_ONE = "1+1"
    RING_SECTIONAL = "Sectionalized Ring"
    SINGLE_HEADER = "Common (Bypassable)"


class Discipline(str, Enum):
    GAS_OTSG = "gas_otsg"
    CFB_BOILER = "cfb_boiler"
    STEAM_HEADER = "steam_header"
    TURBINE = "turbine"
    FEEDWATER = "feedwater"
    COOLING = "cooling"
    WTP = "wtp"
    ELECTRICAL = "electrical"
    DATA_CENTER = "data_center"
    CONTROLS = "controls"


class EquipmentStatus(str, Enum):
    RUNNING = "RUNNING"
    STANDBY = "STANDBY"
    MAINTENANCE = "MAINTENANCE"
    OFFLINE = "OFFLINE"
    IMPORTING = "IMPORTING"
    EXPORTING = "EXPORTING"


@dataclass(frozen=True)
class FuelSpec:
    name: str
    lhv_mj_kg: float
    carbon_kg_per_kg: float
    sulfur_pct_wt: float
    ash_pct_wt: float
    moisture_pct_wt: float
    biogenic: bool = False


NATURAL_GAS = FuelSpec(
    name="Pipeline Natural Gas",
    lhv_mj_kg=50.0,
    carbon_kg_per_kg=0.748,
    sulfur_pct_wt=0.0005,
    ash_pct_wt=0.0,
    moisture_pct_wt=0.0,
    biogenic=False,
)

BITUMINOUS_COAL = FuelSpec(
    name="Bituminous Coal",
    lhv_mj_kg=26.5,
    carbon_kg_per_kg=0.665,
    sulfur_pct_wt=0.90,
    ash_pct_wt=12.0,
    moisture_pct_wt=8.0,
    biogenic=False,
)

WOODY_BIOMASS = FuelSpec(
    name="Woody Biomass Pellets",
    lhv_mj_kg=17.5,
    carbon_kg_per_kg=0.460,
    sulfur_pct_wt=0.05,
    ash_pct_wt=1.5,
    moisture_pct_wt=9.0,
    biogenic=True,
)


@dataclass(frozen=True)
class StreamState:
    tag: str
    description: str
    fluid: str
    p_bar: float
    t_c: float
    h_kj_kg: float
    s_kj_kgk: float
    mass_flow_kg_s: float
    quality: Optional[float] = None
    phase: str = ""


@dataclass(frozen=True)
class EquipmentItem:
    tag: str
    name: str
    discipline: Discipline
    quantity_installed: int
    quantity_required: int
    redundancy: RedundancyScheme
    rated_capacity: str
    design_p_t: str
    isolation_valves: str
    online_maintainable: bool
    notes: str = ""


@dataclass(frozen=True)
class OperatingModeSpec:
    id: str
    label: str
    description: str
    gt_online: int
    otsg_online: int
    cfb_online: int
    stg_online: int
    grid_connected: bool
    dc_it_mw: float
    biomass_energy_share: float = 0.40
    gt_load_frac: float = 1.0
    otsg_duct_burner_enabled: bool = True
    cfb_load_frac: float = 1.0
    isolated_tags: List[str] = field(default_factory=list)
    maintenance_task: str = ""
    expect_grid_import: bool = False
    allow_steam_dump: bool = False


@dataclass(frozen=True)
class PlantDesignBasis:
    # Ambient & cooling water
    ambient_db_c: float = 25.0
    ambient_wb_c: float = 19.0
    ambient_p_bar: float = 1.01325
    cw_supply_c: float = 25.0
    cw_return_c: float = 35.0
    condenser_p_bar: float = 0.075

    # Main HP steam header (matched across OTSG and CFB)
    hp_header_p_bar: float = 72.0
    hp_header_t_c: float = 525.0
    header_dp_otsg_bar: float = 2.0
    header_dp_cfb_bar: float = 2.0
    header_dp_stg_bar: float = 2.0
    header_heat_loss_frac: float = 0.005

    # Regenerative extraction pressures (bar abs)
    p_ext_hpfwh4_bar: float = 19.0
    p_ext_hpfwh3_bar: float = 9.0
    p_ext_da_bar: float = 4.2
    p_ext_lpfwh2_bar: float = 2.0
    p_ext_lpfwh1_bar: float = 0.65

    # Equipment ratings
    gt_rated_mw: float = 28.0
    gt_lhv_eff: float = 0.365
    gt_exhaust_kg_s: float = 82.0
    gt_exhaust_t_c: float = 540.0
    otsg_duct_burner_max_mwth: float = 22.0
    otsg_duct_burner_eff: float = 0.96
    otsg_gas_cp_kj_kgk: float = 1.13
    otsg_min_pinch_c: float = 10.0
    otsg_stack_min_c: float = 110.0
    otsg_fw_dp_bar: float = 6.0

    cfb_max_fuel_mwth: float = 65.0
    cfb_thermal_eff_coal: float = 0.888
    cfb_thermal_eff_biomass: float = 0.868
    cfb_excess_air_coal: float = 0.22
    cfb_excess_air_biomass: float = 0.28
    cfb_stack_t_c: float = 138.0
    cfb_acid_dew_point_c: float = 115.0
    cfb_ca_s_ratio: float = 2.2
    cfb_so2_capture_eff: float = 0.92
    cfb_blowdown_frac: float = 0.015

    # Steam turbines
    stg_rated_mw: float = 42.0
    stg_max_inlet_kg_s: float = 46.0
    stg_eta_hp: float = 0.84
    stg_eta_ip: float = 0.85
    stg_eta_lp: float = 0.82
    stg_mech_gen_eff: float = 0.975
    stg_min_exhaust_quality: float = 0.88

    # Feedwater & pumps
    fwh_ttd_c: float = 3.0
    fwh_dca_c: float = 5.0
    cep_eta_is: float = 0.78
    cep_discharge_bar: float = 10.0
    bfp_eta_is: float = 0.81
    bfp_discharge_bar: float = 88.0
    motor_eff: float = 0.955
    da_storage_minutes: float = 10.0
    da_static_head_m: float = 14.0
    bfp_npsh_required_m: float = 6.5
    wtp_makeup_loss_frac: float = 0.008  # steam/sampling/sootblowing losses beyond blowdown
    makeup_raw_t_c: float = 18.0
    ct_drift_evap_ratio: float = 0.018  # kg makeup per kg CW circulated at COC=5
    cooling_tower_cells_installed: int = 6
    cooling_tower_cells_required: int = 5

    # Grid interconnect
    grid_voltage_kv: float = 132.0
    grid_intertie_xfmr_mva: float = 100.0
    grid_intertie_xfmr_count: int = 2
    grid_max_import_mw: float = 90.0
    grid_max_export_mw: float = 90.0
    grid_power_factor: float = 0.95

    # Data center (4 x 15 MW IT = 60 MW IT critical load)
    dc_halls: int = 4
    dc_it_mw_per_hall: float = 15.0
    dc_air_halls: int = 2
    dc_liquid_halls: int = 2
    dc_ups_eff: float = 0.965
    dc_pdu_busway_eff: float = 0.985
    dc_bess_minutes: float = 15.0
    dc_air_cop: float = 4.9
    dc_liquid_cop: float = 11.5  # warm-water direct-to-chip with adiabatic free cooling
    dc_liquid_capture_frac: float = 0.75
    dc_cooling_pump_fan_frac: float = 0.045  # of IT load
    dc_facility_misc_mw: float = 1.6  # lighting, NOC, security, fire, BMS
    dc_whr_to_makeup_max_mwth: float = 1.8  # low-grade heat recovery to WTP raw water

    # Plant auxiliary parasitic loads
    aux_base_mw: float = 1.1  # WTP, controls, HVAC, compressed air, lighting
    aux_gt_frac: float = 0.012
    aux_cfb_mw_each: float = 1.65  # ID/FD/PA fans, conveyors, crushers, baghouse, ash
    aux_ct_fan_pump_mw_per_mwth: float = 0.016

    @property
    def dc_it_rated_mw(self) -> float:
        return self.dc_halls * self.dc_it_mw_per_hall


@dataclass
class BalanceCheck:
    name: str
    passed: bool
    actual: float
    limit: str
    unit: str
    detail: str = ""


@dataclass
class ModeResult:
    mode_id: str
    label: str
    description: str
    maintenance_task: str
    isolated_tags: List[str]
    feasible: bool
    # Fuel & emissions
    gt_fuel_mwth: float
    duct_fuel_mwth: float
    cfb_coal_mwth: float
    cfb_biomass_mwth: float
    total_fuel_lhv_mwth: float
    coal_t_h: float
    biomass_t_h: float
    gas_t_h: float
    limestone_t_h: float
    ash_t_h: float
    fossil_co2_t_h: float
    biogenic_co2_t_h: float
    co2_intensity_kg_per_mwh_net: float
    # Steam cycle
    otsg_steam_kg_s: float
    cfb_steam_kg_s: float
    total_hp_steam_kg_s: float
    steam_dump_kg_s: float
    condensate_kg_s: float
    makeup_water_kg_s: float
    blowdown_kg_s: float
    cw_flow_kg_s: float
    cw_makeup_t_h: float
    otsg_gas_in_c: float
    otsg_stack_c: float
    otsg_min_pinch_c: float
    cfb_stack_c: float
    stg_exhaust_quality: float
    condenser_duty_mwth: float
    condenser_ttd_c: float
    fw_final_t_c: float
    da_t_c: float
    bfp_npsha_m: float
    # Electrical balance (MW)
    gt_gen_mw: float
    stg_gen_mw: float
    gross_gen_mw: float
    plant_aux_mw: float
    net_gen_mw: float
    dc_it_mw: float
    dc_cooling_mw: float
    dc_ups_pdu_loss_mw: float
    dc_misc_mw: float
    dc_total_mw: float
    dc_whr_mwth: float
    dc_pue: float
    grid_import_mw: float
    grid_export_mw: float
    grid_net_mw: float  # positive = export, negative = import
    plant_net_lhv_eff_pct: float
    # Residuals & checks
    mass_residual_kg_s: float
    energy_residual_mw: float
    elec_residual_mw: float
    streams: Dict[str, StreamState] = field(default_factory=dict)
    checks: List[BalanceCheck] = field(default_factory=list)
    equipment_status: Dict[str, str] = field(default_factory=dict)
    otsg_tq_profile: List[Dict[str, float]] = field(default_factory=list)
    ts_curve_points: List[Dict[str, float]] = field(default_factory=list)
