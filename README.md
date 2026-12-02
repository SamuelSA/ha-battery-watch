# Battery watch

<img src="brand/icon.png" width="96" alt="Battery watch icon" align="right">

Follow the batteries of the devices you choose, in Home Assistant, with a single
label. One sensor tells how many devices need attention, one card shows the
detail, all of it installed together.

| nominal | one low, one offline |
| --- | --- |
| ![Card when everything is fine](docs/card-idle.png) | ![Card with a low battery and a silent device](docs/card-alert.png) |

Screenshots taken from a real installation following three IKEA TIMMERFLOTTE
thermometers.

## Why a label

A watch is not a list of entities to maintain: you tag the **devices** you care
about, and the integration finds their battery sensors through the device
registry (`device_class: battery`). Tagging a phone you do not want to follow is
enough for it to disappear from the watch; remove the label and it is gone.

## What it publishes

`sensor.battery_watch_<label>_devices_to_watch`

- state: number of devices that are not fine (low, critical, empty, offline)
- `detail`: one row per device
  `{model, device, entity, level, last_value, state, voltage}`
  with `state` in `ok | low | critical | empty | offline`
- `thresholds`: `{low, critical, empty}`
- `label`, `updated`

`empty` and `offline` mean the device stopped reporting. The integration keeps
the last level it saw, so `last_value` tells a dead battery from a radio
dropout: a device that went silent after falling under the "likely empty"
threshold is reported as `empty`, everything else as `offline`.

## The card

The card ships inside the integration: it is served from
`/battery_watch/battery-watch-card.js` and registered with the frontend at
startup. There is no file to copy into `www/` and no Lovelace resource to add.

Add it to any dashboard:

```yaml
type: custom:battery-watch-card
entity: sensor.battery_watch_pile_devices_to_watch
```

The entity id follows the label you chose: `battery_watch_<label>_devices_to_watch`.

### Card options

| option | default | meaning |
| --- | --- | --- |
| `entity` | required | the watch sensor |
| `title` | `Batteries — <label>` | card title |
| `thresholds` | from the sensor | `{low, critical}` overrides, used to draw the ticks on the bars |
| `show_history` | `true` | sparkline of the state over `history_days` |
| `history_days` | `7` | history window |
| `compact` | `false` | tighter rows for dense dashboards |

Clicking a row opens the more-info dialog of the battery entity. The card
re-renders only when the sensor payload changes, and reads history once every
ten minutes — a recorder that is off leaves the sparkline empty instead of
breaking the card.

## Integration options

Every option can be changed after setup, in the integration's options; the entry
reloads itself.

| option | default | meaning |
| --- | --- | --- |
| label | `battery_watch` | devices to follow |
| low | 20 % | below this, a device is watched |
| critical | 10 % | below this, it is critical |
| empty | 30 % | a silent device under this level is "likely empty" |
| interval | 5 min | how often the batteries are read |
| notify service | none | optional `notify.*` target |

One entry per label: a second entry cannot reuse a label already taken.

## Install

Home Assistant has **no built-in way to install an integration from a git
repository** in versions before 2026.11. From 2026.11 on, the core **Marketplace**
integration does exactly that, and it also removes a `custom_components/hacs`
install on startup (it takes over HACS entries).

### With the Marketplace (Home Assistant 2026.11 and later)

1. Settings → Devices & services → **Marketplace**, connect it to a GitHub account
2. add `https://github.com/SamuelSA/ha-battery-watch` as a custom repository,
   category Integration
3. install, restart if asked, then add the integration

### Without the Marketplace

1. copy `custom_components/battery_watch` into your `/config` directory
2. restart Home Assistant
3. Settings → Devices & services → Add integration → Battery watch

### With HACS (older Home Assistant versions)

HACS was the community store before the Marketplace existed. On 2026.11 and
later it is obsolete: the Marketplace deletes its folder at startup.

## Status

Work in progress. The sensor, the options and the card are in place and verified
against a live installation. Notifications (persistent notification and optional
push) and repair issues are next; until they land, the integration reports but
does not alert.
