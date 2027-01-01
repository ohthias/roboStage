/**
 * Põe o tema escolhido no <html> antes da primeira pintura. O `ThemeToggle` só
 * lê a escolha depois que o React carrega: quem usa o tema escuro via a página
 * clara primeiro, por segundos num aparelho lento.
 */
export const THEME_BOOT_SCRIPT = `try{var t=sessionStorage.getItem("theme");if(t==="darkScheme"||t==="lightScheme")document.documentElement.dataset.theme=t}catch(e){}`;
