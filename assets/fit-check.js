import { Component } from '@theme/component';
import { checkDoorway, checkSpace } from '@theme/fit-math';
import { debounce } from '@theme/utilities';

const CM_PER_INCH = 2.54;

// Waits for a pause in typing, so screen readers hear one result and not one per digit
const UPDATE_DELAY = 400;

/**
 * Tells shoppers whether the product fits their space and doorway. Measurements are kept
 * in centimetres, so switching units back and forth does not change them.
 *
 * @typedef {object} FitCheckRefs
 * @property {HTMLInputElement[]} inputs
 * @property {HTMLElement} spaceResult
 * @property {HTMLElement} doorwayResult
 *
 * @extends {Component<FitCheckRefs>}
 */
class FitCheckComponent extends Component {
  requiredRefs = ['inputs', 'spaceResult', 'doorwayResult'];

  #imperial = false;

  /**
   * Centimetres by field. A missing field is empty, NaN is a value that is not a size.
   * @type {Record<string, number>}
   */
  #sizes = {};

  connectedCallback() {
    super.connectedCallback();
    this.#syncUnit();
  }

  // A morph resets the inputs and results to the server markup
  updatedCallback() {
    super.updatedCallback();
    this.#syncUnit();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#updateLater.cancel();
  }

  /**
   * Shows every measurement in the given unit. Called by the specifications component.
   * @param {string} unit - `metric` or `imperial`.
   */
  setUnit(unit) {
    this.#imperial = unit === 'imperial';

    for (const input of this.refs.inputs) {
      const size = this.#sizes[input.dataset.field ?? ''];
      if (size === undefined) input.value = '';
      else if (size > 0) input.value = String(this.#toUnit(size));
    }

    this.#update();
  }

  /** @param {InputEvent & { target: HTMLInputElement }} event */
  handleInput({ target }) {
    const field = target.dataset.field ?? '';
    const isEmpty = target.value === '' && !target.validity.badInput;

    if (isEmpty) delete this.#sizes[field];
    else this.#sizes[field] = target.valueAsNumber > 0 ? target.valueAsNumber * this.#cmPerUnit : NaN;

    this.#updateLater();
  }

  #syncUnit() {
    const specs = /** @type {HTMLElement | null} */ (this.closest('product-specs-component'));
    this.setUnit(specs?.dataset.activeUnit ?? 'metric');
  }

  #update() {
    const { spaceResult, doorwayResult } = this.refs;
    const item = {
      width: Number(this.dataset.width),
      depth: Number(this.dataset.depth),
      height: Number(this.dataset.height),
    };
    const {
      'space.width': width = NaN,
      'space.depth': depth = NaN,
      'space.height': height,
      'doorway.width': doorWidth = NaN,
      'doorway.height': doorHeight = NaN,
    } = this.#sizes;

    if (width > 0 && depth > 0 && !Number.isNaN(height)) {
      const { fits, turned, spare, over } = checkSpace(item, { width, depth, height });
      const { spaceFits, spaceFitsTurned, spaceTooBig } = this.dataset;
      const message = fits ? (turned ? spaceFitsTurned : spaceFits) : spaceTooBig;
      this.#showResult(spaceResult, fits, message, { ...spare, amount: over });
    } else {
      spaceResult.hidden = true;
    }

    if (doorWidth > 0 && doorHeight > 0) {
      const { fits, spare, over } = checkDoorway(item, { width: doorWidth, height: doorHeight });
      const message = fits ? this.dataset.doorwayFits : this.dataset.doorwayTooBig;
      this.#showResult(doorwayResult, fits, message, { amount: fits ? spare : over });
    } else {
      doorwayResult.hidden = true;
    }
  }

  #updateLater = debounce(() => this.#update(), UPDATE_DELAY);

  /**
   * @param {HTMLElement} element
   * @param {boolean} fits
   * @param {string} [template] - Text with `[name]` where a length goes.
   * @param {Record<string, number>} [lengths] - Centimetres by name.
   */
  #showResult(element, fits, template = '', lengths = {}) {
    const text = template.replace(/\[(\w+)\]/g, (_, name) => {
      return `${this.#toUnit(lengths[name] ?? 0)} ${this.#imperial ? 'in' : 'cm'}`;
    });
    const message = element.querySelector('[data-message]');
    if (message && message.textContent !== text) message.textContent = text;
    element.toggleAttribute('data-fits', fits);
    element.hidden = false;
  }

  get #cmPerUnit() {
    return this.#imperial ? CM_PER_INCH : 1;
  }

  /**
   * Converts centimetres to the shown unit, rounded to one decimal like the specifications.
   * @param {number} cm
   */
  #toUnit(cm) {
    return Math.round((cm / this.#cmPerUnit) * 10) / 10;
  }
}

if (!customElements.get('fit-check-component')) {
  customElements.define('fit-check-component', FitCheckComponent);
}
