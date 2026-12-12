import { Component } from '@theme/component';
import { formatMoney } from '@theme/money-formatting';
import { CartErrorEvent, CartLinesUpdateEvent, StandardEvents } from '@shopify/events';

/**
 * Adds several products to the cart in one request. Prices come from Liquid, this
 * component sums the selected rows and follows the same cart events as the product form.
 *
 * @typedef {object} RoomSetRefs
 * @property {HTMLElement[]} rows
 * @property {HTMLElement} total
 * @property {HTMLButtonElement} button
 * @property {HTMLElement} status
 *
 * @extends {Component<RoomSetRefs>}
 */
class RoomSetComponent extends Component {
  requiredRefs = ['rows', 'total', 'button', 'status'];

  #pending = false;

  /** @type {AbortController | undefined} */
  #abortController;

  connectedCallback() {
    super.connectedCallback();

    this.#abortController?.abort();
    this.#abortController = new AbortController();
    document.addEventListener(StandardEvents.productSelect, this.#handleProductSelect, {
      signal: this.#abortController.signal,
    });

    this.update();
  }

  updatedCallback() {
    super.updatedCallback();
    this.update();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#abortController?.abort();
  }

  /** Recalculates row prices, the total and the button label. */
  update() {
    const { rows, total, button } = this.refs;
    let sum = 0;

    for (const row of rows) {
      const { price } = getItem(row);
      const amount = row.querySelector('.room-set__amount');
      if (amount) amount.textContent = this.#formatMoney(price);
      if (isSelected(row)) sum += price;
    }

    const count = rows.filter(isSelected).length;
    total.textContent = this.#formatMoney(sum);
    button.textContent = JSON.parse(this.dataset.labels ?? '[]')[count] ?? '';
    button.disabled = count === 0;
  }

  async addToCart() {
    const items = this.refs.rows.filter(isSelected).map(getItem);
    if (this.#pending || items.length === 0) return;

    this.#setPending(true);
    this.#setStatus('');

    try {
      const response = await fetch(Theme.routes.cart_add_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          items: items.map(({ id, quantity }) => ({ id, quantity })),
          sections: getCartSectionIds().join(','),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        this.#showError(data.description || data.message, 'INVALID');
        return;
      }

      this.#setStatus(this.dataset.addedText ?? '');
      // The items are in the cart by now, so a failed refresh is not a failed add
      await this.#announceCart(items, data.sections).catch(console.error);
    } catch (error) {
      console.error(error);
      this.#showError('', 'SERVICE_UNAVAILABLE');
    } finally {
      this.#setPending(false);
    }
  }

  /**
   * Tells the cart drawer, cart icon and product forms that items were added. The event is
   * sent after the request, so a failed add does not open the drawer over the message.
   * @param {{ id: number, quantity: number }[]} items
   * @param {Record<string, string>} [sections]
   */
  async #announceCart(items, sections) {
    const response = await fetch(`${Theme.routes.cart_url}.json`, { headers: { Accept: 'application/json' } });
    const cart = await response.json();

    this.dispatchEvent(
      new CartLinesUpdateEvent({
        action: 'add',
        context: 'product',
        lines: items.map(({ id, quantity }) => ({ merchandiseId: String(id), quantity })),
        promise: Promise.resolve({
          cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
          detail: { items: cart.items, source: 'room-set-component', sections, didError: false },
        }),
      })
    );
  }

  /**
   * Keeps the viewed product's row on the variant picked at the top of the page.
   * @param {Event & { promise?: Promise<any> }} event
   */
  #handleProductSelect = (event) => {
    const row = this.refs.rows.find((item) => item.dataset.currentProduct);
    if (!row || !(event.target instanceof Element) || event.target.closest('product-card, dialog')) return;

    event.promise
      ?.then(({ detail }) => {
        if (String(detail?.productId) !== row.dataset.currentProduct) return;

        const variant = detail.resource;
        const checkbox = getCheckbox(row);
        const available = Boolean(variant?.available);

        if (variant) {
          const quantity = variant.quantity_rule?.min ?? 1;
          row.dataset.variantId = String(variant.id);
          row.dataset.quantity = String(quantity);
          row.dataset.price = String(variant.price * quantity);

          const title = row.querySelector('.room-set__variant');
          if (title) title.textContent = variant.title;
        }

        // Reselect the product only when it was unavailable, so a shopper's choice is kept
        if (checkbox) {
          if (checkbox.disabled && available) checkbox.checked = true;
          if (!available) checkbox.checked = false;
          checkbox.disabled = !available;
        }
        row.querySelector('.room-set__amount')?.toggleAttribute('hidden', !available);
        row.querySelector('.room-set__unavailable')?.toggleAttribute('hidden', available);

        this.update();
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('[room-set] Event promise rejected:', error);
      });
  };

  /**
   * @param {string} message
   * @param {'INVALID' | 'SERVICE_UNAVAILABLE'} code
   */
  #showError(message, code) {
    const error = message || this.dataset.errorText || '';
    this.#setStatus(error, 'error');
    this.dispatchEvent(new CartErrorEvent({ error, code }));
  }

  /**
   * @param {string} message
   * @param {string} [state]
   */
  #setStatus(message, state = 'success') {
    this.refs.status.dataset.state = state;
    this.refs.status.textContent = message;
  }

  /** @param {boolean} pending */
  #setPending(pending) {
    // aria-disabled keeps focus on the button, the flag blocks a second request
    this.#pending = pending;
    this.refs.button.setAttribute('aria-disabled', String(pending));
  }

  /** @param {number} cents */
  #formatMoney(cents) {
    return formatMoney(cents, this.dataset.moneyFormat ?? '{{amount}}', this.dataset.currency ?? '');
  }
}

/** @param {HTMLElement} row */
function getCheckbox(row) {
  return /** @type {HTMLInputElement | null} */ (row.querySelector('input[type="checkbox"]'));
}

/** @param {HTMLElement} row */
function isSelected(row) {
  const checkbox = getCheckbox(row);
  return Boolean(checkbox?.checked && !checkbox.disabled);
}

/**
 * Reads the chosen variant from the select, or from the row when there is no select.
 * @param {HTMLElement} row
 */
function getItem(row) {
  const { variantId, quantity, price } =
    /** @type {HTMLElement} */ (row.querySelector('option:checked') ?? row).dataset;
  return { id: Number(variantId), quantity: Number(quantity), price: Number(price) };
}

function getCartSectionIds() {
  /** @type {NodeListOf<HTMLElement>} */
  const components = document.querySelectorAll('cart-items-component');
  return Array.from(components, (component) => component.dataset.sectionId).filter(Boolean);
}

if (!customElements.get('room-set-component')) {
  customElements.define('room-set-component', RoomSetComponent);
}
