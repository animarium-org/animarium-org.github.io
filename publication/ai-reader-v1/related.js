(() => {
 function update() {
   let visible=false;
   try {visible=localStorage.getItem('animarium:ai-mathematics:v1:consent')==='yes'}catch{}
   for (const template of document.querySelectorAll('template[data-optional-proof]')) {
     const next=template.nextElementSibling;
     const shown=next?.classList.contains('ai-proof-note');
     if(visible&&!shown)template.after(template.content.cloneNode(true));
     if(!visible&&shown)next.remove();
   }
   for (const a of document.querySelectorAll('[data-restored-ai]')) {
     a.hidden=!visible;
     a.style.display=visible?'inline-block':'none';
     a.style.color='light-dark(#285980,#a4cdf2)';
   }
 }
 update();
 window.addEventListener('animarium-ai-change',update);
 window.addEventListener('pageshow',update);
 window.addEventListener('storage',update);
})();