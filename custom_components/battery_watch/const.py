"""Constants of the battery watch integration."""

from __future__ import annotations

from datetime import timedelta

DOMAIN = "battery_watch"

CONF_LABEL = "label"
CONF_LOW = "low"
CONF_CRITICAL = "critical"
CONF_EMPTY = "empty"
CONF_INTERVAL = "interval"
CONF_NOTIFY = "notify_service"

DEFAULT_LABEL = "battery_watch"
DEFAULT_LOW = 20
DEFAULT_CRITICAL = 10
DEFAULT_EMPTY = 30
DEFAULT_INTERVAL = 5

#: a device that stops reporting is only flagged after this delay, so a short
#: radio dropout does not raise an alert
OFFLINE_AFTER = timedelta(minutes=30)

UPDATE_INTERVAL = timedelta(minutes=DEFAULT_INTERVAL)

#: states that mean "the device is not reporting any more"
UNAVAILABLE = ("unavailable", "unknown")

#: where the integration serves its card, and the version used to bust the cache
CARD_URL = "/battery_watch/battery-watch-card.js"
CARD_VERSION = "0.3.0"
