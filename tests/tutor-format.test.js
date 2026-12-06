import test from 'node:test';
import assert from 'node:assert/strict';
import { renderTutorMarkdown } from '../src/lib/tutor-format.js';

test('formats headings, emphasis, lists, examples and quotations',()=>{
  const html=renderTutorMarkdown('# Винительный\n\n**Прямое дополнение**\n- латиница: \x60psa\x60\n- кириллица: *пса*\n\n1. Первый пример\n2. Второй пример\n\n> Короткая подсказка');
  assert.match(html,/<h2>Винительный<\/h2>/);
  assert.match(html,/<strong>Прямое дополнение<\/strong>/);
  assert.match(html,/<ul>[\s\S]*<li>латиница: <code>psa<\/code><\/li>/);
  assert.match(html,/<em>пса<\/em>/);
  assert.match(html,/<ol>[\s\S]*<li>Первый пример<\/li><li>Второй пример<\/li>/);
  assert.match(html,/<blockquote>Короткая подсказка<\/blockquote>/);
});
test('escapes HTML and leaves markdown inside code fences literal',()=>{
  const html=renderTutorMarkdown('\x60\x60\x60text\n<script>alert(1)</script> **not bold**\n\x60\x60\x60\n\n<img src=x onerror=alert(1)>');
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/\*\*not bold\*\*/);
  assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html,/<script>|<img|href=|javascript:/i);
});
test('caps rendered source and safely handles unclosed fences',()=>{
  const html=renderTutorMarkdown('\x60\x60\x60\n'+'x'.repeat(25000));
  assert.ok(html.length<21000);
  assert.match(html,/<pre><code>/);
});
