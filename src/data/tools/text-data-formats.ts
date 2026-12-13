import type { ToolMeta } from './types';

/** Tool metadata: XML, YAML and CSV tools. Append one entry per tool; order does not matter (the registry sorts by TOOL_SLUGS). */
export const formatTools: ToolMeta[] = [
  {
    slug: 'xml-formatter',
    category: 'text-data',
    title: { en: 'XML Formatter', bn: 'XML ফরম্যাটার' },
    description: {
      en: 'Format, indent and minify XML in your browser. Checks the syntax first and shows the line and column of the first error. Comments, CDATA, namespaces and mixed content keep their exact text.',
      bn: 'XML ব্রাউজারেই ফরম্যাট, ইন্ডেন্ট ও মিনিফাই করুন। আগে সিনট্যাক্স যাচাই করে প্রথম ভুলের লাইন ও কলাম দেখায়। কমেন্ট, CDATA, নেমস্পেস ও মিশ্র কনটেন্টের টেক্সট হুবহু থাকে।'
    },
    keywords: ['xml formatter', 'xml beautifier', 'xml pretty print', 'xml indent', 'xml minifier', 'format xml online', 'xml prettifier', 'rss formatter'],
    icon: 'code-xml',
    related: ['xml-validator', 'json-formatter', 'yaml-formatter', 'html-formatter'],
    guide: {
      en: {
        how: [
          'Paste XML into the **XML** box, press **Upload** to open a file (`.xml`, `.svg`, `.rss`, `.atom` and similar), or press **Sample**. A file is read in your browser and is not uploaded anywhere.',
          'The result appears at once. Under **Options** choose **Format** or **Minify**, the indent (2 spaces, 4 spaces or a tab) and how empty elements are written: as they were, `<a/>` or `<a></a>`.',
          'If the XML is not well-formed, the first problem is shown with its line, column, a short excerpt and a hint. Fix it and the result updates.',
          'Press **Copy** or **Download** to keep the result. **Use as input** moves it back into the input so you can run it again with other options.'
        ],
        tips: [
          'Set **Wrap attributes at** to a width such as 100 to put every attribute of a long tag on its own line. This keeps changes easy to read in version control.',
          '**Sort attributes A–Z** makes two files easier to compare, because attribute order has no meaning in XML.',
          'Minify removes the white space between tags. White space inside text is never touched.',
          'If you only need to know whether a file is well-formed, the **XML Validator** shows the structure and counts as well.'
        ],
        limits: [
          'The tool checks that the XML is **well-formed** (XML 1.0). It does not validate against a DTD or an XSD schema, and it never loads external entities, stylesheets or other files.',
          'Text, CDATA sections, entity references and attribute values are never changed. Elements that mix text and tags (such as `<p>Hello <b>world</b></p>`) and elements marked `xml:space="preserve"` are left exactly as written, because line breaks inside them would change their text. The tool tells you how many there were.',
          'A DOCTYPE with an internal subset is kept as written; the entities declared in it are not expanded. Documents nested deeper than 1,000 levels are rejected.',
          'If the declaration names another encoding (for example ISO-8859-1), text copied or downloaded from this page is UTF-8. The tool warns you when that matters.',
          'Everything runs in your browser and nothing is stored. Inputs over 5,000,000 characters are not processed.'
        ],
        faq: [
          { q: 'Does formatting change my data?', a: 'No. Only the white space between tags changes, and only where that cannot alter the content. Mixed content and `xml:space="preserve"` areas are left alone.' },
          { q: 'Why does the formatter refuse my file?', a: 'It follows the XML 1.0 rules strictly: every tag must be closed, attribute values need quotes, there must be exactly one root element, and `&` and `<` in text must be written as `&amp;` and `&lt;`. HTML pages usually break these rules; use an HTML formatter for them.' },
          { q: 'Can it format SVG, RSS or Atom files?', a: 'Yes, they are XML. Paste the source or upload the file.' }
        ],
        learnMore: [
          { label: 'W3C — Extensible Markup Language (XML) 1.0', url: 'https://www.w3.org/TR/xml/', kind: 'spec' },
          { label: 'W3C — Namespaces in XML 1.0', url: 'https://www.w3.org/TR/xml-names/', kind: 'spec' },
          { label: 'MDN — XML introduction', url: 'https://developer.mozilla.org/en-US/docs/Web/XML/Guides/XML_introduction', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'xml-validator',
    category: 'text-data',
    title: { en: 'XML Validator', bn: 'XML ভ্যালিডেটর' },
    description: {
      en: 'Check whether XML is well-formed. Shows the first error with its line, column and a hint, plus the element structure, counts, namespaces and declared encoding. Syntax only: no DTD or XSD check.',
      bn: 'XML-এর গঠন সঠিক কি না যাচাই করুন। প্রথম ভুলের লাইন, কলাম ও ইঙ্গিতসহ এলিমেন্টের কাঠামো, গণনা, নেমস্পেস ও ঘোষিত এনকোডিং দেখায়। শুধু সিনট্যাক্স, DTD বা XSD নয়।'
    },
    keywords: ['xml validator', 'xml checker', 'well-formed xml', 'xml syntax check', 'validate xml online', 'xml lint', 'xml parser error', 'xml tree'],
    icon: 'badge-check',
    related: ['xml-formatter', 'json-validator', 'json-schema-validator', 'html-entity-encoder'],
    guide: {
      en: {
        how: [
          'Paste XML into the **XML** box, press **Upload**, or choose a sample. There are samples for the most common mistakes: a mismatched tag, an unknown entity and an unquoted attribute.',
          'A well-formed document shows a confirmation, the **Structure** (element names, with attribute names in brackets) and counts such as elements, attributes, nesting depth and namespaces.',
          'If something is wrong, the first problem is shown with its line, column, an excerpt with a caret and a hint. Fix it and the result updates; there is no button to press.'
        ],
        tips: [
          'Frequent causes: a tag that is never closed, a closing tag in a different case (XML is case-sensitive), an attribute value without quotes, a bare `&` instead of `&amp;`, and more than one root element.',
          'HTML entities such as `&nbsp;` do not exist in XML, which knows only `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&apos;`. Write `&#160;` for a non-breaking space.',
          'For an unclosed element the message tells you where the element was opened, which is usually where the real mistake is.',
          'Warnings are listed under the result for things that are allowed but suspicious, such as a namespace prefix that was never declared.'
        ],
        limits: [
          'This tool checks **well-formedness**: whether the text follows the XML 1.0 syntax rules. It does not validate against a DTD, an XSD or a RELAX NG schema, so it cannot tell you whether the right elements are present.',
          'Only the first error is reported. After you fix it, another one may appear further down.',
          'A declaration with version 1.1 is accepted, but the document is checked with the XML 1.0 rules. External entities and external DTDs are never loaded.',
          'Documents nested deeper than 1,000 levels are rejected. The structure list shows at most 1,000 elements; the counts always cover the whole document.',
          'Everything runs in your browser; your XML is not uploaded. Inputs over 5,000,000 characters are not processed.'
        ],
        faq: [
          { q: 'What is the difference between well-formed and valid?', a: 'Well-formed means the text follows the XML syntax rules, so any XML parser can read it. Valid means it is also well-formed and follows a schema (a DTD, XSD or similar) that says which elements and attributes are allowed. This tool checks the first.' },
          { q: 'Why is `&nbsp;` an error?', a: 'XML defines only five named entities. Names such as `&nbsp;` come from HTML. Use the numeric form `&#160;`, or declare the entity in a DOCTYPE.' },
          { q: 'Is my XML sent anywhere?', a: 'No. It is checked in your browser and nothing is stored.' }
        ],
        learnMore: [
          { label: 'W3C — Extensible Markup Language (XML) 1.0', url: 'https://www.w3.org/TR/xml/', kind: 'spec' },
          { label: 'W3C — Namespaces in XML 1.0', url: 'https://www.w3.org/TR/xml-names/', kind: 'spec' },
          { label: 'MDN — XML introduction', url: 'https://developer.mozilla.org/en-US/docs/Web/XML/Guides/XML_introduction', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'yaml-formatter',
    category: 'text-data',
    title: { en: 'YAML Formatter', bn: 'YAML ফরম্যাটার' },
    description: {
      en: 'Tidy YAML in your browser: consistent indentation, comments, anchors and quoting kept, optional key sorting. Numbers, booleans and null are never rewritten. Errors show the line and column.',
      bn: 'YAML ব্রাউজারেই গুছিয়ে নিন: ধারাবাহিক ইন্ডেন্টেশন, কমেন্ট, অ্যাংকর ও কোটিং বজায় থাকে, ইচ্ছে হলে কী সাজানো যায়। সংখ্যা, বুলিয়ান ও null কখনও বদলায় না। ভুলে লাইন ও কলাম দেখায়।'
    },
    keywords: ['yaml formatter', 'yaml beautifier', 'yaml pretty print', 'yaml indent', 'format yaml online', 'yml formatter', 'yaml linter', 'docker compose formatter'],
    icon: 'file-code',
    related: ['yaml-to-json', 'json-to-yaml', 'json-formatter', 'text-diff-checker'],
    guide: {
      en: {
        how: [
          'Paste YAML into the **YAML** box, press **Upload** to open a `.yaml` or `.yml` file, or press **Sample**. The file is read in your browser and is not uploaded.',
          'The result appears at once. Under **Options** choose 2 or 4 spaces, whether list items are indented under their key, whether to sort keys, whether lists and mappings are written in block style, and whether long text is wrapped.',
          'If the YAML cannot be read, the first problem is shown with its line, column, an excerpt with a caret and a hint. Fix it and the result updates.',
          'Press **Copy** or **Download**. **Use as input** moves the result back into the input.'
        ],
        tips: [
          '**Indent list items** on writes `key:` followed by an indented `- item`, as in most GitHub Actions and Ansible files. Off writes the dash level with the key, as often seen in Kubernetes manifests. With 4-space indentation the dash counts as part of the indent, so aligned lists sit 2 spaces in.',
          '**Sort keys** sorts every mapping by the text of its keys, which makes two files easier to compare. A comment stays with the entry it belongs to.',
          'Several documents in one file (separated by `---`) stay separate documents.',
          'YAML does not allow tabs for indentation. If you see a tab error, replace the tab with spaces.'
        ],
        limits: [
          'The formatter follows YAML 1.2. In YAML 1.1, which PyYAML, Ansible and docker-compose still use, the words `yes`, `no`, `on` and `off` are booleans. The formatter never changes them, so what your own parser reads stays the same.',
          'Comments, anchors (`&name`), aliases (`*name`), tags and the quoting of strings are kept. Numbers, booleans and `null` keep the spelling you wrote (`0123`, `1e3`, `~`, `True`).',
          'Blank lines are kept, but several in a row become one. Folded text written with `>` is re-flowed to the chosen width, and joined onto one line when wrapping is set to Never. The data is the same.',
          'Unknown tags (such as `!Ref` in CloudFormation) are kept as written and never executed; you see a warning. This is a formatter, not a linter: it does not check your content against a schema.',
          'Only the first error is reported. Inputs over 2,000,000 characters are not processed, to keep the page responsive. Nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Why did `yes` stay `yes`?', a: 'A formatter must not change meaning. Under YAML 1.2 it is the text "yes"; under YAML 1.1 it is the boolean true. Rewriting it could change what your tool reads, so it is left as you wrote it. Put it in quotes if you want it to be text everywhere.' },
          { q: 'Are my comments kept?', a: 'Yes. Comments before an entry, at the end of a line and at the end of the file are kept, and they stay with their entries when keys are sorted.' },
          { q: 'Why does a number like `0123` stay as it is?', a: 'Parsers disagree about it: YAML 1.1 reads it as octal, YAML 1.2 as 123. The formatter keeps your text instead of choosing for you.' }
        ],
        learnMore: [
          { label: 'YAML 1.2.2 specification', url: 'https://yaml.org/spec/1.2.2/', kind: 'spec' },
          { label: 'YAML 1.2.2 — changes since YAML 1.1', url: 'https://yaml.org/spec/1.2.2/ext/changes/', kind: 'spec' },
          { label: 'yaml (eemeli/yaml) — the library these YAML tools use', url: 'https://github.com/eemeli/yaml', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'json-to-yaml',
    category: 'text-data',
    title: { en: 'JSON to YAML', bn: 'JSON থেকে YAML' },
    description: {
      en: 'Convert JSON to clean YAML. Keeps key order, writes large integers exactly, uses block text for multi-line strings and quotes values older YAML parsers would misread (yes, no, on, off, dates).',
      bn: 'JSON-কে পরিষ্কার YAML-এ বদলান। কী-এর ক্রম বজায় থাকে, বড় পূর্ণসংখ্যা হুবহু লেখা হয়, বহু লাইনের স্ট্রিং ব্লক টেক্সটে যায় এবং yes, no, on, off বা তারিখের মতো মান কোটে থাকে।'
    },
    keywords: ['json to yaml', 'convert json to yaml', 'json yaml converter', 'json to yml', 'json2yaml', 'yaml from json', 'package json to yaml', 'openapi json to yaml'],
    icon: 'arrow-left-right',
    related: ['yaml-to-json', 'yaml-formatter', 'json-formatter', 'json-to-csv'],
    guide: {
      en: {
        how: [
          'Paste JSON into the **JSON** box, press **Upload** to open a `.json` file, or press **Sample**. **Tricky strings** shows values that need quotes.',
          'The YAML appears at once. Under **Options** choose the indent, whether list items are indented, whether to sort keys, how long text is wrapped and whether ambiguous words are quoted.',
          'If the JSON is not valid, the first problem is shown with its line, column and a hint. Fix it and the result updates.',
          'Press **Copy** or **Download** (`data.yaml`). **Use as input** moves the YAML back into the input box.'
        ],
        tips: [
          'Keep **Quote words older parsers misread** on if the YAML will be read by PyYAML, Ansible, docker-compose or anything built on YAML 1.1. Strings such as `yes`, `no`, `on`, `off`, `y`, `n`, `1:30` and `2026-12-01` are then quoted and stay strings. Turn it off for the shortest output.',
          'Strings with line breaks are written as block text (`|`), which keeps them readable.',
          'Key order is kept as in the JSON. Tick **Sort keys A–Z** if you want it sorted.',
          'To check the result, paste the YAML into **YAML to JSON** and compare.'
        ],
        limits: [
          'The YAML holds exactly the data of the JSON. JSON has no comments, anchors or dates, so none are created.',
          'Integers of any size are written exactly. Decimals are read as 64-bit floating-point numbers, so digits beyond about 17 significant ones are rounded, and you get a warning. A number outside the float range (such as `1e999`) is written as quoted text, also with a warning.',
          'A JSON object that repeats a key keeps only the last value, because YAML cannot repeat a key. You are told when it happens.',
          'The output is YAML 1.2. With quoting on, it is written so that YAML 1.1 readers get the same strings.',
          'Inputs over 2,000,000 characters are not processed. Nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Why are some strings in quotes?', a: 'A plain YAML value is read as a number, boolean, null or date if it looks like one. Quotes keep text such as `"123"`, `"true"`, `"null"` or `"1.0"` a string.' },
          { q: 'Is the conversion lossless?', a: 'For the data in the JSON, yes: converting the YAML back to JSON gives the same values, in the same order. White space and indentation of the original are not kept, since JSON and YAML write them differently.' },
          { q: 'Can I convert an OpenAPI or package.json file?', a: 'Yes. Any JSON document works, including large ones up to 2,000,000 characters.' }
        ],
        learnMore: [
          { label: 'RFC 8259 — The JSON Data Interchange Format', url: 'https://www.rfc-editor.org/rfc/rfc8259', kind: 'spec' },
          { label: 'YAML 1.2.2 specification', url: 'https://yaml.org/spec/1.2.2/', kind: 'spec' },
          { label: 'YAML 1.2.2 — changes since YAML 1.1', url: 'https://yaml.org/spec/1.2.2/ext/changes/', kind: 'spec' }
        ]
      }
    }
  },
  {
    slug: 'yaml-to-json',
    category: 'text-data',
    title: { en: 'YAML to JSON', bn: 'YAML থেকে JSON' },
    description: {
      en: 'Convert YAML to JSON. Resolves anchors, aliases and merge keys, handles several documents, keeps big integers and decimal digits exact, and explains what JSON cannot hold (.inf, binary, list keys).',
      bn: 'YAML-কে JSON-এ বদলান। অ্যাংকর, অ্যালিয়াস ও মার্জ কী প্রয়োগ হয়, একাধিক ডকুমেন্ট চলে, বড় পূর্ণসংখ্যা ও দশমিকের অঙ্ক হুবহু থাকে, আর JSON যা ধরে না (.inf, বাইনারি) তা জানিয়ে দেয়।'
    },
    keywords: ['yaml to json', 'convert yaml to json', 'yml to json', 'yaml json converter', 'yaml2json', 'docker compose to json', 'kubernetes yaml to json', 'github actions yaml to json'],
    icon: 'braces',
    related: ['json-to-yaml', 'yaml-formatter', 'json-formatter', 'json-validator'],
    guide: {
      en: {
        how: [
          'Paste YAML into the **YAML** box, press **Upload** to open a `.yaml` or `.yml` file, or press **Sample**. **Two documents** shows a file with `---` separators.',
          'The JSON appears at once. Under **Options** choose 2 spaces, 4 spaces, a tab or minified output, whether keys are sorted, and whether merge keys are resolved.',
          'Read the notes under the result: they tell you about anything JSON cannot hold, several documents, and values that parsers read differently.',
          'If the YAML cannot be read, the first problem is shown with its line, column, an excerpt and a hint. Press **Copy** or **Download** (`data.json`) when the result is right.'
        ],
        tips: [
          'Aliases (`*name`) are expanded. JSON has no aliases, so every reference becomes a full copy of the anchored value.',
          'Keep **Resolve merge keys** on for files from docker-compose, GitLab CI or CircleCI that use `<<: *defaults`. Turn it off to see `<<` as an ordinary key.',
          'A file with several documents separated by `---` becomes a JSON array with one item per document. An empty file or one with only comments becomes `null`.',
          'The keys keep the order they have in the YAML, including keys that look like numbers.'
        ],
        limits: [
          'YAML 1.2 rules apply: `yes`, `no`, `on` and `off` are text, not booleans, unless the file starts with a `%YAML 1.1` directive. The tool tells you when it meets such a value, because PyYAML, Ansible and docker-compose would read them as booleans.',
          'JSON cannot hold comments, anchors, tags or non-text keys. `.inf`, `-.inf` and `.nan` become `null` with a warning, `!!binary` values become base64 text, `!!timestamp` values become ISO dates, sets become lists, and a key that is a list or mapping becomes JSON text.',
          'Integers and decimal numbers keep every digit as written, so large identifiers are not rounded.',
          'A value that contains itself through an alias cannot be written as JSON and is refused. Files whose aliases would expand into more than 500,000 values are refused too, which protects the page against “billion laughs” documents.',
          'Unknown tags are read as plain values; nothing is executed or loaded. Inputs over 2,000,000 characters are not processed. Nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Why did `on` stay text instead of becoming true?', a: 'In YAML 1.2, the version this tool follows, only `true` and `false` are booleans. YAML 1.1 also accepted yes, no, on and off, which is why some tools still read them that way. Add a `%YAML 1.1` directive if your file is meant for such a parser.' },
          { q: 'What happens to comments?', a: 'JSON has no comments, so they are dropped.' },
          { q: 'Can I convert a Kubernetes or GitHub Actions file?', a: 'Yes. Any YAML works, and custom tags such as `!Ref` are kept as plain values with a warning.' }
        ],
        learnMore: [
          { label: 'YAML 1.2.2 specification', url: 'https://yaml.org/spec/1.2.2/', kind: 'spec' },
          { label: 'YAML 1.2.2 — changes since YAML 1.1', url: 'https://yaml.org/spec/1.2.2/ext/changes/', kind: 'spec' },
          { label: 'RFC 8259 — The JSON Data Interchange Format', url: 'https://www.rfc-editor.org/rfc/rfc8259', kind: 'spec' },
          { label: 'yaml (eemeli/yaml) — the library these YAML tools use', url: 'https://github.com/eemeli/yaml', kind: 'reference' }
        ]
      }
    }
  },
  {
    slug: 'csv-to-json',
    category: 'text-data',
    title: { en: 'CSV to JSON', bn: 'CSV থেকে JSON' },
    description: {
      en: 'Convert CSV or TSV to JSON. Detects the separator, follows RFC 4180 quoting, builds objects from the header row, detects numbers and booleans, and keeps IDs like 007 and very long numbers as text.',
      bn: 'CSV বা TSV-কে JSON-এ বদলান। বিভাজক শনাক্ত করে, RFC 4180 কোটিং মানে, হেডার সারি থেকে অবজেক্ট বানায়, সংখ্যা ও বুলিয়ান চেনে এবং 007-এর মতো আইডি ও খুব লম্বা সংখ্যা টেক্সটে রাখে।'
    },
    keywords: ['csv to json', 'convert csv to json', 'csv json converter', 'tsv to json', 'csv parser online', 'csv to array', 'excel to json', 'spreadsheet to json'],
    icon: 'table',
    related: ['json-to-csv', 'json-formatter', 'json-to-yaml', 'whitespace-cleaner'],
    guide: {
      en: {
        how: [
          'Paste CSV into the **CSV** box, press **Upload** to open a `.csv`, `.tsv` or `.txt` file, or press **Sample**. A file is read in your browser and is not uploaded.',
          'The JSON appears at once. Under **Options** choose the separator (or leave it on automatic detection), whether the first row holds the column names, whether numbers and true/false are detected, and how empty cells are written.',
          'Read the notes under the result: they tell you which separator was detected, and about repeated column names, short or long rows and numbers kept as text.',
          'If a quote is never closed, the error points at the line where it opened. Press **Copy** or **Download** (`data.json`) when the result is right.'
        ],
        tips: [
          'Files that use semicolons are common where a comma is the decimal mark. Leave the separator on **Detect automatically**, or choose it yourself if the guess is wrong.',
          'Untick **First row is the header** to get an array of arrays instead of an array of objects.',
          'Untick **Detect numbers and true/false** to keep every value as text, for example for postal codes or phone numbers. Values with a leading zero (such as `007`) and numbers with more than 15 significant digits are always kept as text, so no digit is lost.',
          'Quoted fields may contain separators, line breaks and a doubled quote (`""`) for a literal quote.'
        ],
        limits: [
          'The reader follows RFC 4180. Real files often deviate: a stray quote inside an unquoted field is accepted as text, but a quote that is never closed is an error that points at where it opened.',
          'A column name that repeats or is empty is renamed (`name_2`, `column_3`), because a JSON object cannot repeat a key. Rows with fewer or more fields than the header are kept, with a warning.',
          'Dates are not converted; they stay text. The tool reads the text exactly as it is in the box and does not guess a file character encoding, so a file that is not UTF-8 should be saved as UTF-8 first.',
          'A UTF-8 byte order mark at the start is removed. Inputs over 5,000,000 characters are not processed. Nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Why is my number a string?', a: 'Numbers with a leading zero, numbers with more than 15 significant digits and everything when **Detect numbers and true/false** is off are kept as text, because converting them could change them (007 would become 7).' },
          { q: 'Can it read Excel files?', a: 'Not .xlsx files. In Excel or Google Sheets, export the sheet as CSV (UTF-8) and use that file.' },
          { q: 'How are empty cells written?', a: 'As an empty string by default, or as `null` if you choose it under **Empty cells**.' }
        ],
        learnMore: [
          { label: 'RFC 4180 — Common Format and MIME Type for CSV Files', url: 'https://www.rfc-editor.org/rfc/rfc4180', kind: 'spec' },
          { label: 'RFC 8259 — The JSON Data Interchange Format', url: 'https://www.rfc-editor.org/rfc/rfc8259', kind: 'spec' }
        ]
      }
    }
  },
  {
    slug: 'json-to-csv',
    category: 'text-data',
    title: { en: 'JSON to CSV', bn: 'JSON থেকে CSV' },
    description: {
      en: 'Convert a JSON array of objects to CSV. Flattens nested objects into dotted columns, handles arrays, escapes quotes and separators, supports any separator and can protect against spreadsheet formula injection.',
      bn: 'অবজেক্টের JSON অ্যারেকে CSV-তে বদলান। নেস্টেড অবজেক্ট ডট-যুক্ত কলামে সমতল হয়, অ্যারে সামলায়, কোট ও বিভাজক এস্কেপ করে, যেকোনো বিভাজক চলে এবং ফর্মুলা ইনজেকশন থেকে সুরক্ষা দিতে পারে।'
    },
    keywords: ['json to csv', 'convert json to csv', 'json csv converter', 'json to excel', 'json to tsv', 'flatten json', 'export json as csv', 'json array to csv'],
    icon: 'table-2',
    related: ['csv-to-json', 'json-formatter', 'json-to-yaml', 'json-validator'],
    guide: {
      en: {
        how: [
          'Paste a JSON array of objects into the **JSON** box (a single object gives one row), press **Upload** to open a `.json` file, or press **Sample**.',
          'The CSV appears at once. Under **Options** choose the separator, whether to write a header row, whether nested objects are flattened, how arrays are written, whether every value is quoted, the line ends and a byte order mark.',
          'Read the notes under the result: they tell you about overwritten columns and about cells a spreadsheet could run as formulas.',
          'Press **Copy** or **Download** (`data.csv`, or `data.tsv` when the separator is a tab).'
        ],
        tips: [
          'The columns are the keys of all records, in the order they first appear. Records that lack a key get an empty cell, so records with different keys are fine.',
          'To open the file in Excel with non-English text such as Bangla, turn on **byte order mark**. Without it Excel may read the file in a legacy encoding.',
          'Choose **One column per item** for lists of a known length (`tags.0`, `tags.1`), or **Joined** for a short readable list in one cell.',
          'If values come from other people and the file will be opened in a spreadsheet, turn on **Protect against spreadsheet formula injection**.'
        ],
        limits: [
          'A text cell that starts with `=`, `+`, `-` or `@` can be run as a formula by Excel, LibreOffice or Google Sheets (CSV injection, see the OWASP page). The tool warns you. The protection adds an apostrophe in front of such cells, which changes the data (a phone number `+8801…` becomes `\'+8801…`), so it is off by default. Numbers are never changed.',
          'CSV is flat. Nested objects become dotted columns (`address.city`) or JSON text, and arrays become JSON text, a joined list or several columns. If two keys give the same column name, one value overwrites the other and you get a warning.',
          'The input may be an array of objects, an array of arrays, an array of plain values or one object. `null` becomes an empty cell, booleans become `true` and `false`, and numbers are written as they appear in the JSON.',
          'Cells are quoted only when they contain the separator, a quote, a line break or leading or trailing spaces (or when you ask for everything to be quoted), and quotes inside are doubled, as RFC 4180 describes.',
          'Inputs over 5,000,000 characters are not processed. Nothing is uploaded or stored.'
        ],
        faq: [
          { q: 'Why does a cell contain JSON text?', a: 'CSV cannot hold a list or an object inside one cell. With the default settings an array stays readable as JSON text. Choose another way under **Arrays**, or untick **Flatten** to keep nested objects as JSON text.' },
          { q: 'Can I get a TSV file?', a: 'Yes. Choose **Tab** as the separator. The download is then named `data.tsv`.' },
          { q: 'Will Excel open it correctly?', a: 'Plain ASCII data opens fine. For other scripts turn on the byte order mark, or in Excel use Data → From Text/CSV and pick UTF-8.' }
        ],
        learnMore: [
          { label: 'RFC 4180 — Common Format and MIME Type for CSV Files', url: 'https://www.rfc-editor.org/rfc/rfc4180', kind: 'spec' },
          { label: 'OWASP — CSV Injection', url: 'https://owasp.org/www-community/attacks/CSV_Injection', kind: 'reference' },
          { label: 'RFC 8259 — The JSON Data Interchange Format', url: 'https://www.rfc-editor.org/rfc/rfc8259', kind: 'spec' }
        ]
      }
    }
  }
];
