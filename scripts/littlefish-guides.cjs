// Each guide's sample can be pasted into the linked tool as written.
module.exports = [
  {
    slug: 'chatgpt-to-word-formatting',
    title: 'How to copy ChatGPT into Word and keep the formatting',
    summary: 'Turn a reply into an editable DOCX. Try a short project brief, then check its headings, table and numbered steps in Word.',
    tools: ['word', 'plain', 'excel'],
    body: `<p>A project brief can look perfect in a chat window and still take ten minutes to clean up in Word. The quickest way to see whether the formatting survived is to try editing the document. Can you add a row to the table? Does a new step get the next number?</p>
<h2>Start with a small brief</h2>
<p>Paste this example into <a href="/tools/chatgpt-to-word.html">ChatGPT to Word</a>. Leave the blank lines in place so the converter can tell where each section starts.</p>
<pre><code># Spring catalog

**Decision:** Print 250 copies.

## Schedule

| Task | Owner | Due |
| --- | --- | --- |
| Check prices | Mina | May 5 |
| Approve proofs | Leo | May 7 |

## Next steps

1. Confirm the delivery address.
2. Send the printer the final PDF.</code></pre>
<p>Choose <strong>Modern</strong> for blue subheadings, <strong>Classic</strong> for a serif body font or <strong>Compact</strong> for narrower margins. Enter a file name, select <strong>Download DOCX</strong> and open the file in Word.</p>
<h2>Check three things in the document</h2>
<ol>
<li><strong>Headings.</strong> In Word for Windows, open <strong>View</strong> and select <strong>Navigation Pane</strong>. Under Headings, look for “Spring catalog” with “Schedule” and “Next steps” beneath it. Microsoft explains how to <a href="https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word">browse a document by heading</a>.</li>
<li><strong>Table.</strong> Click the cell containing “May 7” and change it to “May 8”. The owner and task should stay in their own cells. For sorting or calculations, send the table to <a href="/tools/markdown-to-excel.html">Markdown to Excel</a>.</li>
<li><strong>Steps.</strong> Put the cursor at the end of step two and press Enter. Word should start a third numbered item.</li>
</ol>
<h2>Fix the source before the next export</h2>
<p>If the entire reply appears as a block of code, remove the opening and closing lines of triple backticks around the document. Keep any fences that belong to actual code samples. If the headings look like ordinary paragraphs, add a space after each <code>#</code> or <code>##</code>.</p>
<p>For your own reply, ask for Markdown with headings and a pipe table, then copy the source. Check equations in the downloaded file. Simple expressions such as <code>$x^2$</code> become editable equations, while unsupported commands stay as text. Insert original images separately because the export uses their text descriptions.</p>`
  },
  {
    slug: 'markdown-table-to-excel',
    title: 'How to convert a Markdown table to Excel and keep leading zeros',
    summary: 'Keep product codes intact while turning counts and percentages into Excel numbers. Verify the result with two quick formulas.',
    tools: ['excel', 'csv', 'records'],
    body: `<p>In a warehouse report, <code>00123</code> identifies a product and <code>12</code> tells you how many units shipped. A useful spreadsheet preserves every digit in the first column and lets you add up the second. You can do both in one export.</p>
<h2>Try a report with two tables</h2>
<p>Copy the full sample into <a href="/tools/markdown-to-excel.html">Markdown to Excel</a>. Keep the line of dashes below each header and the blank line between the tables.</p>
<pre><code>| SKU | Units | Return rate |
| --- | ---: | ---: |
| 00123 | 12 | 25% |
| 00456 | 20 | 10% |

| SKU | Warehouse |
| --- | --- |
| 00123 | East |
| 00456 | West |</code></pre>
<p>The preview should show two sheets with two data rows each. Select <strong>Auto format</strong> and then <strong>Download XLSX</strong>. Open the workbook and switch between <strong>Table 1</strong> and <strong>Table 2</strong>. Both sheets should show the same five-character product codes.</p>
<h2>Check the cell types in Excel</h2>
<p>On Table 1, type these formulas into two empty cells after opening the file.</p>
<ul>
<li><code>=LEN(A2)</code> should return <strong>5</strong>. If it returns 3, the two leading zeros have disappeared.</li>
<li><code>=B2*C2+B3*C3</code> should return <strong>5</strong> units returned. The first row contributes three returns and the second contributes two.</li>
</ul>
<p>The converter treats headers such as <code>SKU</code>, <code>ID</code> and <code>ZIP</code> as clues that the column contains identifiers. Outside those columns, it recognizes ordinary numbers and percentages. A formula pasted into the Markdown source stays literal text, so add calculations inside Excel.</p>
<h2>When to choose Text only</h2>
<p>If you’re preparing a lookup file where every field must remain a string, choose <strong>Text only</strong>. This is especially useful for long account numbers. Excel stores numeric values with up to 15 significant digits. Microsoft’s <a href="https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers">guide to leading zeros and long numbers</a> covers the conversion settings. If digits have already disappeared from the source, export again from the original data.</p>
<p>If a row shifts sideways, look for a vertical bar inside a cell. Escape it as <code>East \\| West</code> so the two names stay together. For a table copied directly from a spreadsheet, paste its tab-separated rows, including the header, on their own.</p>`
  },
  {
    slug: 'kv-cache-memory',
    title: 'How to calculate KV cache memory for LLM inference',
    summary: 'Work out the memory per token, compare 8K and 32K contexts and see why four concurrent requests can exceed a 12 GiB GPU budget.',
    tools: ['vram', 'cost', 'json'],
    body: `<p>Suppose an 8B model runs comfortably with one long conversation, then runs out of GPU memory when several people use it at once. Start by calculating the extra memory each conversation needs for its keys and values.</p>
<h2>Find the cost of one token</h2>
<p>For a decoder with full attention and identical layer sizes, each layer saves one key and one value vector for every KV head at each cached position. The <a href="https://huggingface.co/docs/transformers/en/cache_explanation">Transformers cache implementation</a> shows the two tensors and how they grow during generation.</p>
<pre><code>Bytes per token =
  2 × layers × KV heads × head dimension
    × bytes per value

2 × 32 × 8 × 128 × 2
  = 131,072 bytes
  = 128 KiB per token</code></pre>
<p>Here the cache uses two bytes per value, as in FP16. Check <code>num_key_value_heads</code> in the model configuration. With <a href="https://huggingface.co/docs/transformers/en/model_doc/llama">grouped-query attention</a>, several query heads can share one KV head. Substituting 32 query heads for eight KV heads would quadruple this estimate.</p>
<h2>Compare two context lengths</h2>
<p>Open the <a href="/tools/llm-vram-calculator.html">LLM VRAM Calculator</a> and select <strong>Reset</strong>. Keep the example’s 8 billion parameters, 4-bit weights and 2 GiB of overhead. Change only the tokens per sequence and concurrent sequences, assuming each sequence reaches the listed length.</p>
<table>
<thead><tr><th scope="col">Tokens each</th><th scope="col">Sequences</th><th scope="col">KV cache</th><th scope="col">Total estimate</th></tr></thead>
<tbody>
<tr><td>8,192</td><td>1</td><td>1 GiB</td><td>6.73 GiB</td></tr>
<tr><td>8,192</td><td>4</td><td>4 GiB</td><td>9.73 GiB</td></tr>
<tr><td>32,768</td><td>1</td><td>4 GiB</td><td>9.73 GiB</td></tr>
<tr><td>32,768</td><td>4</td><td>16 GiB</td><td>21.73 GiB</td></tr>
</tbody></table>
<p>Four 8K requests and one 32K request hold the same number of cached tokens. Four 32K requests exceed a 12 GiB budget even before you count the weights. Reducing weight precision alone cannot solve that case.</p>
<h2>Adjust for your workload</h2>
<p>Count the prompt and generated tokens together. For example, a 6,144-token prompt with room for 2,048 new tokens needs an 8,192-token budget. If requests have different lengths, add their cached token counts and multiply by 128 KiB for this example.</p>
<p>These estimates assume independent sequences with a full cache on one GPU. A static cache can reserve space in advance, while sliding-window layers may stop growing. Check the <a href="https://huggingface.co/docs/transformers/en/kv_cache">cache strategy</a> your runtime uses, then measure peak memory under realistic concurrency before setting a request limit.</p>`
  }
]
