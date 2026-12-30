// Short, testable examples for each workspace. The instructions are also
// available without JavaScript, including for search crawlers.
module.exports = {
  word: [
    'ChatGPT to Word Converter – Export Markdown to DOCX',
    'Copy a Markdown reply or a single formatted table from your chat app and paste it into Input, or open a Markdown file. Choose Modern, Classic or Compact. Check the preview, name the document and download the DOCX.',
    'A heading such as “## Decisions” becomes a section heading in Word. A Markdown table becomes an editable table, so you can adjust a column or add a row after export.',
    'Simple equations are supported. Complex expressions may remain as text and images become their alt text. The final layout depends on the fonts in Word.',
    ['slides', 'excel', 'plain', 'image'], 'chatgpt-to-word-formatting'
  ],
  excel: [
    'ChatGPT and Markdown Table to Excel Converter – Download XLSX',
    'Copy a single formatted table from a chat or paste a Markdown table with a header row and a row of dashes under it. Tab-separated rows with a header also work. Check the preview, choose how to format values and download the workbook.',
    'Put two tables in the same Markdown document, separated by a blank line. The workbook will contain two sheets. Use Text only for a column of account identifiers such as 000719.',
    'The preview shows up to 10 sheets, 30 data rows and 15 columns per sheet. The export supports up to 100 tables. Formula strings stay as text.',
    ['slides', 'csv', 'records', 'word'], 'markdown-table-to-excel'
  ],
  target: [
    'Compress Image to 100 KB, 200 KB or a Custom Size',
    'Choose a JPG, PNG or WebP photo and set the upload limit in KB. By default, the export stays below the KB limit and no larger than the original file. The tool tries lower quality before reducing the dimensions proportionally. Turn off resizing to keep the original pixel dimensions.',
    'For a form that rejects files of 100 KB or more, select 100 KB and JPEG. Check that the exported file is below 100,000 bytes. Compare Original and Output to make sure small print is readable.',
    'One KB equals 1,000 bytes here. JPEG fills transparent areas with white. Choose WebP to keep transparency if the form accepts it. Only one frame is saved. Check any minimum pixel size required by the form.',
    ['compress', 'resize', 'image']
  ],
  slides: [
    'ChatGPT to PowerPoint Converter – Markdown to Editable PPTX',
    'Paste an outline from ChatGPT, Claude or Gemini, or open a Markdown file. Start each slide with a # or ## heading and put a dash before each bullet. Choose a theme, review the slide breaks and download the PowerPoint file.',
    'Try a # Project update title followed by ## What shipped and ## Next steps. Add two or three bullets under each section. You get a title slide and two content slides with editable text boxes.',
    'The converter uses your outline as written. Long sections continue on new slides. Links become labels, images become alt text and tables become lines of text. For an editable table, use Markdown to Excel. Check line breaks in PowerPoint before presenting.',
    ['word', 'excel', 'image'], 'chatgpt-to-word-formatting'
  ],
  compress: [
    'Image Compressor – Reduce JPG, PNG and WebP File Size',
    'Choose a photo or drag it onto the page. Select an output format and compare the original and output sizes before downloading. By default, JPEG and WebP quality can drop below the slider setting to keep the file from growing.',
    'For a photo that needs to fit under an upload limit, move the quality slider down a few points at a time. If fine details blur before you reach the target size, reduce the pixel dimensions instead.',
    'PNG preserves transparency without a quality slider. JPEG uses a white background for transparent areas. WebP output depends on browser support. Only a single frame is exported. Turn off the original size limit if you need a larger file.',
    ['target', 'resize', 'image']
  ],
  resize: [
    'Image Resizer – Resize JPG, PNG and WebP in Pixels',
    'Choose a file and enter a target width or height in pixels. Leave Keep aspect ratio checked to preserve the original proportions, or use a percentage preset. Preview the new size and download the file.',
    'For a 2400 × 1600 photo, setting the width to 1200 with the ratio locked gives a 1200 × 800 image. Both dimensions are halved, leaving a quarter of the original pixel count.',
    'Resizing changes the entire frame. Unlocking the aspect ratio can stretch the image. Images are limited to 20 MB, 16 million pixels and 8192 pixels per side. Save as PNG or supported WebP to keep transparency.',
    ['target', 'compress', 'image']
  ],
  count: [
    'Word and Paragraph Counter – Reading Time',
    'Paste your draft or open a text file. Check words, characters with and without spaces, sentences and paragraphs. Set a reading speed to estimate how long the piece will take to read.',
    'An 800-word article takes about four minutes at 200 words per minute. Try a slower speed when timing a presentation with pauses or technical terms.',
    'Blank lines separate paragraphs. The browser detects word and sentence boundaries, so counts for hyphens, emojis and abbreviations may vary from those in your editor. Markdown punctuation counts toward the character total.',
    ['plain', 'word']
  ],
  plain: [
    'Markdown to Plain Text – Remove Markdown Formatting',
    'Paste Markdown or open a local text file. Review the plain text and choose whether to keep link addresses. Copy the result or download a TXT file.',
    'For a message containing **Launch notes** and [the plan](https://example.org), the default output keeps “Launch notes” and “the plan”. Enable Keep link URLs when the recipient needs the address too.',
    'Lists retain their hierarchy, code retains its contents and table cells are separated by tabs. This tool reads Markdown syntax. To count the cleaned text, copy the output into Word Counter.',
    ['count', 'word', 'excel'], 'chatgpt-to-word-formatting'
  ],
  csv: [
    'JSON to CSV Converter – Flatten Nested JSON Online',
    'Paste a JSON object or an array of objects. Choose a comma, semicolon or tab separator. Review the columns, then copy or download the result. Keep formula protection enabled for spreadsheet use.',
    'For {"order":"0017","customer":{"city":"Portland, OR"}}, Flatten objects creates order and customer.city columns. The comma in the city stays inside one quoted cell. Import identifiers as text to keep leading zeros.',
    'Arrays stay as JSON in one cell. Missing and null fields become empty cells. Quote large identifiers in your source to preserve their digits. Input is limited to 1 MB, 20,000 records, 500 columns and 200,000 cells.',
    ['records', 'json', 'excel']
  ],
  records: [
    'CSV to JSON Converter – Turn Spreadsheet Rows into Objects',
    'Paste CSV or open a UTF-8 file. Select the matching separator and indicate whether the first row contains field names. Choose pretty or compact JSON, then copy the output or save it as a file.',
    'With the header order,city and a row 0017,"Portland, OR", the first object has an order value of "0017" and a city of "Portland, OR". All fields remain strings.',
    'Headers must be unique and nonempty. For a file without headers, turn off First row is a header to generate column names. Rows must have the same number of fields. The input limit is 1 MB.',
    ['csv', 'json', 'excel']
  ],
  image: [
    'ChatGPT to PNG – Save Text and Code as an Image',
    'Paste a chat excerpt or a Markdown note. Pick a Sky, Peach or Night background. Use the preview to check line breaks and the optional LittleFish label before downloading the PNG.',
    'To share a short answer, put a single # before a title, leave a blank line, then use a dash for each main point. The export has a fixed width of 1200 pixels and grows vertically with your text.',
    'This tool typesets existing text. It does not generate artwork or fetch remote images. Split long chats into several cards if the result would exceed 12,000 pixels in height.',
    ['resize', 'compress', 'word']
  ],
  json: [
    'JSONL Viewer – Open and Validate JSONL or NDJSON',
    'Choose Open file and select a .jsonl or .ndjson file, or paste one complete JSON value per line. Expand a row to read the formatted record. Select Errors only to find broken lines and their line numbers.',
    'Select Try example. The last record is missing its score. Type 0 after the final colon and before the closing brace. If Errors only is checked, the corrected row disappears from the filtered list. Clear that filter to see it again.',
    'The viewer skips blank lines and accepts up to 5 MB or 50,000 lines. A pretty-printed object spanning several lines is not a single JSONL record. Keep each record on one line.',
    ['csv', 'records', 'cost']
  ],
  vram: [
    'LLM VRAM Calculator – Model Weights and KV Cache',
    'Enter your model size, weight precision and attention dimensions. Set the maximum tokens per sequence and the number of concurrent sequences. Compare weights, KV cache and reserved overhead with your GPU capacity.',
    'For 8 billion parameters at 4 bits, raw weights occupy about 3.73 GiB. The example 8192-token sequence needs 1 GiB of KV cache. With 2 GiB overhead, the total comes to about 6.73 GiB.',
    'The estimate assumes a full cache on one GPU with two tensors per layer. It excludes training state and does not model offloading, shared prefixes or sharding. Allow extra room for runtime buffers and quantization metadata.',
    ['cost', 'json'], 'kv-cache-memory'
  ],
  cost: [
    'LLM API Cost Calculator – Input, Output and Cached Tokens',
    'Enter daily request volume and average input and output tokens per request. Include cached tokens in total input. Replace all three sample prices with your actual rates in USD per million tokens.',
    'At 1000 requests a day, each with 2000 input and 500 output tokens, example rates of $2 and $8 yield $4 for input and $4 for output per day. Over 30 days the total is $240 before caching.',
    'The calculator applies a separate rate to the cached share of input. The monthly forecast uses 30 identical days and excludes taxes, cache storage or write charges, external tools and other services.',
    ['vram', 'json'], 'kv-cache-memory'
  ]
}
