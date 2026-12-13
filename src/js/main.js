// Entry point. pristine.js MUST be the first import: it snapshots the page source
// before any module touches the DOM (§9.2). No other module has import-time side effects.
import './pristine.js';
import { createLogger, installGlobalErrorHandlers } from './logger.js';
import { initTheme } from './theme.js';
import { initStorage } from './storage.js';
import { initToolbar } from './ui/toolbar.js';
import { initMenubar } from './ui/menubar.js';
import { initPalette } from './ui/palette.js';
import { initKeyboard } from './ui/keyboard.js';
import { initLuminous } from './ui/luminous.js';
import { initAgents } from './ui/agents-panel.js';
import { initPanel } from './ui/panel.js';
import { installElementFrameHost } from './ui/elements.js';
import { boot } from './boot.js';
import { initDrive } from './drive/index.js';
import { initPwa } from './pwa.js';

installGlobalErrorHandlers('global');
const log = createLogger('boot');

initStorage();
initTheme();
initToolbar();
initMenubar();
initPalette();
initAgents();
initKeyboard();
initLuminous();
initPanel();
installElementFrameHost();
boot();
initDrive();
initPwa();
log.info('Rotor initialized');
