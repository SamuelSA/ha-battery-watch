"""Configuration and options of the battery watch."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, OptionsFlow
from homeassistant.core import callback
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector

from .const import (
    CONF_CRITICAL,
    CONF_EMPTY,
    CONF_INTERVAL,
    CONF_LABEL,
    CONF_LOW,
    CONF_NOTIFY,
    DEFAULT_CRITICAL,
    DEFAULT_EMPTY,
    DEFAULT_INTERVAL,
    DEFAULT_LABEL,
    DEFAULT_LOW,
    DOMAIN,
)


def _schema(options: dict[str, Any] | None = None) -> vol.Schema:
    """Return the same form for the first setup and for the options."""
    current = options or {}
    return vol.Schema(
        {
            vol.Required(
                CONF_LABEL, default=current.get(CONF_LABEL, DEFAULT_LABEL)
            ): selector.TextSelector(),
            vol.Required(
                CONF_LOW, default=current.get(CONF_LOW, DEFAULT_LOW)
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=1, max=100, mode=selector.NumberSelectorMode.BOX,
                    unit_of_measurement="%",
                )
            ),
            vol.Required(
                CONF_CRITICAL, default=current.get(CONF_CRITICAL, DEFAULT_CRITICAL)
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=0, max=100, mode=selector.NumberSelectorMode.BOX,
                    unit_of_measurement="%",
                )
            ),
            vol.Required(
                CONF_EMPTY, default=current.get(CONF_EMPTY, DEFAULT_EMPTY)
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=0, max=100, mode=selector.NumberSelectorMode.BOX,
                    unit_of_measurement="%",
                )
            ),
            vol.Required(
                CONF_INTERVAL, default=current.get(CONF_INTERVAL, DEFAULT_INTERVAL)
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=1, max=60, mode=selector.NumberSelectorMode.BOX,
                    unit_of_measurement="min",
                )
            ),
            vol.Optional(
                CONF_NOTIFY, default=current.get(CONF_NOTIFY, "")
            ): selector.TextSelector(),
        }
    )


class BatteryWatchConfigFlow(ConfigFlow, domain=DOMAIN):
    """One entry per label: the label is the watch."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Ask for the label and the thresholds."""
        if user_input is not None:
            label = user_input[CONF_LABEL].strip()
            await self.async_set_unique_id(label)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(
                title=f"Battery watch ({label})", data={}, options=user_input
            )
        return self.async_show_form(step_id="user", data_schema=_schema())

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Return the options flow: label, thresholds, interval, notification."""
        return BatteryWatchOptionsFlow()


class BatteryWatchOptionsFlow(OptionsFlow):
    """Change the watch without reinstalling it."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """Show the same form, filled with the current values."""
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)
        return self.async_show_form(
            step_id="init", data_schema=_schema(dict(self.config_entry.options))
        )
