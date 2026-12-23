"""Behavioral verification tests for the hybrid power plant and data center solver."""

from __future__ import annotations

import pytest

from sim.cycle_solver import default_operating_modes, solve_mode
from sim.layout import build_site_layout
from sim.model import OperatingModeSpec, PlantDesignBasis
from sim.verify_plant import _check_layout_collisions


def test_all_operating_and_maintenance_modes_pass_physics_gates() -> None:
    basis = PlantDesignBasis()
    for mode in default_operating_modes():
        res = solve_mode(mode, basis)
        failed = [c for c in res.checks if not c.passed]
        assert res.feasible, f"Mode {mode.id} failed checks: {failed}"
        assert abs(res.mass_residual_kg_s) < 1e-4
        assert abs(res.energy_residual_mw) < 0.05
        assert abs(res.elec_residual_mw) < 1e-4
        assert res.stg_exhaust_quality >= basis.stg_min_exhaust_quality


def test_biomass_blend_reduces_fossil_co2_monotonically() -> None:
    basis = PlantDesignBasis()
    base_mode = default_operating_modes()[0]
    r_coal = solve_mode(base_mode, basis, biomass_share=0.0)
    r_mix = solve_mode(base_mode, basis, biomass_share=0.5)
    r_bio = solve_mode(base_mode, basis, biomass_share=1.0)
    assert r_coal.fossil_co2_t_h > r_mix.fossil_co2_t_h > r_bio.fossil_co2_t_h
    assert r_bio.coal_t_h == 0.0
    assert r_coal.biomass_t_h == 0.0
    assert r_bio.biogenic_co2_t_h > 0.0


def test_solid_fuel_only_mode_triggers_grid_import_to_protect_dc() -> None:
    modes = {m.id: m for m in default_operating_modes()}
    res = solve_mode(modes["coal_biomass_grid_import"])
    assert res.gt_gen_mw == 0.0
    assert res.grid_import_mw > 10.0
    assert res.grid_export_mw == 0.0
    assert res.dc_it_mw == 60.0


def test_islanded_mode_holds_grid_flow_near_zero() -> None:
    modes = {m.id: m for m in default_operating_modes()}
    res = solve_mode(modes["islanded_offgrid"])
    assert abs(res.grid_net_mw) <= 0.15
    assert res.dc_it_mw == 60.0


def test_zero_generation_mode_raises_explicit_error() -> None:
    bad = OperatingModeSpec(
        id="empty", label="Empty", description="invalid",
        gt_online=0, otsg_online=0, cfb_online=0, stg_online=0,
        grid_connected=True, dc_it_mw=60.0,
    )
    with pytest.raises(ValueError, match="zero steam generation"):
        solve_mode(bad)


def test_site_layout_has_no_overlapping_footprints() -> None:
    issues = _check_layout_collisions(build_site_layout())
    assert issues == [], f"Unexpected layout collisions: {issues}"
