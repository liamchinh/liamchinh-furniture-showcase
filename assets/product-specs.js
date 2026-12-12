import { Component } from '@theme/component';
import { morph } from '@theme/morph';
import { StandardEvents, ProductSelectEvent } from '@shopify/events';

const STORAGE_KEY = 'product-specs-unit';
const UNIT_CHANGE_EVENT = 'product-specs:unit-change';
const UNITS = ['metric', 'imperial'];

/**
 * Switches product specification values between metric and imperial units.
 * Both systems are rendered by Liquid. This component only toggles which one is shown,
 * and keeps every instance on the page and later visits on the same choice.
 * It also swaps in the selected variant's specifications and diagram.
 *
 * @typedef {{ buttons: HTMLButtonElement[], fitCheck?: HTMLElement & { setUnit?: (unit: string) => void } }} ProductSpecsRefs
 * @extends {Component<ProductSpecsRefs>}
 */
class ProductSpecsComponent extends Component {
  /** @type {AbortController | undefined} */
  #abortController;

  connectedCallback() {
    super.connectedCallback();

    this.#abortController?.abort();
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    document.addEventListener(UNIT_CHANGE_EVENT, this.#handleUnitChange, { signal });
    this.closest('.shopify-section, dialog')?.addEventListener(StandardEvents.productSelect, this.#handleProductSelect, {
      signal,
    });

    const storedUnit = readStoredUnit();
    if (storedUnit) this.#applyUnit(storedUnit);
  }

  // A morph resets data-active-unit to the server default, so reapply the stored choice
  updatedCallback() {
    super.updatedCallback();

    const storedUnit = readStoredUnit();
    if (storedUnit) this.#applyUnit(storedUnit);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#abortController?.abort();
  }

  /**
   * Handles a click on a unit button.
   * @param {Event} event
   */
  setUnit(event) {
    const button = event.target instanceof Element ? event.target.closest('[data-unit]') : null;
    const unit = button?.getAttribute('data-unit');
    if (!unit || !UNITS.includes(unit)) return;

    try {
      localStorage.setItem(STORAGE_KEY, unit);
    } catch {
      // Storage can be unavailable (private mode). The toggle still works for this page.
    }

    document.dispatchEvent(new CustomEvent(UNIT_CHANGE_EVENT, { detail: { unit } }));
  }

  /** @param {Event} event */
  #handleUnitChange = (event) => {
    if (event instanceof CustomEvent) this.#applyUnit(event.detail.unit);
  };

  /**
   * Renders the selected variant's values while keeping the current unit.
   * @param {ProductSelectEvent} event
   */
  #handleProductSelect = (event) => {
    if (!(event.target instanceof Element) || event.target.closest('product-card')) return;

    event.promise
      .then(({ detail }) => {
        const newSpecs = detail?.html?.querySelector(
          `product-specs-component[data-block-id="${this.dataset.blockId}"]`
        );
        if (!(newSpecs instanceof HTMLElement)) return;

        morph(this, newSpecs, { childrenOnly: true });
        this.hidden = newSpecs.hidden;

        // The new buttons carry the server default, so refresh refs and restore the active unit
        super.updatedCallback();
        this.#applyUnit(this.dataset.activeUnit ?? UNITS[0]);
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('[product-specs] Event promise rejected:', error);
      });
  };

  /** @param {string} unit */
  #applyUnit(unit) {
    if (!UNITS.includes(unit)) return;

    this.dataset.activeUnit = unit;
    for (const button of this.refs.buttons ?? []) {
      button.setAttribute('aria-pressed', String(button.dataset.unit === unit));
    }

    // Until its module loads the fit check has no setUnit, and reads the unit when it connects
    this.refs.fitCheck?.setUnit?.(unit);
  }
}

/** @returns {string | null} */
function readStoredUnit() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

if (!customElements.get('product-specs-component')) {
  customElements.define('product-specs-component', ProductSpecsComponent);
}
