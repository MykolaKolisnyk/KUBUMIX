/* Suppress browser hover tooltips without removing accessible control names. */
(() => {
  const root = document.documentElement;
  // A modal can focus a button automatically; only keyboard navigation should show a ring.
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' || ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) root.setAttribute('data-keyboard-nav','');
  }, true);
  document.addEventListener('pointerdown', () => root.removeAttribute('data-keyboard-nav'), true);
  const named = 'button,input,select,textarea,a,iframe,[role="button"],[role="img"],[role="link"]';
  function strip(node) {
    if (node.nodeType !== 1) return;
    if (node.hasAttribute('title')) {
      const value = node.getAttribute('title');
      if (value && node.matches(named) && !node.hasAttribute('aria-label') &&
          !node.hasAttribute('aria-labelledby') &&
          (node.localName === 'iframe' || node.localName === 'input' || !node.textContent.trim())) {
        node.setAttribute('aria-label', value);
      }
      node.removeAttribute('title');
    }
    if (node.localName === 'title' && node.namespaceURI === 'http://www.w3.org/2000/svg') {
      const svg = node.parentElement;
      if (svg && svg.getAttribute('role') === 'img' && !svg.hasAttribute('aria-label') &&
          !svg.hasAttribute('aria-labelledby') && node.textContent.trim()) {
        svg.setAttribute('aria-label', node.textContent.trim());
      }
      node.remove();
    }
  }
  function scan(node) {
    strip(node);
    node.querySelectorAll?.('[title],svg title').forEach(strip);
  }
  scan(root);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') strip(record.target);
      else for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
    }
  }).observe(root, {childList:true,subtree:true,attributes:true,attributeFilter:['title']});
})();
