# Battery watch

Follow the batteries of the devices you choose, in Home Assistant, with a single
label. One sensor tells how many devices need attention, and carries the details
the card and the automations read.

## Why a label

A watch is not a list of entities to maintain: you tag the **devices** you care
about, and the integration finds their battery sensors through the device
registry (`device_class: battery`). Tagging a phone you do not want to follow is
enough for it to disappear from every watch.

## What it publishes

`sensor.battery_watch_<label>_attention`

- state: number of devices that are not fine (low, critical, empty, offline)
- `detail`: one row per device
  `{modele, appareil, entite, niveau, derniere_valeur, etat, tension}`
  with `etat` in `ok | bas | critique | vide | hors_ligne`
- `seuils`: `{bas, critique, vide}`
- `etiquette`, `maj`

`vide` and `hors_ligne` mean the device stopped reporting. The integration keeps
the last level it saw, so `derniere_valeur` tells a dead battery from a radio
dropout: a device that went silent after falling under the "likely empty"
threshold is reported as `vide`, everything else as `hors_ligne`.

## Options

| option | default | meaning |
| --- | --- | --- |
| label | `battery_watch` | devices to follow |
| low | 20 % | below this, a device is watched |
| critical | 10 % | below this, it is critical |
| empty | 30 % | a silent device under this level is "likely empty" |
| interval | 5 min | how often the batteries are read |
| notify service | none | optional `notify.*` target |

## Install

Copy `custom_components/battery_watch` into your configuration, restart, then add
the integration. HACS: add this repository as a custom repository of type
integration — no publication needed.

## Status

Work in progress: the sensor and its details are in place; notifications and
repair issues come next. The card lives in `custom_components/battery_watch/frontend/`
and is served by the integration.
