/**
 * battery-watch-card — a Lovelace card for a battery-watch sensor.
 *
 * The card reads the sensor published by the battery_watch integration:
 *   state    : number of devices needing attention
 *   attributes.detail : one row per device
 *     { model, device, entity, level, last_value, state, voltage }
 *   attributes.thresholds : { low, critical, empty }
 *
 * Nothing else is required. Rows appear and disappear with the label the sensor
 * watches, so the card never needs a list of devices.
 */

const DEFAULTS = {
  title: null,
  show_history: true,
  history_days: 7,
  compact: false,
};

const STRINGS = {
  fr: {
    watch: 'à surveiller',
    followed: 'suivies',
    low: 'basse',
    average: 'moyenne',
    minimum: 'min',
    offline: 'hors ligne',
    silent: 'muet',
    empty: 'aucun appareil étiqueté',
    no_watch: 'aucun capteur de veille trouvé',
    several_watches: 'veilles trouvées',
    set_entity: 'précisez « entity » dans la carte',
    thresholds: 'seuils',
    updated: 'lecture',
    none: '—',
  },
  en: {
    watch: 'to watch',
    followed: 'tracked',
    low: 'low',
    average: 'average',
    minimum: 'min',
    offline: 'offline',
    silent: 'silent',
    empty: 'no device labelled',
    no_watch: 'no battery watch sensor found',
    several_watches: 'watches found',
    set_entity: 'set "entity" on the card',
    thresholds: 'thresholds',
    updated: 'read at',
    none: '—',
  },
};

const STATE_COLOURS = {
  ok: 'var(--bw-ok)',
  low: 'var(--bw-warn)',
  critical: 'var(--bw-bad)',
  empty: 'var(--bw-bad)',
  offline: 'var(--bw-off)',
};

const STYLE = `
  :host {
    --bw-ok: var(--success-color, #43a047);
    --bw-warn: var(--warning-color, #f9a825);
    --bw-bad: var(--error-color, #e53935);
    --bw-off: var(--disabled-text-color, #8a8f98);
    display: block;
  }
  ha-card { overflow: hidden; }
  .head { display: flex; align-items: center; gap: 12px; padding: 14px 16px 12px; }
  .head ha-icon { color: var(--state-icon-color, #58a6ff); }
  .head .t { flex: 1; min-width: 0; }
  .head .name { font-size: 15px; font-weight: 500; color: var(--primary-text-color); }
  .head .sub { font-size: 11.5px; color: var(--secondary-text-color); margin-top: 2px; }
  .head .count { text-align: right; }
  .head .count b { font-size: 26px; line-height: 1; font-weight: 600; }
  .head .count span { display: block; font-size: 11px; color: var(--secondary-text-color); margin-top: 2px; }

  .type { padding: 10px 16px 4px; }
  .type + .type { border-top: 1px solid var(--divider-color); }
  .type-head { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
  .type-head .n { font-size: 12.5px; font-weight: 600; color: var(--primary-text-color); }
  .chips { display: flex; gap: 6px; margin-left: auto; flex-wrap: wrap; }
  .chip { font-size: 10.5px; padding: 1px 8px; border-radius: 99px;
          border: 1px solid var(--divider-color); color: var(--secondary-text-color); white-space: nowrap; }
  .chip b { color: var(--primary-text-color); font-weight: 600; }
  .chip.bad { border-color: var(--bw-bad); color: var(--bw-bad); }

  .dev { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px;
         align-items: center; padding: 6px 0; cursor: pointer; }
  .dev + .dev { border-top: 1px solid var(--divider-color); }
  .dev:hover { background: var(--secondary-background-color); }
  .dev .lbl { display: flex; align-items: center; gap: 7px; min-width: 0; font-size: 13px;
              color: var(--primary-text-color); }
  .dev .lbl .dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; }
  .dev .lbl .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dev .lbl .volt { font-size: 11px; color: var(--secondary-text-color); flex: 0 0 auto; }
  .dev .val { font-size: 12.5px; color: var(--secondary-text-color);
              font-variant-numeric: tabular-nums; white-space: nowrap; }
  .dev .val.muted { color: var(--bw-off); }
  .dev .track { grid-column: 1 / -1; position: relative; height: 7px; border-radius: 99px;
                background: var(--secondary-background-color); overflow: hidden; }
  .dev .fill { position: absolute; inset: 0 auto 0 0; border-radius: 99px; }
  .dev .track::before, .dev .track::after {
    content: ''; position: absolute; top: 0; bottom: 0; width: 1px;
    /* same colour as the card: the tick reads as a gap through the bar */
    background: var(--card-background-color, #1a1d24); opacity: .9; z-index: 2;
  }
  .dev .track::before { left: var(--a, 20%); }
  .dev .track::after { left: var(--b, 10%); }

  .foot { display: flex; align-items: center; gap: 10px; padding: 9px 16px 11px;
          border-top: 1px solid var(--divider-color);
          font-size: 11px; color: var(--secondary-text-color); }
  .spark { margin-left: auto; display: flex; align-items: flex-end; gap: 2px; height: 20px; }
  .spark i { width: 3px; border-radius: 1px; background: var(--bw-ok); display: block; }

  .compact .type { padding: 6px 16px 2px; }
  .compact .dev { padding: 3px 0; }
  .compact .track { height: 5px; }
`;

class BatteryWatchCard extends HTMLElement {
  constructor() {
    super();
    this._config = { ...DEFAULTS };
    this._history = null;
    this._history_at = 0;
    this._key = null;
  }

  setConfig(config) {
    // `entity` is optional: only one sensor carries `detail`, so the card can
    // find it. Naming it stays possible when several watches are installed.
    if (!config) {
      throw new Error('battery-watch-card: config is required');
    }
    this._config = { ...DEFAULTS, ...config };
    this._key = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
    }
  }

  getCardSize() {
    const rows = (this._rows() || []).length;
    return 2 + rows;
  }

  set hass(hass) {
    this._hass = hass;
    const id = this._entity();  // this._hass is already set above
    const state = id ? hass.states[id] : undefined;
    // A battery level moves rarely: re-rendering on every state change of the
    // whole machine would redraw the card hundreds of times per hour for nothing.
    const key = state
      ? `${state.state}|${JSON.stringify(state.attributes.detail || null)}`
      : 'absent';
    if (key === this._key) {
      return;
    }
    this._key = key;
    this._render();
    if (this._config.show_history && this._needsHistory()) {
      this._fetchHistory();
    }
  }

  _strings() {
    const lang = (this._hass && this._hass.language) || 'en';
    return STRINGS[lang.slice(0, 2)] || STRINGS.en;
  }

  _entity() {
    // `entity` names the watch to show. Without it the card takes the only watch
    // installed; with several it refuses to pick one, because showing a watch
    // the user did not ask for is worse than showing nothing.
    const states = (this._hass && this._hass.states) || {};
    if (this._config.entity) {
      return this._config.entity;
    }
    const candidates = Object.keys(states)
      .filter((id) => id.startsWith('sensor.'))
      .filter((id) => Array.isArray(states[id].attributes.detail));
    return candidates.length === 1 ? candidates[0] : null;
  }

  _ambiguity() {
    /** Number of watch sensors found, to explain why nothing was picked. */
    const states = (this._hass && this._hass.states) || {};
    return Object.keys(states)
      .filter((id) => id.startsWith('sensor.'))
      .filter((id) => Array.isArray(states[id].attributes.detail)).length;
  }

  _rows() {
    const id = this._entity();
    const state = id && this._hass && this._hass.states[id];
    return state ? state.attributes.detail || [] : [];
  }

  _thresholds() {
    const id = this._entity();
    const state = id ? this._hass.states[id] : undefined;
    const fromSensor = state && state.attributes.thresholds;
    return { low: 20, critical: 10, empty: 30, ...(fromSensor || {}), ...(this._config.thresholds || {}) };
  }

  _needsHistory() {
    return Date.now() - this._history_at > 10 * 60 * 1000;
  }

  async _fetchHistory() {
    if (!this._hass) {
      return;
    }
    this._history_at = Date.now();
    const days = this._config.history_days || 7;
    const start = new Date(Date.now() - days * 86400000).toISOString();
    const id = this._entity();
    if (!id) {
      return;
    }
    const path =
      `history/period/${start}?filter_entity_id=${encodeURIComponent(id)}` +
      `&minimal_response&no_attributes`;
    try {
      const answer = await this._hass.callApi('GET', path);
      const series = (answer && answer[0]) || [];
      this._history = series
        .map((point) => Number(point.state))
        .filter((value) => !Number.isNaN(value));
      this._render();
    } catch (err) {
      // history is a nicety: a recorder that is off must not break the card
      this._history = null;
    }
  }

  _render() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
    }
    const s = this._strings();
    const source = this._entity();
    const state = source ? this._hass.states[source] : undefined;
    const rows = (state && state.attributes.detail) || [];
    const thresholds = this._thresholds();
    const watch = rows.filter((r) => r.state !== 'ok').length;
    // the entity name repeats the device name ("Battery watch (pile) Devices to
    // watch"); the card only needs to say which watch it shows
    const label = (state && state.attributes.label) || '';
    const title = this._config.title || (label ? `Batteries — ${label}` : 'Batteries');

    const colour = watch === 0 ? 'var(--bw-ok)' : 'var(--bw-bad)';
    let html = `<ha-card><div class="${this._config.compact ? 'compact' : ''}">`;

    html += `
      <div class="head">
        <ha-icon icon="mdi:battery-heart-variant"></ha-icon>
        <div class="t">
          <div class="name">${this._esc(title)}</div>
          <div class="sub">${rows.length} ${this._esc(s.followed)}</div>
        </div>
        <div class="count">
          <b style="color:${colour}">${watch}</b>
          <span>${this._esc(s.watch)}</span>
        </div>
      </div>`;

    if (!state) {
      const found = this._ambiguity();
      const why = found > 1
        ? `${found} ${s.several_watches} — ${s.set_entity}`
        : s.no_watch;
      html += `<div class="type"><div class="dev"><div class="lbl">
        <span class="nm">${this._esc(why)}</span></div></div></div>`;
    } else if (!rows.length) {
      html += `<div class="type"><div class="dev"><div class="lbl">
        <span class="nm">${this._esc(s.empty)}</span></div></div></div>`;
    }

    for (const model of [...new Set(rows.map((r) => r.model))]) {
      const ofType = rows.filter((r) => r.model === model);
      const levels = ofType.map((r) => r.level).filter((v) => typeof v === 'number');
      const bad = ofType.filter((r) => r.state === 'empty' || r.state === 'offline').length;
      const low = ofType.filter((r) => r.state === 'low' || r.state === 'critical').length;

      html += `<div class="type"><div class="type-head">
        <span class="n">${this._esc(this._shortModel(model))}</span>
        <span class="chip">${ofType.length} ${this._esc(s.followed)}</span>
        <div class="chips">`;
      if (levels.length) {
        const avg = levels.reduce((a, b) => a + b, 0) / levels.length;
        html += `<span class="chip">${this._esc(s.average)} <b>${Math.round(avg)} %</b></span>`;
        html += `<span class="chip">${this._esc(s.minimum)} <b>${Math.round(Math.min(...levels))} %</b></span>`;
      }
      if (low) {
        html += `<span class="chip">${low} ${this._esc(s.low)}${low > 1 ? 's' : ''}</span>`;
      }
      if (bad) {
        html += `<span class="chip bad">${bad} ${this._esc(s.offline)}</span>`;
      }
      html += `</div></div>`;

      for (const row of ofType) {
        html += this._row(row, thresholds, s);
      }
      html += `</div>`;
    }

    const updated = state && state.attributes.updated;
    html += `<div class="foot"><span>${this._esc(s.thresholds)} ${thresholds.low} % / ${thresholds.critical} %`;
    if (updated) {
      html += ` · ${this._esc(s.updated)} ${this._esc(this._time(updated))}`;
    }
    html += `</span>${this._spark()}</div>`;

    html += `</div></ha-card>`;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>${html}`;

    this.shadowRoot.querySelectorAll('.dev[data-entity]').forEach((el) => {
      el.addEventListener('click', () => {
        this.dispatchEvent(
          new CustomEvent('hass-more-info', {
            bubbles: true,
            composed: true,
            detail: { entityId: el.dataset.entity },
          })
        );
      });
    });
  }

  _row(row, thresholds, s) {
    const off = row.state === 'empty' || row.state === 'offline';
    const level = typeof row.level === 'number' ? row.level : row.last_value;
    const width = Math.max(0, Math.min(100, typeof level === 'number' ? level : 0));
    const colour = STATE_COLOURS[row.state] || STATE_COLOURS.ok;
    const value = off
      ? `${this._esc(s.offline)} <span class="muted">· ${typeof level === 'number' ? Math.round(level) + ' %' : s.none}</span>`
      : `${Math.round(level)} %`;
    const volt = row.voltage && row.voltage !== 'unknown' ? `${Number(row.voltage).toFixed(2)} V` : '';

    return `<div class="dev" data-entity="${this._esc(row.entity)}">
      <div class="lbl">
        <span class="dot" style="background:${colour}"></span>
        <span class="nm">${this._esc(row.device)}</span>
        ${volt ? `<span class="volt">${volt}</span>` : ''}
      </div>
      <div class="val${off ? ' muted' : ''}">${value}</div>
      <div class="track" style="--a:${thresholds.low}%;--b:${thresholds.critical}%">
        <div class="fill" style="width:${width}%;background:${colour}${off ? ';opacity:.55' : ''}"></div>
      </div>
    </div>`;
  }

  _spark() {
    if (!this._config.show_history) {
      return '';
    }
    if (!this._history || !this._history.length) {
      return '';
    }
    const max = Math.max(1, ...this._history);
    const step = Math.max(1, Math.ceil(this._history.length / 28));
    const bars = [];
    for (let i = 0; i < this._history.length; i += step) {
      const value = this._history[i];
      const height = Math.round(3 + (value / max) * 17);
      const colour = value > 0 ? 'var(--bw-warn)' : 'var(--bw-ok)';
      bars.push(`<i style="height:${height}px;background:${colour}"></i>`);
    }
    return `<div class="spark">${bars.join('')}</div>`;
  }

  _shortModel(model) {
    // vendor models often read "TIMMERFLOTTE temp/hmd sensor": keep the trade
    // name, drop the capability suffix that repeats on every block
    const cut = String(model || '').split(/\s+/)[0];
    return cut || String(model || '');
  }

  _time(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return iso;
    }
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  _esc(text) {
    return String(text === undefined || text === null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

customElements.define('battery-watch-card', BatteryWatchCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'battery-watch-card',
  name: 'Battery watch',
  description: 'Battery watch: one row per device, one block per device model.',
});
