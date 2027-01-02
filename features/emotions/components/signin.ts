/** Login do Clerk voltando para a mesma página depois. */
export const signInHref = (path: string) => `/sign-in?redirect_url=${encodeURIComponent(path)}`;
export const signUpHref = (path: string) => `/sign-up?redirect_url=${encodeURIComponent(path)}`;
