import system from '/assets/system.js';
import motion from '/assets/motion/motion.js';
import layout from '/assets/layout/layout.js';

let mountedNavigation = document.querySelector('header.nav');

window.__novelverseLandingKit = {
  refresh() {
    const currentNavigation = document.querySelector('header.nav');
    if (!currentNavigation || currentNavigation === mountedNavigation) return;
    mountedNavigation = currentNavigation;
    system.init();
    motion.refresh();
    layout.init();
  },
};

window.dispatchEvent(new Event('novelverse:kit-ready'));
