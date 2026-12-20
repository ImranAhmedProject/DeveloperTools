import type { ToolMeta } from './types';

/** Tool metadata: CSS generators and layout playgrounds. One object per tool; see docs/ADDING-TOOLS.md. */

const CSS_COLOR_4 = { label: 'CSS Color Module Level 4 (W3C) — includes color interpolation', url: 'https://www.w3.org/TR/css-color-4/', kind: 'spec' } as const;
const CSS_IMAGES_3 = { label: 'CSS Images Module Level 3 (W3C) — gradients', url: 'https://www.w3.org/TR/css-images-3/', kind: 'spec' } as const;
const MDN_LINEAR_GRADIENT = { label: 'MDN — linear-gradient()', url: 'https://developer.mozilla.org/docs/Web/CSS/gradient/linear-gradient', kind: 'reference' } as const;
const MDN_USING_GRADIENTS = { label: 'MDN — Using CSS gradients', url: 'https://developer.mozilla.org/docs/Web/CSS/CSS_Images/Using_CSS_gradients', kind: 'reference' } as const;

const MDN_BOX_SHADOW = { label: 'MDN — box-shadow', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/box-shadow', kind: 'reference' } as const;
const MDN_ADVANCED_BOX_EFFECTS = { label: 'MDN — Advanced box effects (shadows)', url: 'https://developer.mozilla.org/en-US/docs/Learn/CSS/Styling_boxes/Advanced_box_effects', kind: 'reference' } as const;
const CSS_BACKGROUNDS_3 = { label: 'CSS Backgrounds and Borders Module Level 3 (W3C)', url: 'https://www.w3.org/TR/css-backgrounds-3/', kind: 'spec' } as const;

const MDN_BORDER_RADIUS = { label: 'MDN — border-radius', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/border-radius', kind: 'reference' } as const;

const MDN_CLAMP = { label: 'MDN — clamp()', url: 'https://developer.mozilla.org/docs/Web/CSS/clamp%28%29', kind: 'reference' } as const;
const WEBDEV_MIN_MAX_CLAMP = { label: 'web.dev — min(), max() and clamp()', url: 'https://web.dev/articles/min-max-clamp', kind: 'reference' } as const;
const WEBDEV_FLUID_TYPE = { label: 'web.dev — Responsive and fluid typography with Baseline CSS features', url: 'https://web.dev/articles/baseline-in-action-fluid-type', kind: 'reference' } as const;
const WCAG_RESIZE_TEXT = { label: 'W3C — Understanding SC 1.4.4 Resize Text', url: 'https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html', kind: 'spec' } as const;
const SMASHING_FLUID_A11Y = { label: 'Smashing Magazine — Addressing accessibility concerns with using fluid type (Maxwell Barvian)', url: 'https://smashingmagazine.com/2023/11/addressing-accessibility-concerns-fluid-type', kind: 'reference' } as const;
const ROSELLI_ZOOM = { label: 'Adrian Roselli — Responsive type and zoom', url: 'https://adrianroselli.com/2019/12/responsive-type-and-zoom.html', kind: 'reference' } as const;

const MDN_FLEX_BASICS = { label: 'MDN — Basic concepts of flexbox', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Basic_concepts_of_flexbox', kind: 'reference' } as const;
const MDN_LEARN_FLEXBOX = { label: 'MDN Learn — Flexbox', url: 'https://developer.mozilla.org/docs/Learn_web_development/Core/CSS_layout/Flexbox', kind: 'reference' } as const;
const MDN_FLEX = { label: 'MDN — flex (shorthand)', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/flex', kind: 'reference' } as const;
const MDN_ORDERING_FLEX = { label: 'MDN — Ordering flex items', url: 'https://developer.mozilla.org/docs/Web/CSS/CSS_flexible_box_layout/Ordering_flex_items', kind: 'reference' } as const;
const W3C_FLEXBOX = { label: 'W3C — CSS Flexible Box Layout Module Level 1', url: 'https://www.w3.org/TR/css-flexbox-1/', kind: 'spec' } as const;
const WCAG_MEANINGFUL_SEQUENCE = { label: 'W3C — Understanding SC 1.3.2 Meaningful Sequence', url: 'https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html', kind: 'spec' } as const;
const WCAG_FOCUS_ORDER = { label: 'W3C — Understanding SC 2.4.3 Focus Order', url: 'https://www.w3.org/WAI/WCAG22/Understanding/focus-order', kind: 'spec' } as const;
const WEBAIM_FLEXBOX = { label: 'WebAIM — Flexbox and the screen reader experience', url: 'https://webaim.org/blog/flexbox-and-the-screen-reader-experience/', kind: 'reference' } as const;

const MDN_GRID_BASICS = { label: 'MDN — Basic concepts of grid layout', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout/Basic_Concepts_of_Grid_Layout', kind: 'reference' } as const;
const MDN_GRID_LINES = { label: 'MDN — Grid layout using line-based placement', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout/Line-based_placement', kind: 'reference' } as const;
const MDN_GRID_AUTO_PLACEMENT = { label: 'MDN — Auto-placement in grid layout', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout/Auto-placement_in_grid_layout', kind: 'reference' } as const;
const MDN_GRID_NAMED_LINES = { label: 'MDN — Layout using named grid lines', url: 'https://developer.mozilla.org/docs/Web/CSS/Guides/Grid_layout/Named_grid_lines', kind: 'reference' } as const;
const MDN_REPEAT = { label: 'MDN — repeat()', url: 'https://developer.mozilla.org/docs/Web/CSS/repeat', kind: 'reference' } as const;
const W3C_GRID = { label: 'W3C — CSS Grid Layout Module Level 1', url: 'https://www.w3.org/TR/css-grid-1/', kind: 'spec' } as const;

export const frontendDesignCssTools: ToolMeta[] = [
  {
    slug: 'css-gradient-generator',
    category: 'frontend',
    title: { en: 'CSS Gradient Generator', bn: 'CSS গ্র্যাডিয়েন্ট জেনারেটর' },
    description: {
      en: 'Build linear, radial and conic CSS gradients with a live preview. Edit color stops, angle, repeating and OKLCH blending, then copy ready-to-use CSS with a solid fallback color.',
      bn: 'লাইভ প্রিভিউ সহ লিনিয়ার, র‍্যাডিয়াল ও কনিক CSS গ্র্যাডিয়েন্ট বানান। রঙের স্টপ, কোণ, রিপিটিং ও OKLCH মিশ্রণ ঠিক করে ফলব্যাক রঙসহ প্রস্তুত CSS কপি করুন।'
    },
    keywords: ['css gradient', 'gradient generator', 'linear gradient', 'radial gradient', 'conic gradient', 'repeating gradient', 'background gradient', 'color stops', 'oklch gradient'],
    icon: 'paintbrush',
    related: ['color-picker', 'css-box-shadow-generator', 'hex-to-rgb', 'hsl-color-converter'],
    guide: {
      en: {
        how: [
          'Pick a **Type**: Linear (a straight blend), Radial (spreads out from a point) or Conic (sweeps around a point like a color wheel). The preset chips under the preview give you a quick start.',
          'Set the geometry. For Linear, move **Angle** or press an arrow (0° points up, 90° points right, angles grow clockwise). For Radial choose the shape, size and center. For Conic choose the start angle and center.',
          'Edit the **Color stops**. Type any color (`#3b82f6`, `rgb(59 130 246)`, `hsl(217 91% 60%)`, `oklch(0.62 0.19 260)`) or press the color box. Each stop has a position in % or px. **Add stop** inserts a new one halfway between the last two.',
          'Tidy the list with **Sort by position**, **Spread evenly** or **Reverse colors**. Press **Random** for a new idea.',
          'Under **Output options** choose how colors are written, whether to use `background` or `background-image`, and whether to add a plain color for browsers that cannot read the gradient. Then press **Copy** or **Download**.'
        ],
        tips: [
          'Two stops at the same position make a hard edge. That is how stripes are made; try the **Stripes** preset.',
          'For a repeating gradient the last stop must be below 100% (for example 20%). Otherwise the pattern fills the box once and never repeats.',
          'Blending in OKLab or OKLCH often gives a more even transition than the default. OKLCH keeps colors vivid by travelling through the hues in between (blue to yellow passes through green), so check the preview.',
          'Leave the color fallback on. It costs one line and gives old browsers a sensible background.',
          'A stop without a position is placed by the browser. Leave the position empty only when you want an even spread.'
        ],
        limits: [
          'You cannot paste an existing gradient to edit it; build it here, or copy the result into your stylesheet.',
          'The preview is drawn by your own browser. If it does not understand a value (for example `in oklch` in an old browser) the preview is empty, but the CSS is still what a newer browser needs.',
          'At most 12 color stops. Conic gradients always place stops in %, because they are measured around a circle.',
          'Color names such as `tomato` are not supported yet: use hex, rgb(), hsl(), hwb() or oklch().',
          'Colors that are not fully opaque are written as 8-digit hex, `rgba()` or `hsla()`, depending on the notation you pick.'
        ],
        faq: [
          { q: 'Why does 0° point up?', a: 'In CSS the angle of a linear gradient is measured clockwise from the top: 0deg goes to the top, 90deg to the right, 180deg to the bottom and 270deg to the left.' },
          { q: 'What is the difference between background and background-image?', a: 'background is a shorthand that also resets the color, size, position and repeat of the background. background-image sets only the image layer, so use it when other background properties are set elsewhere.' },
          { q: 'Can I use transparent colors?', a: 'Yes. Type something like rgb(0 0 0 / 50%) or #00000080. The preview sits on a checkerboard so you can see the see-through parts.' },
          { q: 'Does anything I enter leave my browser?', a: 'No. The gradient is built on this page and nothing is saved or sent.' }
        ],
        learnMore: [MDN_LINEAR_GRADIENT, MDN_USING_GRADIENTS, CSS_IMAGES_3, CSS_COLOR_4]
      }
    }
  },
  {
    slug: 'css-box-shadow-generator',
    category: 'frontend',
    title: { en: 'CSS Box Shadow Generator', bn: 'CSS বক্স শ্যাডো জেনারেটর' },
    description: {
      en: 'Design CSS box shadows with a live preview. Stack layers, set offset, blur, spread and opacity with sliders or exact numbers, load an existing shadow to edit it, and copy the CSS.',
      bn: 'লাইভ প্রিভিউ সহ CSS বক্স শ্যাডো ডিজাইন করুন। একাধিক লেয়ার, অফসেট, ব্লার, স্প্রেড ও অপাসিটি স্লাইডার বা সঠিক সংখ্যায় ঠিক করুন, বিদ্যমান শ্যাডো লোড করে এডিট করুন এবং CSS কপি করুন।'
    },
    keywords: ['box shadow', 'css shadow', 'box-shadow generator', 'drop shadow', 'inset shadow', 'layered shadow', 'elevation', 'shadow preview'],
    icon: 'layers',
    related: ['css-gradient-generator', 'css-border-radius-generator', 'color-picker', 'hex-to-rgb'],
    guide: {
      en: {
        how: [
          'Start from a preset chip, or edit the default Card shadow. The preview updates as you work. The box color, background color and corner radius above the presets only change the preview; they are not part of the CSS.',
          'For each layer set **Horizontal offset**, **Vertical offset**, **Blur**, **Spread** and **Opacity**. Drag a slider, or type an exact number in the box beside it. Typed numbers can go beyond the slider’s range.',
          'Change the layer color by typing any color (`#00000040`, `rgb(0 0 0 / 25%)`, `hsl(220 20% 20% / 30%)`) or pressing the color box. Tick **Inset** to draw the shadow inside the box.',
          'Press **Add layer** to stack more shadows. The first layer is drawn on top; use the arrows to reorder, or duplicate and remove layers.',
          'Already have a shadow? Paste it into **Load from CSS** and press **Load into the editor** to adjust it.',
          'Choose how colors and lengths are written (px or rem) under **Output options**, then press **Copy** or **Download**.'
        ],
        tips: [
          'Several soft layers with small offsets usually look more natural than one large shadow. The **Layered** preset shows the idea.',
          'A negative spread pulls the shadow in, so it only shows on the sides you want. The **Card** preset uses this.',
          'A shadow with no blur and only spread makes a ring that follows the corner radius and, unlike a border, does not change the size of the box. See the **Ring** preset.',
          'Blur 0 gives a hard edge, which is the base of the retro **Hard offset** look.',
          'Write lengths in rem if the shadow should grow with the visitor’s font size.'
        ],
        limits: [
          'This tool writes `box-shadow`. For text use `text-shadow`; for the outline of an image with transparent areas use `filter: drop-shadow()`.',
          'At most 8 layers.',
          '**Load from CSS** reads plain numbers and colors. Values that use `var()`, `calc()`, `env()`, `min()`, `max()` or `clamp()` depend on the page, so they cannot be read here.',
          'Color names such as `tomato` are not supported yet: use hex, rgb(), hsl(), hwb() or oklch().',
          'A shadow takes no space in the layout, so a parent with `overflow: hidden` can cut it off.'
        ],
        faq: [
          { q: 'What is the difference between blur and spread?', a: 'Spread makes the shadow bigger (positive) or smaller (negative) before it is softened. Blur then softens its edge: the higher the value, the softer and wider the fade.' },
          { q: 'Does a shadow push other elements around?', a: 'No. A box shadow is drawn outside the box without taking space, so it never moves neighbors. It can overlap them, and it can be clipped by a parent with overflow set to hidden.' },
          { q: 'Which layer is on top?', a: 'The first one in the list, which is also the first one in the CSS. Later layers are drawn behind it.' },
          { q: 'Are large shadows slow?', a: 'Big blur values on large elements that change often, for example in animations, can be costly to paint. Keep them for static elements, or test on a low-powered device.' },
          { q: 'Does anything I enter leave my browser?', a: 'No. The shadow is built on this page and nothing is saved or sent.' }
        ],
        learnMore: [MDN_BOX_SHADOW, MDN_ADVANCED_BOX_EFFECTS, CSS_BACKGROUNDS_3]
      }
    }
  },
  {
    slug: 'css-border-radius-generator',
    category: 'frontend',
    title: { en: 'CSS Border Radius Generator', bn: 'CSS বর্ডার রেডিয়াস জেনারেটর' },
    description: {
      en: 'Shape rounded corners with a live preview: one value for all corners, each corner on its own, or elliptical corners for pills and blobs. Edit an existing radius and copy the shortest CSS.',
      bn: 'লাইভ প্রিভিউ সহ গোলাকার কোণ বানান: সব কোণে একই মান, প্রতিটি কোণ আলাদা, অথবা পিল ও ব্লবের জন্য উপবৃত্তাকার কোণ। বিদ্যমান রেডিয়াস এডিট করুন এবং সংক্ষিপ্ততম CSS কপি করুন।'
    },
    keywords: ['border radius', 'rounded corners', 'border-radius generator', 'pill shape', 'blob shape', 'elliptical border radius', 'corner radius', 'css shapes'],
    icon: 'square-dashed',
    related: ['css-box-shadow-generator', 'css-gradient-generator', 'css-flexbox-playground', 'css-grid-playground'],
    guide: {
      en: {
        how: [
          'Press a preset chip for a quick start, or choose an **Editing mode**: **All corners** (one radius for the whole box), **Each corner** (four separate radii) or **Elliptical** (a horizontal and a vertical radius for each corner, for organic shapes).',
          'Choose the **Unit**: px gives a fixed size; % is measured against the box itself.',
          'Drag the sliders or type exact numbers in the boxes beside them. Typed numbers can go beyond the slider’s range.',
          'Set the **Preview width** and **Preview height** to the size of your real element. Percentages and the “fits the box” note depend on it.',
          'Already have a radius? Paste it into **Load from CSS** and press **Load into the editor**. The slash form such as `30% 70% / 70% 30%` works too.',
          'Press **Copy** or **Download**. The CSS uses the shortest form the language allows.'
        ],
        tips: [
          'A very large radius such as `9999px` makes a pill on any element, because browsers shrink radii until they fit the box.',
          '50% on a square gives a circle. On a rectangle it gives an ellipse.',
          'For blob shapes use Elliptical mode: the values before the slash are the horizontal radii and the values after it are the vertical radii, in the order top left, top right, bottom right, bottom left.',
          'To make a child such as an image follow the rounded corners of its parent, put `overflow: hidden` on the parent.'
        ],
        limits: [
          'The output is the `border-radius` shorthand. It does not write the longhand properties such as `border-top-left-radius`.',
          'The editor works in one unit at a time, so a pasted value that mixes px and % cannot be loaded.',
          '**Load from CSS** reads plain numbers. Values that use `var()`, `calc()`, `env()`, `min()`, `max()` or `clamp()` depend on the page and cannot be read here. rem and em are converted to px with 1rem = 16px.',
          'The preview size is only for the preview; it is not part of the CSS.'
        ],
        faq: [
          { q: 'In which order are the corners written?', a: 'Top left, top right, bottom right, bottom left: clockwise, starting at the top left. One value sets all four, two values set top-left and bottom-right first and top-right and bottom-left second, and three values set top-left, then top-right and bottom-left together, then bottom-right.' },
          { q: 'What does the slash do?', a: 'Each corner is a quarter of an ellipse. The values before the slash are the horizontal radii and the values after it are the vertical radii. Without a slash both are the same, so every corner is a circular arc.' },
          { q: 'Why does 100% look the same as 50%?', a: 'If the radii along a side add up to more than the side is long, the browser scales all radii down by the same factor until they fit. So two corners of 100% are drawn as 50% each.' },
          { q: 'Does anything I enter leave my browser?', a: 'No. Everything is calculated on this page and nothing is saved or sent.' }
        ],
        learnMore: [MDN_BORDER_RADIUS, CSS_BACKGROUNDS_3]
      }
    }
  },
  {
    slug: 'css-clamp-calculator',
    category: 'frontend',
    title: { en: 'CSS Clamp Calculator', bn: 'CSS ক্ল্যাম্প ক্যালকুলেটর' },
    description: {
      en: 'Make fluid font sizes and spacing with clamp(). Enter the smallest and largest size and the two screen widths; get the exact clamp() value, a live preview at any width and a table of sizes.',
      bn: 'clamp() দিয়ে ফ্লুইড ফন্ট সাইজ ও ব্যবধান বানান। সবচেয়ে ছোট ও বড় সাইজ এবং দুটি স্ক্রিন প্রস্থ দিন; সঠিক clamp() মান, যেকোনো প্রস্থে লাইভ প্রিভিউ ও সাইজের টেবিল পাবেন।'
    },
    keywords: ['css clamp', 'clamp calculator', 'fluid typography', 'fluid font size', 'responsive font size', 'clamp generator', 'viewport units', 'vw units', 'container query units'],
    icon: 'ruler',
    related: ['px-to-rem', 'rem-to-px', 'css-flexbox-playground', 'css-grid-playground'],
    guide: {
      en: {
        how: [
          'Press a preset chip such as **Body text** or **Heading** for a quick start, or fill in your own numbers.',
          'Enter the **Smallest size** and the **Largest size**, and choose whether you typed them in rem or px.',
          'Enter the **Narrow width** and the **Wide width** in px. The smallest size is used up to the narrow width, the size grows in a straight line between the two widths, and the largest size is used from the wide width onwards. 320 and 1280 are a common choice.',
          'Choose what the size is measured against. **Viewport width (vw)** suits most pages. Choose **Container width (cqi)** when the element sits inside a container that has `container-type: inline-size`.',
          'Choose the unit for the result. **rem** keeps working when a visitor changes the text size in their browser. px does not.',
          'Set the **CSS property**. The default is `font-size`; any length property works, such as `padding-inline` or `gap`, and so does a custom property such as `--fluid-size`.',
          'Drag the **Width** slider to see the exact size at that width, and look through the table of common widths.',
          'Press **Copy** for the full declaration, **Copy the value only** for just the `clamp()` part, or **Download**.'
        ],
        tips: [
          'Use the same two widths for all fluid sizes on a page, so type and spacing grow together.',
          'Put the value in a custom property, for example `--step-1: clamp(…);` in `:root`, then write `font-size: var(--step-1);` wherever you need it.',
          'For text, keep the largest size at no more than 2.5 times the smallest and test with the browser’s zoom. The tool warns when the ratio is higher.',
          'Check the preview at the widths of your real devices, not only at the two you entered. Between them the size changes smoothly and is not rounded to whole pixels.'
        ],
        limits: [
          'The size changes in a straight line between the two widths. If you want steps or a curve, use several clamp() values or media queries.',
          'The preview and the table use the root font size you enter (16 by default). A visitor who has changed their browser’s default text size sees rem values scaled by that setting.',
          'Container units (cqi) depend on the real container, which this page cannot reproduce. The preview and table treat the width you choose as the container’s width.',
          'The tool writes `clamp()` with a rem or px part and a vw or cqi part. It does not write `calc()` forms, `svw`/`lvw`/`dvw` units or `max()`/`min()` combinations.',
          'The 2.5 times warning is a guide for text only. It does not replace testing with browser zoom and a screen magnifier.'
        ],
        faq: [
          { q: 'How does clamp() make a size fluid?', a: 'clamp(min, preferred, max) gives the preferred value, but never less than min and never more than max. Here the preferred value is a straight line through your two points: a fixed part plus a part that grows with the width, such as 0.6667rem + 1.6667vw. Below the narrow width the line would go under the smallest size, so min takes over; above the wide width, max takes over.' },
          { q: 'Why does the middle value have both rem and vw?', a: 'The vw part makes the size grow with the screen. The rem part is the starting offset, and because it is a rem it still follows the visitor’s text-size setting and zoom. A size written only in vw ignores them, so the tool keeps the rem part whenever there is one.' },
          { q: 'Why does it warn when the largest size is more than 2.5 times the smallest?', a: 'WCAG 1.4.4 (Resize Text) expects text to be enlargeable to 200% without assistive technology. Maxwell Barvian’s analysis shows that fluid text passes in modern browsers when the largest size is no more than 2.5 times the smallest; with a larger ratio, zooming in may not make the text grow to 200%. Check the links under Learn more for the reasoning.' },
          { q: 'Why can the smallest size be larger than the largest?', a: 'It can: enter the size you want at the narrow width as the smallest size and the size at the wide width as the largest size. If the size shrinks as the screen grows, the tool writes the two bounds in the order clamp() requires and uses a negative vw part, and tells you so.' },
          { q: 'Does anything I enter leave my browser?', a: 'No. Everything is calculated on this page and nothing is saved or sent.' }
        ],
        learnMore: [MDN_CLAMP, WEBDEV_MIN_MAX_CLAMP, WEBDEV_FLUID_TYPE, WCAG_RESIZE_TEXT, SMASHING_FLUID_A11Y, ROSELLI_ZOOM]
      }
    }
  },
  {
    slug: 'css-flexbox-playground',
    category: 'frontend',
    title: { en: 'CSS Flexbox Playground', bn: 'CSS ফ্লেক্সবক্স প্লেগ্রাউন্ড' },
    description: {
      en: 'Try flexbox visually. Change direction, wrap, alignment and gaps, and each item’s grow, shrink, basis and order. See the result live, then copy the CSS and HTML.',
      bn: 'ফ্লেক্সবক্স চোখে দেখে শিখুন ও বানান। ডিরেকশন, র‍্যাপ, অ্যালাইনমেন্ট, গ্যাপ এবং প্রতিটি আইটেমের grow, shrink, basis ও order বদলে ফলাফল লাইভ দেখুন; CSS ও HTML কপি করুন।'
    },
    keywords: ['flexbox', 'flexbox playground', 'css flexbox', 'flex generator', 'flex layout', 'justify-content', 'align-items', 'flex-grow', 'flex-wrap'],
    icon: 'columns',
    related: ['css-grid-playground', 'css-clamp-calculator', 'css-box-shadow-generator', 'px-to-rem'],
    guide: {
      en: {
        how: [
          'Press a preset such as **Centered**, **Navbar**, **Equal columns**, **Wrapping cards**, **Sidebar layout** or **Column stack**, or start from the default.',
          'Set the container: `flex-direction` (row or column), `flex-wrap`, `justify-content` (spreads items along the main axis), `align-items` (lines them up across it) and the two gaps. `align-content` works only when the items wrap, so it is switched off until you choose wrap.',
          'Use **Preview width** and **Preview height** to see how the layout behaves in a narrower or taller box. These two sizes are only for the preview and are not in the CSS.',
          'Under **Items**, choose an item and set `flex-grow`, `flex-shrink`, `flex-basis`, `width`, `height`, `align-self` and `order`. **Copy to all items** applies the chosen item’s settings to every item. **Add item** and **Remove item** change how many there are (1 to 12).',
          'Read the notes under the preview. They point out common traps, such as a fixed height that stops an item stretching, or `flex-basis` overriding `width`.',
          'Copy or download the CSS and the HTML. Items that need no rule get no class, and items with identical settings share one rule.'
        ],
        tips: [
          '`flex: 1` is the usual way to share space equally. It means `flex: 1 1 0%`, so the content size is ignored while sharing. `flex: auto` (`1 1 auto`) starts from each item’s own size and then shares what is left.',
          'To keep an item at a fixed size, such as a sidebar, use `flex: 0 0 200px`. It will neither grow nor shrink.',
          'For cards that wrap, set the container to wrap and give each item `flex: 1 1 200px`: items are at least about 200px wide and fill the line.',
          'Use `gap` for the space between items instead of margins. It never adds space at the outer edges.',
          'To centre something both ways, use `justify-content: center` and `align-items: center` on a container that has a height.'
        ],
        limits: [
          'The tool covers one flex container and its direct children. Nested flex containers and the content inside the items are not part of it.',
          'The boxes in the preview have padding so that you can see them. An item whose width or height is auto is sized by its content on a real page, so for those items the preview is an approximation. Items with a set width and height are shown exactly.',
          'The tool writes `flex-direction` and `flex-wrap` as separate properties rather than the `flex-flow` shorthand. It does not cover `min-width`, `max-width`, margins such as `margin-left: auto`, `place-content`, or the `content` keyword for `flex-basis`.',
          'The preview is drawn by your own browser, so it shows what your browser does. Rare differences between browsers are not simulated.',
          'The tool cannot see your real HTML. The reading-order note appears whenever you use `order` or a reverse direction, whether or not it affects your page.'
        ],
        faq: [
          { q: 'What is the difference between justify-content and align-items?', a: 'justify-content works along the main axis, which is the direction of flex-direction: horizontal for a row, vertical for a column. align-items works across it. When you switch from row to column, the two swap their directions.' },
          { q: 'Why does align-items: stretch not stretch my item?', a: 'Stretching only applies to an item whose size across the line is auto. An item with a fixed height in a row, or a fixed width in a column, keeps that size. Set it back to auto and the item fills the line. The tool shows a note when this happens.' },
          { q: 'Why is my width ignored when flex-basis is set?', a: 'Unless flex-basis is auto, it is used instead of width (or height in a column) as the item’s starting size, and the item then grows or shrinks from there. Setting both is pointless, so keep one. The tool shows a note when you set both.' },
          { q: 'What is the difference between flex: 1, flex: auto and flex: none?', a: 'flex: 1 is 1 1 0%: the item may grow and shrink and starts from zero, so free space is shared equally. flex: auto is 1 1 auto: it may grow and shrink but starts from its own size. flex: none is 0 0 auto: it keeps its own size.' },
          { q: 'Is it fine to use order or the reverse directions?', a: 'They change only what the page looks like. Keyboard focus and screen readers still follow the order of the HTML, so a page can look right and read in a confusing order. WCAG 1.3.2 (Meaningful Sequence) and 2.4.3 (Focus Order) are about this. Prefer to put the HTML in the order you want people to read it.' },
          { q: 'Does anything I enter leave my browser?', a: 'No. The preview and the CSS are made on this page. Nothing is saved or sent.' }
        ],
        learnMore: [MDN_FLEX_BASICS, MDN_LEARN_FLEXBOX, MDN_FLEX, MDN_ORDERING_FLEX, W3C_FLEXBOX, WCAG_MEANINGFUL_SEQUENCE, WCAG_FOCUS_ORDER, WEBAIM_FLEXBOX]
      }
    }
  },
  {
    slug: 'css-grid-playground',
    category: 'frontend',
    title: { en: 'CSS Grid Playground', bn: 'CSS গ্রিড প্লেগ্রাউন্ড' },
    description: {
      en: 'Try CSS grid visually. Write the column and row tracks with live checking, place items by line or span, and copy the CSS and HTML. Mistakes are explained in plain words.',
      bn: 'CSS গ্রিড চোখে দেখে শিখুন ও বানান। কলাম ও সারির ট্র্যাক লিখলে সঙ্গে সঙ্গে যাচাই হয়; লাইন বা স্প্যান দিয়ে আইটেম বসান; CSS ও HTML কপি করুন। ভুল সহজ ভাষায় বোঝানো হয়।'
    },
    keywords: ['css grid', 'grid playground', 'grid generator', 'grid-template-columns', 'grid layout', 'repeat auto-fit', 'minmax', 'grid-column', 'css grid builder'],
    icon: 'layout-grid',
    related: ['css-flexbox-playground', 'css-clamp-calculator', 'css-box-shadow-generator', 'px-to-rem'],
    guide: {
      en: {
        how: [
          'Press a preset such as **Equal columns**, **Responsive cards**, **Page layout**, **Featured tile** or **Centered**, or start from the default of three equal columns.',
          'Type the tracks into `grid-template-columns` and `grid-template-rows`, for example `repeat(3, 1fr)`, `200px 1fr` or `repeat(auto-fit, minmax(200px, 1fr))`. The field is checked as you type and any mistake is explained under it. The `grid-auto-*` fields size the rows or columns that the template did not define.',
          'Choose `grid-auto-flow`, how items sit in their cell (`justify-items`, `align-items`), where the tracks sit when they do not fill the container (`justify-content`, `align-content`) and the two gaps.',
          'Use **Preview width** to see how the grid reacts to a narrower box, which is the quickest way to understand `auto-fit` and `auto-fill`. **Preview minimum height** gives rows in fr something to fill. Both are only for the preview and are not in the CSS.',
          'Under **Items**, choose an item and give it a place. For each side write `auto`, a line number (1 is the first line, -1 the last), `span 2`, or the name of a line from your template. `justify-self` and `align-self` override the container’s settings for that item.',
          'Read the notes under the preview, then copy or download the CSS and the HTML. Items that need no rule get no class, and items with identical settings share one rule.'
        ],
        tips: [
          '`repeat(auto-fit, minmax(200px, 1fr))` makes as many columns of at least 200px as fit and shares the rest, with no media queries. `auto-fit` collapses empty tracks, so a few items stretch to fill the row; `auto-fill` keeps the empty tracks.',
          'Use `minmax(0, 1fr)` instead of `1fr` when a long word or a wide image makes a column too wide. A plain `1fr` cannot shrink below its content.',
          'Line numbers count the lines between tracks, not the tracks. Three columns have four lines, so `grid-column: 1 / -1` always means all the way across the columns you defined, however many there are.',
          '`span` is often clearer than an end line: `grid-column: span 2` means two tracks wide wherever the item lands.',
          'Use `gap` for the space between tracks. It never adds space at the outer edges.'
        ],
        limits: [
          'The tool covers one grid container and its direct children. Nested grids, `subgrid`, `masonry` and `grid-template-areas` are not covered. Place items with lines and spans instead.',
          'Track lists are checked against the grammar in the CSS Grid specification, including the rule that auto-fill and auto-fit need fixed sizes. Values with `var()` are not supported. `calc()`, `min()`, `max()` and `clamp()` are accepted but their contents are not checked.',
          'A span on both sides of a placement is refused, even though browsers only ignore the second span, because it is almost always a mistake. The tool also treats a missing closing bracket as an error, although browsers quietly add it.',
          'The boxes in the preview have padding so that you can see them. A row sized auto grows with its content on a real page, so for auto rows the preview is an approximation. Fixed tracks are shown exactly.',
          'The preview is drawn by your own browser. If your browser does not understand a value that follows the grammar, the tool tells you and the preview ignores it.',
          'The tool cannot see your real HTML. The reading-order warning appears whenever you use `dense` packing, whether or not it affects your page. Explicit placement can also make the screen order differ from the HTML order, so check that too.'
        ],
        faq: [
          { q: 'What is the difference between auto-fit and auto-fill?', a: 'Both create as many tracks as fit. With auto-fill, tracks that have no item stay in the layout as empty space. With auto-fit, empty tracks shrink to nothing, so the items that exist grow to fill the row. With a full row of items they look the same.' },
          { q: 'Why does the tool refuse repeat(auto-fill, 1fr)?', a: 'To work out how many tracks fit, the browser needs each track to have a fixed size, such as 200px, a percentage, or minmax() with a fixed minimum or maximum. 1fr, auto, min-content and max-content have no fixed size, so the repeat count cannot be worked out. This tool follows the same rule as the browser and explains it.' },
          { q: 'Why is 1fr not allowed as the first value of minmax()?', a: 'The first value is the minimum size, and a minimum cannot be flexible. Use a length, a percentage, auto, min-content or max-content there, and put the fr unit in the second value, as in minmax(100px, 1fr).' },
          { q: 'What does an item do when I place it beyond the last column?', a: 'The browser adds more columns (or rows) to hold it. They are called implicit tracks. Their size comes from grid-auto-columns or grid-auto-rows, which is auto when you do not set them. The tool shows a note when an item reaches past the template.' },
          { q: 'What happens if the end line comes before the start line?', a: 'The browser swaps them, so 3 / 1 means 1 / 3. If both are the same line, the end is dropped and the item takes one track. The tool shows a note for both cases.' },
          { q: 'Is dense packing safe to use?', a: 'It can fill earlier gaps with later items, so the order on screen differs from the order in the HTML. Keyboard focus and screen readers follow the HTML, which can be confusing. WCAG 1.3.2 (Meaningful Sequence) and 2.4.3 (Focus Order) are about this. Use dense only where the order does not matter.' },
          { q: 'Does anything I enter leave my browser?', a: 'No. The preview and the CSS are made on this page. Nothing is saved or sent.' }
        ],
        learnMore: [MDN_GRID_BASICS, MDN_GRID_LINES, MDN_GRID_AUTO_PLACEMENT, MDN_GRID_NAMED_LINES, MDN_REPEAT, W3C_GRID, WCAG_MEANINGFUL_SEQUENCE, WCAG_FOCUS_ORDER]
      }
    }
  }
];
