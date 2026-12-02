[[date|2026-11-30 21:12:04]]

How [branches](https://github.com/almms/portfolio/tree/main/src) work here.

`cluster` takes the categories in page order and splits them with `Math.ceil(n / 2)` until every one is a leaf. `place` walks the children first, then writes the parent.


a leaf's y is the centre of its bar, read from `getBoundingClientRect`. an internal node's y is the average of its children. x is `startX + depth * gap`, 16px and then 20px a column, so the root is the left stem and each split steps toward the bars.

the stem is `M x y0 V y1`. an arm is `H` across. when `curve` (6px) fits in that run, the corner is a cubic with the control points one `curve` in from each end. a leaf arm is a `linearGradient` with `gradientUnits="userSpaceOnUse"`. it holds the ink colour through `colorAt` (0.62), then that category's colour. `overlap` runs the stroke 3px into the bar.

the bar is a separate svg. `flare` draws a 2px stem, same as the rail stroke, opening to 12px across 28px, cubic bend at 0.42.

the number is the category index. `placeLabels` samples the arm at 0.82, 0.64, 0.46 and 0.28, above and below, and keeps the spot with clearance from the strokes and the other numbers. a category is added once its header has `is-typed`. an active category drops every branch that does not contain it to opacity 0.14.
