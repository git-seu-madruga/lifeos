"use client";
import { useEffect, useState } from 'react';
import { InboxImageThumbnail } from './InboxImages';
import { isInboxImage } from '../lib/inboxAttachments';
import { safeIdeaUrl } from '../lib/someday';

function savedUrl(item, record, kind) {
  // A converted Inbox file belongs to the saved destination, even if its old metadata is incomplete.
  const parentId = record?._notionId || record?.id;
  const savedParent = /^[\da-f-]{32,36}$/i.test(parentId || '');
  const pageId = savedParent ? parentId : item.pageId;
  const source = savedParent ? kind : item.kind || kind;
  if (pageId && source) {
    const position = record?.attachments?.indexOf(item);
    const index = Number.isInteger(item.index) && item.index >= 0 ? item.index : Math.max(0, position ?? 0);
    return '/api/notion/attachment?' + new URLSearchParams({kind:source, id:pageId, index, name:item.name});
  }
  return safeIdeaUrl(item.notion?.[item.notion.type]?.url) || safeIdeaUrl(item.url);
}

function Reference({ item, record, kind, onDelete, readOnly }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!item.file) return;
    const url = URL.createObjectURL(item.file);
    setPreview({file:item.file, url});
    return () => URL.revokeObjectURL(url);
  }, [item.file]);
  const url = item.file ? (preview?.file === item.file ? preview.url : null) : savedUrl(item, record, kind);
  const showImage = kind === 'tasks' && url && url !== failedUrl &&
    (isInboxImage(item) || /\.(avif|bmp|apng|jfif)$/i.test(item.name) || /^image\/(png|jpeg|gif|webp|avif|bmp|apng)$/i.test(item.file?.type));
  const link = url ? <a href={url} target="_blank" rel="noopener noreferrer">{item.name}</a> : <span>{item.name}</span>;
  return <li className="attachment-row">
    {showImage ? <div className="task-image-reference">
      <InboxImageThumbnail item={item} previewUrl={url} onError={()=>setFailedUrl(url)} />
      {link}
    </div> : link}
    <span className="muted small">{item.file ? `${Math.ceil(item.file.size / 1024)} KB · pendente` : url ? "No Notion" : "Anexo indisponível"}</span>
    {url && <a className="ghost" href={url} download={item.name}>Baixar</a>}
    {!readOnly && <button className="danger" onClick={onDelete}>Excluir anexo</button>}
  </li>;
}
export default function ProjectAttachments({ items = [], record, kind, onChange, entity = "projeto", readOnly = false, nameForFile = file=>file.name }) {
  const [error, setError] = useState('');
  function add(e) {
    const files = Array.from(e.target.files || []);
    if (files.some(file => file.size > 4 * 1024 * 1024)) { setError('O limite é 4 MB por arquivo. Envie arquivos maiores diretamente no Notion.'); e.target.value=''; return; }
    setError('');
    onChange([...items, ...files.map(file => ({ id: `a${Date.now()}${Math.random().toString(36).slice(2)}`, name: nameForFile(file), file }))]);
    e.target.value = '';
  }
  function remove(item) {
    if (!window.confirm(`Excluir o anexo “${item.name}” ${entity === "diário" ? "desta entrada do Diário" : entity === "tarefa" ? "desta tarefa" : "deste projeto"}? Não dá para desfazer.`)) return;
    onChange(items.filter(a => a.id !== item.id));
  }
  return <section className="attachments">
    <h2 className="group-head pd-h">Anexos e referências</h2>
    {!readOnly && <div className="seg-row view-toggle">
      <label className="ghost">+ Incluir anexos<input type="file" multiple onChange={add} aria-label="Incluir anexos" /></label>
    </div>}
    <p className="muted small">Anexos salvos no Notion. Limite de envio pelo app: 4 MB por arquivo.</p>
    {error && <p className="date-error" role="alert">{error}</p>}
    <ul className="linked">{items.map(item => <Reference key={item.id} item={item} record={record} kind={kind} readOnly={readOnly} onDelete={() => remove(item)} />)}</ul>
    {!items.length && <p className="muted">Nenhum anexo {entity === "diário" ? "nesta entrada" : entity === "tarefa" ? "nesta tarefa" : "neste projeto"}.</p>}
  </section>;
}
