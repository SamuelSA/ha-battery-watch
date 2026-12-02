"""Read the batteries of the tagged devices and decide what deserves attention."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import (
    area_registry as ar,
    device_registry as dr,
    entity_registry as er,
)
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import (
    CONF_CRITICAL,
    CONF_EMPTY,
    CONF_INTERVAL,
    CONF_LABEL,
    CONF_LOW,
    DEFAULT_CRITICAL,
    DEFAULT_EMPTY,
    DEFAULT_LABEL,
    DEFAULT_LOW,
    DOMAIN,
    OFFLINE_AFTER,
)

_LOGGER = logging.getLogger(__name__)

BATTERY_DEVICE_CLASS = "battery"


class BatteryWatchCoordinator(DataUpdateCoordinator[list[dict]]):
    """Poll the tagged devices and remember the last level each one reported.

    The memo matters: when a device stops reporting, its battery sensor becomes
    `unavailable` and the value disappears from the state machine. Only the last
    level we saw allows telling "it fell because it was empty" from "it dropped
    off the network".
    """

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Set up the coordinator from the entry options."""
        self.entry = entry
        self.label = entry.options.get(CONF_LABEL, DEFAULT_LABEL)
        minutes = int(entry.options.get(CONF_INTERVAL, 5))
        super().__init__(
            hass,
            _LOGGER,
            name=f"{DOMAIN} {self.label}",
            update_interval=timedelta(minutes=minutes),
        )
        self._memo: dict[str, float] = {}

    @property
    def thresholds(self) -> dict[str, int]:
        """Return the thresholds in force, as the panel and the card read them."""
        options = self.entry.options
        return {
            "low": int(options.get(CONF_LOW, DEFAULT_LOW)),
            "critical": int(options.get(CONF_CRITICAL, DEFAULT_CRITICAL)),
            "empty": int(options.get(CONF_EMPTY, DEFAULT_EMPTY)),
        }

    @property
    def attention(self) -> list[dict]:
        """Return the rows that are not `ok`."""
        return [row for row in (self.data or []) if row["state"] != "ok"]

    async def _async_update_data(self) -> list[dict]:
        """Read every battery sensor of the tagged devices."""
        try:
            return self._collect()
        except Exception as err:  # noqa: BLE001 - surface as a failed poll
            raise UpdateFailed(f"cannot read the battery sensors: {err}") from err

    def _collect(self) -> list[dict]:
        """Build one row per battery sensor found on the tagged devices."""
        devices = dr.async_get(self.hass)
        entities = er.async_get(self.hass)
        areas = ar.async_get(self.hass)
        thresholds = self.thresholds
        rows: list[dict] = []

        # `registry.devices` used as a mapping is deprecated (gone in 2027.9);
        # iterating it is the supported form, and async_get_devices() with no
        # filter returns nothing
        for device in devices.devices:
            if self.label not in (device.labels or []):
                continue
            name = device.name_by_user or device.name or device.id
            area = areas.async_get_area(device.area_id) if device.area_id else None
            label = f"{area.name} — {name}" if area else name

            for entity in er.async_entries_for_device(entities, device.id):
                if entity.domain != "sensor":
                    continue
                # the registry keeps the declared class in `original_device_class`:
                # `device_class` is only set when it has been overridden by the user
                if (entity.device_class or entity.original_device_class) != BATTERY_DEVICE_CLASS:
                    continue
                rows.append(self._row(entity.entity_id, label, device.model, thresholds))

        rows.sort(key=lambda row: (row["model"] or "", row["device"] or ""))
        return rows

    def _row(self, entity_id: str, label: str, model: str | None, thresholds: dict) -> dict:
        """Read one battery sensor, falling back on the memo when it is silent."""
        state = self.hass.states.get(entity_id)
        row = {
            "model": model or "unknown",
            "device": label,
            "entity": entity_id,
            "level": None,
            "last_value": None,
            "state": "ok",
            "voltage": None,
        }

        level = _as_float(state.state) if state else None
        if level is not None:
            self._memo[entity_id] = level
            row["level"] = level
            row["last_value"] = level
            if level <= thresholds["critical"]:
                row["state"] = "critical"
            elif level <= thresholds["low"]:
                row["state"] = "low"
        else:
            last = self._memo.get(entity_id)
            row["last_value"] = last
            if state is not None and last is not None:
                silent_for = datetime.now(UTC) - state.last_changed
                if silent_for > OFFLINE_AFTER:
                    row["state"] = "empty" if last <= thresholds["empty"] else "offline"

        voltage = self.hass.states.get(_voltage_of(entity_id))
        if voltage is not None:
            row["voltage"] = voltage.state
        return row


def _voltage_of(entity_id: str) -> str:
    """Return the sibling voltage sensor of a battery sensor, when there is one."""
    if not entity_id.endswith("_battery"):
        return f"{entity_id}_voltage"
    return f"{entity_id[:-len('_battery')]}_battery_voltage"


def _as_float(value: str | None) -> float | None:
    """Return the value as a float, or None when it is not a number."""
    if value is None or value in (STATE_UNAVAILABLE, STATE_UNKNOWN):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None
