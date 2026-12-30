// Static English copy only. Keep visitor input out of this markup.
module.exports = {
  word: {
    description: 'Convert ChatGPT responses to editable Word documents in your browser. Paste a table or Markdown, preview the layout and download a DOCX without signing up.',
    heading: 'How to turn a ChatGPT response into a Word document',
    example: 'Which parts stay editable in Word?',
    body: `<h2>Why did my table paste as plain text?</h2>
        <p>Copy only the table, starting with the header. If the preview still shows one long line, try the <a href="/tools/chatgpt-to-word-formatting.html#table">sample table and Markdown fallback</a>. For a spreadsheet with sortable columns, use <a href="/tools/markdown-to-excel.html">Markdown to Excel</a>.</p>`
  },
  count: {
    description: 'Count words, characters, sentences and paragraphs as you type. Check average words per paragraph and reading time at your own pace. Your draft stays in the browser.',
    heading: 'How to count words and paragraphs',
    example: 'How long does it take to read 800 words?',
    body: `<h2>How many paragraphs is 800 words?</h2>
        <p>At 100 to 160 words per paragraph, 800 words works out to <strong>5 to 8 paragraphs</strong>. For a six-paragraph essay, try a 100-word introduction, four 150-word body paragraphs and a 100-word conclusion.</p>
        <p>Paste your draft above and leave a blank line between paragraphs. Compare <strong>Words per paragraph</strong> with your plan. If a paragraph makes two separate points, split it where the idea changes. A single line break keeps both lines in the same paragraph.</p>`
  },
  image: {
    description: 'Turn ChatGPT answers, code blocks and Markdown into a 1200-pixel-wide PNG. Preview line breaks, choose a background and save the image in your browser.',
    heading: 'How to save a ChatGPT answer as a PNG',
    example: 'Format a title and bullet points',
    body: `<h2>How to turn a code snippet into an image</h2>
        <p>Put three backticks on a line above the code and three more on a line below it. Keep the indentation. The preview should show a separate code block with a fixed-width font. Check the longest line, then choose <strong>Download PNG</strong>.</p>
        <p>For a 600-pixel-wide version, open the PNG in the <a href="/tools/image-resizer.html">image resizer</a> and keep the aspect ratio. Check that small characters such as commas and periods are still legible.</p>`
  },
  json: {
    description: 'Open a JSONL or NDJSON file online without uploading it. Inspect formatted records, locate invalid lines, search values and export matching valid rows.',
    heading: 'How to open a JSONL file in your browser',
    example: 'Fix an invalid JSON line',
    body: `<h2>Why does my JSONL file show only one record?</h2>
        <p>A JSON array such as <code>[{"id":1},{"id":2}]</code> on one line counts as one value. To get two records, put <code>{"id":1}</code> on the first line and <code>{"id":2}</code> on the next. Leave out the outer brackets and the comma between records.</p>
        <h2>How to export all valid rows</h2>
        <p>Clear the search box and turn off <strong>Errors only</strong> before choosing <strong>Export valid rows</strong>. An active search limits the download to matching records. Keep the original file if you need to repair skipped rows later.</p>`
  },
  vram: {
    description: 'Estimate LLM inference VRAM from model size, quantization, context length and concurrent requests. Compare weights, KV cache and overhead against GPU capacity.',
    heading: 'How to estimate GPU memory for LLM inference',
    example: 'Will an 8B model fit on an 8 GiB GPU?',
    body: `<h2>How much VRAM does a longer context need?</h2>
        <p>Select <strong>Reset</strong>, set GPU capacity to 8 GiB and change Tokens per sequence from 8,192 to 32,768. The KV cache grows from 1 to 4 GiB. The total estimate rises from 6.73 to 9.73 GiB, exceeding the budget even though the weights stay the same.</p>
        <p>Use the <a href="/tools/kv-cache-memory.html">KV cache formula and worked examples</a> to check the number of KV heads and bytes per value for your model.</p>`
  },
  compress: {
    description: 'Reduce JPG, PNG or WebP image file size in your browser. Compare the original and compressed sizes, adjust quality and download the result without uploading.',
    heading: 'How to reduce image file size',
    example: 'Balance image quality and file size',
    body: `<h2>How do I get a photo under 200 KB?</h2>
        <p>Use <a href="/tools/compress-image-to-kb.html">Compress Image to KB</a> and set the limit to 200 KB. If the form also requires exact dimensions, <a href="/tools/image-resizer.html">resize the image</a> first and turn off automatic resizing when you compress it. Check the final dimensions before submitting.</p>`
  }
}
