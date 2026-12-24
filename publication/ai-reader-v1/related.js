(() => {
 function update() {
   let visible=false;
   try {visible=localStorage.getItem('animarium:ai-mathematics:v1:consent')==='yes'}catch{}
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