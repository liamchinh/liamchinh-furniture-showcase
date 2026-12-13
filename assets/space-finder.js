import { Component } from '@theme/component';
import { fromCm, summarizeFit, toCm } from '@theme/fit-math';
import {
  SPACE_CHANGE_EVENT,
  UNIT_CHANGE_EVENT,
  UNITS,
  readSpace,
  readUnit,
  saveSpace,
  saveUnit,
} from '@theme/fit-preferences';
import { debounce } from '@theme/utilities';

// Waits for a pause in typing, so the labels do not flicker between digits
const UPDATE_DELAY = 400;

/**
 * Takes the shopper's space on a collection page. The labels on the product cards read the
 * space, unit and texts from here. Sizes are in centimetres.
 *
 * @typedef {object} SpaceFinderRefs
 * @property {HTMLInputElement[]} inputs
 * @property {HTMLElement} status
 * @property {HTMLButtonElement[]} buttons
 *
 * @extends {Component<SpaceFinderRefs>}
 */
class SpaceFinderComponent extends Component {
  requiredRefs = ['inputs', 'status', 'buttons'];

  /** @type {import('@theme/fit-preferences').Space} */
  space = {};

  /** @type {AbortController | undefined} */
  #abortController;

  connectedCallback() {
    super.connectedCallback();

    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    document.addEventListener(UNIT_CHANGE_EVENT, this.#handleUnitChange, { signal });
    window.addEventListener('pageshow', this.#handlePageShow, { signal });
    // Saves a size typed just before opening a product
    window.addEventListener('pagehide', this.#announce.flush, { signal });

    this.#restore();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#abortController?.abort();
    this.#announce.cancel();
  }

  /** @param {Event} event */
  setUnit(event) {
    const unit = event.target instanceof HTMLElement ? event.target.dataset.unit : undefined;
    if (unit && UNITS.includes(unit)) saveUnit(unit);
  }

  /** @param {InputEvent & { target: HTMLInputElement }} event */
  handleInput({ target }) {
    const side = target.dataset.side === 'depth' ? 'depth' : 'width';

    if (target.valueAsNumber > 0) this.space[side] = toCm(target.valueAsNumber, this.unit);
    else delete this.space[side];

    this.#announce();
  }

  get unit() {
    return this.dataset.activeUnit ?? 'metric';
  }

  #announce = debounce(() => {
    this.#updateStatus();
    saveSpace(this.space);
  }, UPDATE_DELAY);

  #restore() {
    this.space = readSpace();
    this.#showUnit(readUnit() ?? this.unit);
    this.#updateStatus();
  }

  // The browser can show this page again as it was, after the space changed on a product page
  #handlePageShow = (/** @type {PageTransitionEvent} */ event) => {
    if (!event.persisted) return;
    this.#restore();
    saveSpace(this.space);
  };

  /** @param {Event} event */
  #handleUnitChange = (event) => {
    if (event instanceof CustomEvent) this.#showUnit(event.detail.unit);
  };

  /** @param {string} unit */
  #showUnit(unit) {
    this.dataset.activeUnit = unit;
    for (const button of this.refs.buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.unit === unit));
    }
    for (const input of this.refs.inputs) {
      const size = this.space[input.dataset.side === 'depth' ? 'depth' : 'width'];
      input.value = size ? String(fromCm(size, unit)) : '';
    }
  }

  #updateStatus() {
    this.refs.status.hidden = !(this.space.width && this.space.depth);
  }
}

/**
 * Says whether one product fits the space. It fills itself in when it is added to the page, so
 * cards loaded while scrolling need nothing else.
 */
class SpaceFitLabel extends HTMLElement {
  /** @type {AbortController | undefined} */
  #abortController;

  connectedCallback() {
    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    document.addEventListener(SPACE_CHANGE_EVENT, this.#update, { signal });
    document.addEventListener(UNIT_CHANGE_EVENT, this.#update, { signal });
    this.#update();
  }

  disconnectedCallback() {
    this.#abortController?.abort();
  }

  #update = () => {
    const finder = this.closest('.shopify-section')?.querySelector('space-finder-component');
    const message = this.querySelector('[data-message]');
    if (!(finder instanceof SpaceFinderComponent) || !message) return;

    const { width, depth } = finder.space;
    if (!width || !depth) {
      this.hidden = true;
      return;
    }

    const { status, value, over } = summarizeFit(JSON.parse(this.dataset.variants ?? '[]'), { width, depth });
    const { fits, turned, some, someUnnamed, tooBig } = finder.dataset;
    const amount = `${fromCm(over, finder.unit)} ${finder.unit === 'imperial' ? 'in' : 'cm'}`;
    const texts = {
      fits,
      turned,
      some: value === null ? someUnnamed : some?.replace('[value]', () => value),
      'too-big': tooBig?.replace('[amount]', amount),
    };

    message.textContent = texts[status] ?? '';
    this.toggleAttribute('data-fits', status !== 'too-big');
    this.hidden = false;
  };
}

// The labels read from the finder, so it has to be ready first
if (!customElements.get('space-finder-component')) {
  customElements.define('space-finder-component', SpaceFinderComponent);
}
if (!customElements.get('space-fit-label')) {
  customElements.define('space-fit-label', SpaceFitLabel);
}
