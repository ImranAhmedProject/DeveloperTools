/** Sample inputs of the HTML / CSS / JavaScript formatters and minifiers. Kept apart from the components so that tests can check every sample. */

export const HTML_FORMAT_SAMPLE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Sample page</title><style>body{margin:0;font-family:system-ui}.card{padding:1rem;border:1px solid #ddd}</style></head><body><header class="site-header"><nav><a href="/">Home</a> <a href="/docs">Docs</a> <a href="/about">About</a></nav></header><main><h1>Hello, world</h1><p>This is a <strong>sample</strong> paragraph with a <a href="https://example.com/a/very/long/link/to/show/wrapping" target="_blank" rel="noopener">long link</a> and some more text so that the line has to wrap.</p><ul><li>One</li><li>Two</li></ul><button type="button" class="btn btn-primary" id="save" disabled>Save</button></main><script>document.getElementById("save").addEventListener("click",function(){console.log("saved")})</script></body></html>`;

export const HTML_FORMAT_INVALID = `<div>
  <section>
    <p>Text</p>
  </div>
</section>`;

export const CSS_FORMAT_SAMPLE = `@import url("reset.css");:root{--brand:#0a7;--space:1rem}*,*::before,*::after{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#222}.card{display:grid;gap:var(--space);padding:calc(var(--space)*2);border:1px solid #ddd;border-radius:8px}.card:hover,.card:focus-within{box-shadow:0 2px 8px rgba(0,0,0,.15)}@media (min-width:768px){.card{grid-template-columns:1fr 2fr}}`;

export const SCSS_FORMAT_SAMPLE = `$brand:#0a7;@mixin card($pad:1rem){padding:$pad;border:1px solid darken($brand,20%);&:hover{box-shadow:0 2px 8px rgba(#000,.15)}}.card{@include card(2rem);.title{font-size:1.25rem;a{color:$brand}}}`;

export const CSS_FORMAT_INVALID = `.card {
  color: red;
  .title {
    font-size: 1rem;
}
`;

export const JS_FORMAT_SAMPLE = `const users=[{name:"Ada",age:36},{name:"Linus",age:54}];function greet(user){if(!user){return}const {name,age}=user;console.log(\`Hello \${name}, you are \${age}\`)}users.filter(u=>u.age>40).map(u=>u.name).forEach(n=>greet({name:n,age:0}));export default greet`;

export const JSX_FORMAT_SAMPLE = `const App=({items})=><div className="app"><h1>Hello</h1>{items.length>0?<ul>{items.map(i=><li key={i.id} onClick={()=>select(i)}>{i.name}</li>)}</ul>:<p>No items</p>}</div>`;

export const JS_FORMAT_INVALID = `const user = {
  name: "Ada",
  age: 36,,
};`;

export const HTML_MINIFY_SAMPLE = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>  My   page  </title>
    <!-- Page styles -->
    <style>
      body { margin: 0px; color: #FFFFFF; background: #000000 }
      /* cards */
      .card { padding: 1rem 1rem 1rem 1rem }
    </style>
  </head>
  <body class="  home   dark ">
    <h1 id="top">Hello,   <em>world</em>!</h1>
    <ul>
      <li>One</li>
      <li>Two <a href="https://example.com/" target="_blank" rel="noopener">link</a></li>
    </ul>
    <input type="checkbox" checked="checked" disabled="">
    <pre>
  Preformatted   text
      keeps its spaces
    </pre>
    <script type="text/javascript">
      // greet the visitor
      function greet(visitorName) {
        console.log("Hello, " + visitorName);
      }
      greet("world");
    </script>
  </body>
</html>
`;

export const HTML_MINIFY_BROKEN = `<p>Fine paragraph</p>
<script>
  let total = ;
</script>
<a href="https://example.com>Link with a missing quote</a>`;

export const CSS_MINIFY_SAMPLE = `/*! Site styles v1.2 | MIT license */

/* Layout */
.container {
  max-width: 1200px;
  margin: 0px auto;
  padding: 0px 16px 0px 16px;
}

.button {
  display: inline-block;
  padding: 8px 16px;
  color: #FFFFFF;
  background-color: #0066CC;
  border: 1px solid #0066CC;
  border-radius: 4px;
  transition: background-color 0.2s ease-in-out, border-color 0.2s ease-in-out;
}

.button:hover,
.button:focus-visible {
  background-color: #004C99;
  border-color: #004C99;
}

@media (max-width: 600px) {
  .container { padding: 0 8px; }
}
`;

export const CSS_MINIFY_MODERN = `.card {
  color: #222222;

  /* CSS nesting */
  &:hover { color: #000000; }
  .title { font-size: 1.25rem; }
}

@media (width >= 600px) {
  .card { padding: 1rem; }
}
`;

export const CSS_MINIFY_INVALID = `.card {
  color: red;
  .title {
    font-size: 1rem;
}
`;

export const JS_MINIFY_SAMPLE = `/*! My library v1.0 | MIT license */

// Add two numbers and log the result.
function addNumbers(firstNumber, secondNumber) {
  const total = firstNumber + secondNumber;
  console.log("The total is " + total);
  return total;
}

/**
 * Greets someone.
 */
function greetUser(userName) {
  if (userName === undefined || userName === null) {
    return "Hello, stranger!";
  }
  return "Hello, " + userName + "!";
}

window.addNumbers = addNumbers;
window.greetUser = greetUser;
`;

export const JS_MINIFY_MODULE = `import { format } from "./format.js";

export function price(amount, currency = "USD") {
  const formatted = format(amount, currency);
  console.log("formatted", formatted);
  return formatted;
}

export const VERSION = "1.0.0";
`;

export const JS_MINIFY_INVALID = `function total(items) {
  let sum = 0;
  for (const item of items) {
    sum += item.price
  return sum;
}`;
