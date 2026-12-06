function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
function renderInline(value) {
  return String(value).split(/(\x60[^\x60\n]+\x60)/g).map((part,index)=>{
    if(index%2===1)return '<code>'+escapeHtml(part.slice(1,-1))+'</code>';
    return escapeHtml(part)
      .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
      .replace(/__(.+?)__/g,'<strong>$1</strong>')
      .replace(/~~(.+?)~~/g,'<del>$1</del>')
      .replace(/(^|[^\w])\*([^*\n]+)\*(?!\w)/g,'$1<em>$2</em>')
      .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g,'$1<em>$2</em>');
  }).join('');
}
export function renderTutorMarkdown(value) {
  const source=String(value??'').replace(/\r\n?/g,'\n').slice(0,20000);
  const output=[];let paragraph=[],listType='',listItems=[],codeLines=null;
  const flushParagraph=()=>{if(paragraph.length){output.push('<p>'+paragraph.map(renderInline).join('<br>')+'</p>');paragraph=[]}};
  const flushList=()=>{if(!listItems.length)return;const tag=listType==='ol'?'ol':'ul';output.push('<'+tag+'>'+listItems.map(item=>'<li>'+renderInline(item)+'</li>').join('')+'</'+tag+'>');listItems=[];listType=''};
  const flushText=()=>{flushParagraph();flushList()};
  for(const line of source.split('\n')){
    if(codeLines!==null){
      if(/^\s*\x60{3}\s*$/.test(line)){output.push('<pre><code>'+escapeHtml(codeLines.join('\n'))+'</code></pre>');codeLines=null}
      else codeLines.push(line);
      continue;
    }
    if(/^\s*\x60{3}/.test(line)){flushText();codeLines=[];continue}
    if(!line.trim()){flushText();continue}
    const heading=line.match(/^\s{0,3}(#{1,3})\s+(.+)$/);
    if(heading){flushText();const level=Math.min(4,heading[1].length+1);output.push('<h'+level+'>'+renderInline(heading[2])+'</h'+level+'>');continue}
    if(/^\s{0,3}(---+|___+|\*\*\*+)\s*$/.test(line)){flushText();output.push('<hr>');continue}
    const quote=line.match(/^\s{0,3}>\s?(.*)$/);
    if(quote){flushText();output.push('<blockquote>'+renderInline(quote[1])+'</blockquote>');continue}
    const unordered=line.match(/^\s{0,3}[-*+]\s+(.+)$/),ordered=line.match(/^\s{0,3}\d+[.)]\s+(.+)$/);
    if(unordered||ordered){flushParagraph();const nextType=ordered?'ol':'ul';if(listType&&listType!==nextType)flushList();listType=nextType;listItems.push((ordered||unordered)[1]);continue}
    flushList();paragraph.push(line);
  }
  if(codeLines!==null)output.push('<pre><code>'+escapeHtml(codeLines.join('\n'))+'</code></pre>');
  flushText();
  return '<div class="md-content">'+output.join('')+'</div>';
}
