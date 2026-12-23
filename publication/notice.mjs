function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// Notices are plain text with optional [label](/work/path/#anchor) links.
// Only root-relative directory URLs are supported. Escape even the link text.
export function renderNotice(text) {
  return escapeHtml(text).replace(/\[([^\[\]\r\n]+)\]\(((?:\/[a-z0-9][a-z0-9-]*)+\/(?:#[\w:.-]+)?)\)/g,
    (_, label, target) => '<a href="' + target + '">' + label + '</a>');
}
