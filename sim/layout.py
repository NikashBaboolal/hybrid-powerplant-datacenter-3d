"""Single source of truth for site coordinates (meters), KKS tags, and equipment schedule."""

from __future__ import annotations

from typing import Any, Dict, List

from sim.model import Discipline, EquipmentItem, PlantDesignBasis, RedundancyScheme


def build_equipment_schedule(basis: PlantDesignBasis) -> List[EquipmentItem]:
    return [
        EquipmentItem(
            "10EKG10/20", "Natural Gas Metering, Filter & PRDS Skid",
            Discipline.GAS_OTSG, 2, 1, RedundancyScheme.TWO_X_100,
            "22,000 Nm3/h (~15.8 t/h) per train", "55->32 bar(a), 35 C",
            "DBB inlet/outlet + cross-tie bypass", True,
            "Full online filter cartridge and regulator maintenance (peak 14.2 t/h)",
        ),
        EquipmentItem(
            "10MBA10/20", "Industrial Gas Turbine Generator (GT-1, GT-2)",
            Discipline.GAS_OTSG, 2, 1, RedundancyScheme.N_PLUS_1,
            f"{basis.gt_rated_mw:.1f} MWe each (56.0 MWe total)", "11 kV, exhaust 540 C",
            "Fuel gas DBB + guillotine exhaust damper", True,
            "Single GT outage covered by CFB + STG fleet",
        ),
        EquipmentItem(
            "10HAA10/20", "Drumless Once-Through Steam Generator (OTSG-1, OTSG-2)",
            Discipline.GAS_OTSG, 2, 1, RedundancyScheme.N_PLUS_1,
            "~72 t/h steam each w/ duct burner", f"{basis.hp_header_p_bar:.0f} bar(a), {basis.hp_header_t_c:.0f} C",
            "FW isolation + HP MOV + bypass stack damper", True,
            "Alloy-825 coils, dry-runnable during inspection",
        ),
        EquipmentItem(
            "20HFA10/20", "Coal Storage Silos & Crushers (CS-1, CS-2)",
            Discipline.CFB_BOILER, 2, 1, RedundancyScheme.TWO_X_100,
            "~1,700 t each (~2,008 m3 @ 0.85 t/m3; 8.0 days combined @ 100% coal)", "Ambient, covered concrete",
            "Diverter gates + dual belt feeders", True,
            "Separate coal bunker line eliminates fuel blockage outage",
        ),
        EquipmentItem(
            "20HFB10", "Biomass Pellet Storage Dome & Hammermills",
            Discipline.CFB_BOILER, 1, 1, RedundancyScheme.ONE_PLUS_ONE,
            "~1,920 t usable (~2,960 m3 @ 0.65 t/m3; 3.0 days @ 100% bio / 7.5 days @ 40%)", "Ambient, dry N2-monitored",
            "Dual screw reclaimers + rotary airlocks", True,
            "Supports 0-100% biomass energy blend into either CFB",
        ),
        EquipmentItem(
            "20HAA10/20", "Multifuel CFB Boiler (CFB-1, CFB-2)",
            Discipline.CFB_BOILER, 2, 1, RedundancyScheme.N_PLUS_1,
            f"{basis.cfb_max_fuel_mwth:.0f} MWth fuel (~80 t/h steam each)", f"{basis.hp_header_p_bar:.0f} bar(a), {basis.hp_header_t_c:.0f} C",
            "HP MOV DBB + FW control station + flue damper", True,
            "Limestone SOx capture, SNCR NOx, cyclone, pulse-jet baghouse",
        ),
        EquipmentItem(
            "20HLA10/20", "Limestone Silo, Baghouse & Common Twin-Flue Stack",
            Discipline.CFB_BOILER, 2, 1, RedundancyScheme.N_PLUS_1,
            "PM < 10 mg/Nm3, SO2 >= 92% capture", f"Stack {basis.cfb_stack_t_c:.0f} C (min 125 C)",
            "Compartment dampers for online bag change", True,
            "Independent flue liners let one CFB shut down safely",
        ),
        EquipmentItem(
            "30LBA10/20", "Sectionalized HP Ring Steam Header",
            Discipline.STEAM_HEADER, 2, 1, RedundancyScheme.RING_SECTIONAL,
            "330 t/h header capacity", f"{basis.hp_header_p_bar:.0f} bar(a), {basis.hp_header_t_c:.0f} C",
            "4x MOV bus-tie valves + DBB drains", True,
            "Isolate any boiler, OTSG, or STG leg without dropping header",
        ),
        EquipmentItem(
            "30MAA10/20", "Multistage Extraction-Condensing STG (STG-1, STG-2)",
            Discipline.TURBINE, 2, 1, RedundancyScheme.N_PLUS_1,
            f"{basis.stg_rated_mw:.1f} MWe each (84.0 MWe total)", "HP/IP/LP, 11 kV, 0.075 bar exh.",
            "Stop/control valves + extraction NRVs + MOVs", True,
            "HP-LP bypass allows steam dump if one STG is out for overhaul",
        ),
        EquipmentItem(
            "40MAG10/20", "Divided-Waterbox Surface Condenser + Dump Bypass (COND-1/2)",
            Discipline.FEEDWATER, 2, 1, RedundancyScheme.TWO_X_100,
            "70 MWth cont. / 105 MWth w/ dump sparger", f"{basis.condenser_p_bar:.3f} bar(a), Tsat ~40.3 C",
            "4x CW isolation valves per divided box + HP-LP dump PRDS", True,
            "Clean one tube bundle half online; handles 100.7 MWth in STG-2 outage",
        ),
        EquipmentItem(
            "40LCB10/20/30", "Condensate Extraction Pumps (CEP-1/2/3)",
            Discipline.FEEDWATER, 3, 2, RedundancyScheme.THREE_X_50,
            "160 m3/h each, vertical can", f"0.075->{basis.cep_discharge_bar:.0f} bar(a)",
            "Suction/discharge MOV + check + drain", True,
            "2 running + 1 standby/maintenance",
        ),
        EquipmentItem(
            "40LCD10/20", "LP Feedwater Heater Train (LP-FWH1 & LP-FWH2)",
            Discipline.FEEDWATER, 2, 1, RedundancyScheme.TWO_X_100,
            "Tube-and-shell w/ drain cooler", "0.65 & 2.0 bar ext., ->117 C",
            "3-valve maintenance bypass + ext. MOV", True,
            "Bypassable online without tripping unit",
        ),
        EquipmentItem(
            "40LAA10/20", "Spray-Tray Deaerator & Storage Tank (DA-1, DA-2)",
            Discipline.FEEDWATER, 2, 1, RedundancyScheme.TWO_X_100,
            f"100% flow, {basis.da_storage_minutes:.0f} min retention each", f"{basis.p_ext_da_bar:.1f} bar(a), ~145 C",
            "Cross-tied steam/FW/outlet MOVs", True,
            "Elevated +14 m steel deck for BFP NPSH; inspect one online",
        ),
        EquipmentItem(
            "40LAC10/20/30", "VFD Multistage Boiler Feed Pumps (BFP-1/2/3)",
            Discipline.FEEDWATER, 3, 2, RedundancyScheme.THREE_X_50,
            "180 m3/h each, ~0.52 MW shaft (0.8 MWe motor frame)", f"{basis.p_ext_da_bar:.1f}->{basis.bfp_discharge_bar:.0f} bar(a)",
            "Suction DBB + discharge MOV + ARC valve", True,
            "2 running + 1 standby/maintenance; minimum-flow recirculation",
        ),
        EquipmentItem(
            "40LAD10/20", "HP Feedwater Heater Train (HP-FWH3 & HP-FWH4)",
            Discipline.FEEDWATER, 2, 1, RedundancyScheme.TWO_X_100,
            "U-tube header type w/ desuperheat", "9.0 & 19.0 bar ext., ->207 C",
            "3-valve maintenance bypass + ext. NRV", True,
            "Zero boiler trip during heater tube plug repair",
        ),
        EquipmentItem(
            "40GCA10/20", "Water Treatment Plant (RO + EDI + Polisher)",
            Discipline.WTP, 2, 1, RedundancyScheme.TWO_X_100,
            "2x 30 m3/h demin (peak cycle makeup 4.8 t/h)", "< 0.1 uS/cm, SiO2 < 20 ppb",
            "Duty/standby skid headers + bypass", True,
            "Demin boiler makeup only; CT raw makeup (~202 t/h) is a separate line",
        ),
        EquipmentItem(
            "50PAC10..60", "Hybrid Wet/Dry Cooling Tower Bank (CT-1..6)",
            Discipline.COOLING, 6, 5, RedundancyScheme.N_PLUS_1,
            "28 MWth/cell (5+1 cells, 140 MWth N+1)", f"CW {basis.cw_return_c:.0f}->{basis.cw_supply_c:.0f} C",
            "Individual cell riser isolation valve", True,
            "Take any cell offline for fill/fan service at 130.4 MWth peak",
        ),
        EquipmentItem(
            "60ABA10/20", "132 kV Double-Bus GIS Switchyard & Metering",
            Discipline.ELECTRICAL, 2, 1, RedundancyScheme.TWO_N,
            f"±{basis.grid_max_export_mw:.0f} MW bidirectional", f"{basis.grid_voltage_kv:.0f} kV, 50 Hz",
            "Breaker-and-a-half + bus coupler", True,
            "Seamless import/export and autonomous islanding",
        ),
        EquipmentItem(
            "60BAT10/20", "Grid Intertie Transformers (TX-1, TX-2)",
            Discipline.ELECTRICAL, basis.grid_intertie_xfmr_count, 1, RedundancyScheme.N_PLUS_1,
            f"{basis.grid_intertie_xfmr_mva:.0f} MVA ONAN/ONAF each", "132/33 kV",
            "HV/LV circuit breakers + earthing switches", True,
            "Single transformer carries full import or export load",
        ),
        EquipmentItem(
            "60BKA10..60", "Black-Start & Critical Aux Generators",
            Discipline.ELECTRICAL, 6, 5, RedundancyScheme.N_PLUS_1,
            "3.0 MWe each (18 MWe installed)", "11 kV HVO/Diesel",
            "Motorized bus-tie & auto-sync", True,
            "Provides crank power for total dark-site GT1 & WTP restart",
        ),
        EquipmentItem(
            "70HDA10..40", "Data Center Halls (DC-H1..H4)",
            Discipline.DATA_CENTER, basis.dc_halls, basis.dc_halls, RedundancyScheme.TWO_N,
            f"{basis.dc_it_rated_mw:.0f} MW IT (4x{basis.dc_it_mw_per_hall:.0f} MW)", "H1/H2 air; H3/H4 DLC liquid",
            "Dual A/B overhead busways & valve manifolds", True,
            "Tier III concurrently maintainable power & cooling paths",
        ),
        EquipmentItem(
            "70UPS10/20", "2N Static UPS & Li-ion BESS Vaults (Bus A & B)",
            Discipline.DATA_CENTER, 2, 1, RedundancyScheme.TWO_N,
            f"2x 60 MW / {basis.dc_it_rated_mw * basis.dc_bess_minutes / 60:.0f} MWh", "11 kV / 415 V dual-corded",
            "External maintenance bypass switchgear", True,
            "15 min ride-through at full 60 MW IT critical load",
        ),
        EquipmentItem(
            "70KCH10..60", "DC Chillers, Dry Coolers & Liquid-Cooling CDUs",
            Discipline.DATA_CENTER, 6, 5, RedundancyScheme.N_PLUS_1,
            "6x 8 MWth air chillers + 22.5 MWth DLC dry coolers", "CHW 12/20 C; DLC 32/42 C",
            "Ring-header isolation & bypass valves", True,
            "WHR HX transfers 0.09 MWth actual (1.8 MWth cap) to cycle makeup",
        ),
        EquipmentItem(
            "80DCS10/20", "Integrated DCS / EPMS / DCIM Control Room",
            Discipline.CONTROLS, 2, 1, RedundancyScheme.TWO_N,
            "Redundant servers + dual fiber rings", "IEC 61850 / Modbus TCP / OPC-UA",
            "Dual A/B UPS power & hot-swap IO", True,
            "3-element boiler level, OTSG sliding pressure, auto-islanding",
        ),
    ]


def build_site_layout() -> Dict[str, Any]:
    """Unified site coordinate map in meters (X = East, Y = North, Z = Up).

    Shared across Build123d CAD (scaled to mm), ezdxf Plot Plan, and Three.js viewer.
    Campus footprint: 290 m (X: -145..+145) x 190 m (Y: -95..+95).
    """
    return {
        "units": "meters",
        "origin": "Campus center (0, 0, 0) at finished grade EL +0.0 m",
        "campus": {"x_min": -145.0, "x_max": 145.0, "y_min": -95.0, "y_max": 95.0},
        "zones": {
            "gas_otsg": {"x": -95.0, "y": -42.0, "w": 68.0, "d": 56.0, "label": "Gas & OTSG Bay"},
            "cfb_boiler": {"x": -92.0, "y": 42.0, "w": 78.0, "d": 68.0, "label": "Coal/Biomass CFB Bay"},
            "turbine_feedwater": {"x": -18.0, "y": 0.0, "w": 66.0, "d": 74.0, "label": "Turbine & Feedwater Hall"},
            "cooling_wtp": {"x": -18.0, "y": -64.0, "w": 68.0, "d": 38.0, "label": "Cooling Towers & WTP"},
            "switchyard": {"x": 38.0, "y": -56.0, "w": 54.0, "d": 48.0, "label": "132 kV GIS Switchyard"},
            "blackstart": {"x": -18.0, "y": 64.0, "w": 56.0, "d": 28.0, "label": "Black-Start Gensets"},
            "data_center": {"x": 86.0, "y": 16.0, "w": 96.0, "d": 106.0, "label": "60 MW IT Data Center"},
        },
        "assets": [
            # Gas & OTSG Bay (West-South)
            {"tag": "10EKG10/20", "group": "gas_otsg", "type": "gas_skid", "x": -125.0, "y": -58.0, "z": 0.0, "sx": 14.0, "sy": 10.0, "sz": 4.2, "color": "#d97706", "label": "Gas Metering/PRDS"},
            {"tag": "10MBA10", "group": "gas_otsg", "type": "gt", "x": -102.0, "y": -54.0, "z": 0.0, "sx": 18.0, "sy": 8.0, "sz": 7.5, "color": "#f59e0b", "label": "GT-1 (28 MWe)"},
            {"tag": "10MBA20", "group": "gas_otsg", "type": "gt", "x": -102.0, "y": -30.0, "z": 0.0, "sx": 18.0, "sy": 8.0, "sz": 7.5, "color": "#f59e0b", "label": "GT-2 (28 MWe)"},
            {"tag": "10HAA10", "group": "gas_otsg", "type": "otsg", "x": -75.0, "y": -54.0, "z": 0.0, "sx": 16.0, "sy": 10.0, "sz": 22.0, "color": "#ea580c", "label": "OTSG-1 (Drumless)"},
            {"tag": "10HAA20", "group": "gas_otsg", "type": "otsg", "x": -75.0, "y": -30.0, "z": 0.0, "sx": 16.0, "sy": 10.0, "sz": 22.0, "color": "#ea580c", "label": "OTSG-2 (Drumless)"},

            # Coal & Biomass CFB Bay (West-North)
            {"tag": "20HFA10", "group": "cfb_boiler", "type": "silo", "x": -128.0, "y": 24.0, "z": 0.0, "r": 6.2, "sz": 22.0, "color": "#374151", "label": "Coal Silo 1"},
            {"tag": "20HFA20", "group": "cfb_boiler", "type": "silo", "x": -128.0, "y": 42.0, "z": 0.0, "r": 6.2, "sz": 22.0, "color": "#374151", "label": "Coal Silo 2"},
            {"tag": "20HFB10", "group": "cfb_boiler", "type": "dome", "x": -124.0, "y": 64.0, "z": 0.0, "r": 9.5, "sz": 14.0, "color": "#15803d", "label": "Biomass Dome"},
            {"tag": "20HAA10", "group": "cfb_boiler", "type": "cfb", "x": -88.0, "y": 24.0, "z": 0.0, "sx": 22.0, "sy": 16.0, "sz": 34.0, "color": "#991b1b", "label": "CFB Boiler 1"},
            {"tag": "20HAA20", "group": "cfb_boiler", "type": "cfb", "x": -88.0, "y": 54.0, "z": 0.0, "sx": 22.0, "sy": 16.0, "sz": 34.0, "color": "#991b1b", "label": "CFB Boiler 2"},
            {"tag": "20HLA10", "group": "cfb_boiler", "type": "baghouse", "x": -65.0, "y": 24.0, "z": 0.0, "sx": 11.0, "sy": 12.0, "sz": 18.0, "color": "#64748b", "label": "Baghouse 1"},
            {"tag": "20HLA20", "group": "cfb_boiler", "type": "baghouse", "x": -65.0, "y": 54.0, "z": 0.0, "sx": 11.0, "sy": 12.0, "sz": 18.0, "color": "#64748b", "label": "Baghouse 2"},
            {"tag": "20HLE10", "group": "cfb_boiler", "type": "stack", "x": -56.5, "y": 39.0, "z": 0.0, "r": 3.2, "sz": 56.0, "color": "#94a3b8", "label": "Twin-Flue Stack"},

            # Main Pipe Rack & Sectionalized Ring Header
            {"tag": "30LBA10/20", "group": "steam_header", "type": "pipe_rack", "x": -48.0, "y": 0.0, "z": 0.0, "sx": 7.0, "sy": 100.0, "sz": 10.0, "color": "#dc2626", "label": "HP Steam Ring Rack"},

            # Turbine & Feedwater Hall (Center)
            {"tag": "30MAA10", "group": "turbine", "type": "stg", "x": -18.0, "y": -16.0, "z": 6.5, "sx": 26.0, "sy": 9.5, "sz": 7.5, "color": "#0284c7", "label": "STG-1 (42 MWe)"},
            {"tag": "30MAA20", "group": "turbine", "type": "stg", "x": -18.0, "y": 14.0, "z": 6.5, "sx": 26.0, "sy": 9.5, "sz": 7.5, "color": "#0284c7", "label": "STG-2 (42 MWe)"},
            {"tag": "40MAG10", "group": "feedwater", "type": "condenser", "x": -18.0, "y": -16.0, "z": 0.0, "sx": 14.0, "sy": 8.5, "sz": 6.2, "color": "#0ea5e9", "label": "Condenser 1"},
            {"tag": "40MAG20", "group": "feedwater", "type": "condenser", "x": -18.0, "y": 14.0, "z": 0.0, "sx": 14.0, "sy": 8.5, "sz": 6.2, "color": "#0ea5e9", "label": "Condenser 2"},
            {"tag": "40LAA10", "group": "feedwater", "type": "deaerator", "x": -37.8, "y": -10.0, "z": 14.0, "r": 2.3, "sx": 11.5, "color": "#38bdf8", "label": "Deaerator 1"},
            {"tag": "40LAA20", "group": "feedwater", "type": "deaerator", "x": -37.8, "y": 10.0, "z": 14.0, "r": 2.3, "sx": 11.5, "color": "#38bdf8", "label": "Deaerator 2"},
            {"tag": "40LCB10/20/30", "group": "feedwater", "type": "pump_bank", "x": -2.0, "y": -1.0, "z": 0.0, "sx": 7.0, "sy": 10.0, "sz": 3.5, "color": "#0369a1", "label": "3x50% CEPs"},
            {"tag": "40LAC10/20/30", "group": "feedwater", "type": "pump_bank", "x": -34.0, "y": -28.0, "z": 0.0, "sx": 9.0, "sy": 11.0, "sz": 4.2, "color": "#1d4ed8", "label": "3x50% BFPs"},
            {"tag": "40LCD10/20", "group": "feedwater", "type": "fwh_bank", "x": -34.0, "y": 28.0, "z": 6.0, "sx": 8.5, "sy": 10.0, "sz": 4.0, "color": "#0891b2", "label": "LP FWH 1 & 2"},
            {"tag": "40LAD10/20", "group": "feedwater", "type": "fwh_bank", "x": -22.0, "y": 28.0, "z": 6.0, "sx": 8.5, "sy": 10.0, "sz": 4.5, "color": "#0e7490", "label": "HP FWH 3 & 4"},
            {"tag": "80DCS10/20", "group": "controls", "type": "control_room", "x": 6.0, "y": 24.0, "z": 0.0, "sx": 14.0, "sy": 16.0, "sz": 8.5, "color": "#4f46e5", "label": "DCS/EPMS/DCIM"},

            # Cooling Towers & WTP (Center-South)
            {"tag": "50PAC10..60", "group": "cooling", "type": "cooling_tower", "x": -22.0, "y": -64.0, "z": 0.0, "sx": 44.0, "sy": 18.0, "sz": 13.0, "color": "#06b6d4", "label": "6-Cell Hybrid CT (5+1)"},
            {"tag": "40GCA10/20", "group": "wtp", "type": "wtp", "x": 10.0, "y": -64.0, "z": 0.0, "sx": 12.0, "sy": 16.0, "sz": 6.5, "color": "#14b8a6", "label": "RO/EDI WTP & Demin"},

            # Black-Start Generators (Center-North)
            {"tag": "60BKA10..60", "group": "electrical", "type": "genset_bank", "x": -18.0, "y": 64.0, "z": 0.0, "sx": 42.0, "sy": 14.0, "sz": 5.5, "color": "#eab308", "label": "6x3 MW Black-Start"},

            # 132 kV Switchyard & Bidirectional Grid Intertie (South-East)
            {"tag": "60ABA10/20", "group": "electrical", "type": "switchyard", "x": 42.0, "y": -56.0, "z": 0.0, "sx": 42.0, "sy": 34.0, "sz": 9.5, "color": "#7c3aed", "label": "132 kV GIS Switchyard"},
            {"tag": "60BAT10", "group": "electrical", "type": "transformer", "x": 28.0, "y": -32.0, "z": 0.0, "sx": 8.0, "sy": 7.0, "sz": 7.5, "color": "#6d28d9", "label": "TX-1 (100 MVA)"},
            {"tag": "60BAT20", "group": "electrical", "type": "transformer", "x": 48.0, "y": -32.0, "z": 0.0, "sx": 8.0, "sy": 7.0, "sz": 7.5, "color": "#6d28d9", "label": "TX-2 (100 MVA)"},

            # 60 MW IT Data Center Campus (East)
            {"tag": "70HDA10", "group": "data_center", "type": "dc_hall", "x": 76.0, "y": -6.0, "z": 0.0, "sx": 34.0, "sy": 24.0, "sz": 11.5, "color": "#2563eb", "label": "DC-H1 (15 MW Air)"},
            {"tag": "70HDA20", "group": "data_center", "type": "dc_hall", "x": 76.0, "y": 24.0, "z": 0.0, "sx": 34.0, "sy": 24.0, "sz": 11.5, "color": "#2563eb", "label": "DC-H2 (15 MW Air)"},
            {"tag": "70HDA30", "group": "data_center", "type": "dc_hall_dlc", "x": 116.0, "y": -6.0, "z": 0.0, "sx": 34.0, "sy": 24.0, "sz": 11.5, "color": "#0d9488", "label": "DC-H3 (15 MW DLC)"},
            {"tag": "70HDA40", "group": "data_center", "type": "dc_hall_dlc", "x": 116.0, "y": 24.0, "z": 0.0, "sx": 34.0, "sy": 24.0, "sz": 11.5, "color": "#0d9488", "label": "DC-H4 (15 MW DLC)"},
            {"tag": "70UPS10", "group": "data_center", "type": "ups_vault", "x": 50.0, "y": -6.0, "z": 0.0, "sx": 12.0, "sy": 22.0, "sz": 8.0, "color": "#f97316", "label": "2N UPS/BESS A"},
            {"tag": "70UPS20", "group": "data_center", "type": "ups_vault", "x": 50.0, "y": 24.0, "z": 0.0, "sx": 12.0, "sy": 22.0, "sz": 8.0, "color": "#f97316", "label": "2N UPS/BESS B"},
            {"tag": "70KCH10..60", "group": "data_center", "type": "chiller_yard", "x": 96.0, "y": 54.0, "z": 0.0, "sx": 64.0, "sy": 18.0, "sz": 7.0, "color": "#0891b2", "label": "N+1 Chillers & Dry Coolers"},
        ],
    }
