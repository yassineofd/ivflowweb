/**
 * Wires the calculator form to the calculation core (calc.js).
 *
 * Everything happens in this page. Nothing the visitor types is sent anywhere,
 * stored, or written to the URL; there are no network calls in this file.
 */
import {
  calculate,
  formatDropsPerMinute,
  formatDuration,
  formatInterval,
  formatNumber,
  formatPositive,
  parseDropFactor,
  parseDuration,
  parseVolume,
} from './calc.js';

const form = document.getElementById('calc-form');

if (form) {
  const $ = (id) => document.getElementById(id);
  const volume = $('calc-volume');
  const hours = $('calc-hours');
  const minutes = $('calc-minutes');
  const custom = $('calc-drop-custom-value');
  const customRadio = $('calc-drop-custom');
  const results = $('calc-results');
  const emptyHtml = results.innerHTML;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const radios = [...form.querySelectorAll('input[name="drop"]')];
  const errors = {
    volume: { box: $('calc-volume-error'), inputs: [volume] },
    duration: { box: $('calc-duration-error'), inputs: [hours, minutes] },
    drop: { box: $('calc-drop-error'), inputs: [custom, ...radios] },
  };

  function setError(key, message) {
    const e = errors[key];
    e.box.textContent = message || '';
    e.box.hidden = !message;
    for (const input of e.inputs) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function clearErrors() {
    for (const key of Object.keys(errors)) setError(key, '');
  }

  function showEmpty() {
    results.innerHTML = emptyHtml;
  }

  function selectedDropFactor() {
    const checked = form.querySelector('input[name="drop"]:checked');
    if (!checked) return { ok: false, error: 'Select the tubing drop factor.' };
    return parseDropFactor(checked.value === 'custom' ? custom.value : checked.value);
  }

  function row(label, value) {
    return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  }

  function render(r) {
    const flow = formatPositive(r.flowRateMlPerHour);
    const drops = formatDropsPerMinute(r);
    const interval = formatInterval(r.dropIntervalSeconds);
    const vol = formatNumber(r.volumeMl);
    const exactDrops = formatNumber(r.dropsPerMinute);
    const hoursText = formatNumber(r.durationMinutes / 60, 4);

    const advisories = r.advisories
      .map((text) => `<p class="notice notice--warn" role="note">${text}</p>`)
      .join('');

    results.innerHTML = `
      <h3 class="results__title">Results</h3>
      <dl class="metrics">
        <div class="metric">
          <dt>Flow rate</dt>
          <dd><span class="metric__value">${flow}</span> <span class="metric__unit">ml/hour</span></dd>
        </div>
        <div class="metric metric--primary">
          <dt>Drip rate</dt>
          <dd><span class="metric__value">${drops}</span> <span class="metric__unit">drops/minute</span></dd>
        </div>
        <div class="metric">
          <dt>Interval between drops</dt>
          <dd><span class="metric__value">${interval}</span> <span class="metric__unit">seconds</span></dd>
        </div>
      </dl>
      <dl class="summary">
        ${row('Total volume', `${vol} ml`)}
        ${row('Total duration', formatDuration(r.durationMinutes))}
        ${row('Tubing drop factor', `${r.dropFactor} drops/ml`)}
      </dl>
      ${advisories}
      <details class="working">
        <summary>Show the working</summary>
        <ol class="working__list">
          <li><strong>Flow rate</strong> = volume ÷ hours = ${vol} ÷ ${hoursText} = <strong>${flow} ml/hour</strong></li>
          <li><strong>Drops/minute</strong> = volume × drop factor ÷ minutes = ${vol} × ${r.dropFactor} ÷ ${r.durationMinutes} = ${exactDrops}, shown as <strong>${drops}</strong></li>
          <li><strong>Interval</strong> = 60 ÷ drops/minute (unrounded) = 60 ÷ ${exactDrops} = <strong>${interval} s</strong></li>
        </ol>
      </details>
      <p class="notice" role="note">
        Verify the drop factor on the tubing package. A qualified healthcare professional must
        check the calculated rate before it is used.
        <a href="/medical-disclaimer/">Read the medical disclaimer</a>.
      </p>`;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearErrors();

    const vol = parseVolume(volume.value);
    const dur = parseDuration(hours.value, minutes.value);
    const drop = selectedDropFactor();

    let first = null;
    if (!vol.ok) {
      setError('volume', vol.error);
      first ??= volume;
    }
    if (!dur.ok) {
      setError('duration', dur.error);
      first ??= hours;
    }
    if (!drop.ok) {
      setError('drop', drop.error);
      first ??= customRadio.checked ? custom : radios[0];
    }
    if (first) {
      showEmpty();
      first.focus();
      return;
    }

    render(
      calculate({
        volumeMl: vol.value,
        durationMinutes: dur.value,
        dropFactor: drop.value,
      }),
    );
    results.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
  });

  // Results always belong to the inputs that produced them: any edit removes them
  // so that a stale rate can never sit next to changed values.
  form.addEventListener('input', (event) => {
    const target = event.target;
    if (target === custom) customRadio.checked = true;
    if (results.querySelector('.metrics')) showEmpty();
    const key = target.closest('[data-field]')?.dataset.field;
    if (key && errors[key]) setError(key, '');
  });

  custom.addEventListener('focus', () => {
    customRadio.checked = true;
  });

  form.addEventListener('reset', () => {
    // The browser clears the controls itself; this clears everything around them.
    clearErrors();
    showEmpty();
    requestAnimationFrame(() => volume.focus());
  });

  $('calc-example')?.addEventListener('click', () => {
    clearErrors();
    volume.value = '500';
    hours.value = '4';
    minutes.value = '0';
    $('calc-drop-20').checked = true;
    custom.value = '';
    showEmpty();
    form.requestSubmit();
  });
}
