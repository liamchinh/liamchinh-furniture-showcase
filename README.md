# Furniture store features for Shopify

Furniture shoppers ask two things before they buy: *will it fit?* and *what goes with it?*
I built a set of product and collection page features that answer both, on top of Shopify's
Horizon theme and without apps

![Four matching products above Buy the set, with five items selected, a total and one button](images/complete-the-room-desktop.webp)

> This repository shows the code I wrote, not a theme you can install. Horizon is made by
> Shopify and its license limits how themes based on it are shared, so the full theme is in
> a private repository

## Features

### Will it fit?

![A space of 200 by 100 cm fits the sofa and a doorway is 2 cm too small](images/will-it-fit-desktop.webp)

- Shoppers enter their space and doorway, and see whether the product fits and by how much
- A space is tried in both directions, so a product that only fits turned 90° says so
- It follows the selected variant and the metric / imperial switch
- Sizes are kept in centimetres, so switching units back and forth does not change them
- The result is an estimate from the overall size. Corners, stairs, removable parts and
  packaging are not included, and the page says so

Code: [fit-math.js](assets/fit-math.js), [fit-check.js](assets/fit-check.js),
[fit-check.liquid](snippets/fit-check.liquid), [dimension-in-cm.liquid](snippets/dimension-in-cm.liquid)

### Find what fits your space

![Living Room collection with a space of 200 by 100 cm and a fit label under each product](images/space-finder-desktop.webp)

- Shoppers enter their space once on a collection page, and each product says "Fits your space",
  "Fits when turned", "Fits in 2 seats" or "Too big by 90 cm"
- Product pages open with the same space filled in
- The labels keep working after filtering, sorting and infinite scroll
- Products are labelled, not filtered or reordered. Only width and depth are compared, and the
  page says so
- A product without both sizes gets no label

Code: [space-finder.js](assets/space-finder.js), [space-finder.liquid](snippets/space-finder.liquid),
[space-fit-label.liquid](snippets/space-fit-label.liquid),
[fit-preferences.js](assets/fit-preferences.js). Horizon's collection section renders both
snippets, so that file is not included here

### Buy the set

- One list with the product and everything that goes with it, a total and one button
- All selected items go to the cart in a single Cart AJAX request
- The viewed product follows the variant picker of the page, the others have their own select
- Sold-out items cannot be selected, and a failed request keeps the selection
- It sends the cart events the theme already listens to, so the cart count updates without
  changes to Horizon's cart code

Code: [room-set.js](assets/room-set.js), [room-set.liquid](snippets/room-set.liquid),
[room-set-item.liquid](snippets/room-set-item.liquid)

### Specifications in metric and imperial

| Metric | Imperial |
| --- | --- |
| ![Specifications and Will it fit? in metric units](images/specs-metric-mobile.webp) | ![Specifications and Will it fit? in imperial units, above Buy the set](images/specs-imperial-and-complete-the-room-mobile.webp) |

- Each row reads a product metafield, and a variant can override the value
- Liquid converts the values, so both unit systems are in the HTML from the first render
- The default unit stays readable without JavaScript
- The shopper's choice is remembered on later pages

Code: [product-specs.liquid](blocks/product-specs.liquid),
[_product-spec-row.liquid](blocks/_product-spec-row.liquid), [product-specs.js](assets/product-specs.js),
[unit-toggle.liquid](snippets/unit-toggle.liquid),
[unit-toggle-styles.liquid](snippets/unit-toggle-styles.liquid)

### Complete the room

A section that shows the products a merchant picked to go with each item. It is built from
Horizon's own section and product cards, so its code is not included here

## Tests

The size calculations and the saved space and unit are separate modules with no dependency on
Shopify. 18 tests cover them

```bash
node --test tests/*.test.mjs
```

Needs Node.js 22.7 or later. In the full theme, these tests and Theme Check run in GitHub
Actions on every pull request

## Whole page

<details>
<summary>Product page and home page</summary>

![Product page with specifications, Will it fit?, a dimension drawing and Buy the set](images/product-page-desktop.webp)

![Home page with a living room hero, rooms, products and materials](images/home-page-desktop.webp)

</details>

## Credits

Horizon, its Component framework and the cart are by Shopify. The files in this repository
import from them, so they do not run on their own. The exceptions are `fit-math.js`,
`fit-preferences.js` and their tests
