/**
 * HTML Sanitization Utility
 * Protects against XSS attacks by sanitizing HTML content before storage and rendering.
 */
import DOMPurify from 'dompurify';

// Configure DOMPurify with safe defaults
const purifyConfig = {
    ALLOWED_TAGS: ['b', 'i', 'u', 'strong', 'em', 'span', 'br', 'p', 'div', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote'],
    ALLOWED_ATTR: ['style'],
    // Disallow any URL-based attributes to prevent script injection
    FORBID_ATTR: ['href', 'src', 'xlink:href', 'action', 'formaction'],
    // Remove script elements entirely
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
    // Strip dangerous CSS
    ALLOW_DATA_ATTR: false,
};

/**
 * Sanitizes HTML content to prevent XSS attacks.
 * Use this before saving any user-provided HTML content.
 */
export function sanitizeHTML(dirty: string): string {
    if (!dirty || typeof dirty !== 'string') {
        return '';
    }
    return DOMPurify.sanitize(dirty, purifyConfig) as string;
}

/**
 * Extracts plain text from HTML string.
 * Useful for generating previews.
 */
export function extractPlainText(html: string): string {
    if (!html || typeof html !== 'string') {
        return '';
    }
    // Create a temporary element to extract text
    const temp = document.createElement('div');
    temp.innerHTML = DOMPurify.sanitize(html, { ALLOWED_TAGS: [] });
    return temp.textContent || temp.innerText || '';
}
