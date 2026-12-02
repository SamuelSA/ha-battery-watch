"""The single sensor of a battery watch: how many devices need attention."""

from __future__ import annotations

from datetime import UTC, datetime

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import BatteryWatchCoordinator


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Add the attention sensor of this watch."""
    coordinator: BatteryWatchCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([BatteryWatchSensor(coordinator, entry)])


class BatteryWatchSensor(CoordinatorEntity[BatteryWatchCoordinator], SensorEntity):
    """Count the tagged devices that need attention, and carry the details."""

    _attr_has_entity_name = True
    _attr_translation_key = "attention"
    _attr_icon = "mdi:battery-heart-variant"
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: BatteryWatchCoordinator, entry: ConfigEntry) -> None:
        """Attach the sensor to a device so it is reachable from the UI."""
        super().__init__(coordinator)
        self._attr_unique_id = f"{entry.entry_id}_attention"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=entry.title,
            manufacturer="Battery watch",
            model=coordinator.label,
            entry_type=DeviceEntryType.SERVICE,
        )

    @property
    def native_value(self) -> int:
        """Return the number of devices that are not ok."""
        return len(self.coordinator.attention)

    @property
    def extra_state_attributes(self) -> dict:
        """Return the rows the panel and the card read.

        The shape is the contract with the card: one row per battery sensor,
        with `state` in ok / low / critical / empty / offline.
        """
        return {
            "detail": self.coordinator.data or [],
            "thresholds": self.coordinator.thresholds,
            "label": self.coordinator.label,
            "updated": datetime.now(UTC).isoformat(timespec="seconds"),
        }
