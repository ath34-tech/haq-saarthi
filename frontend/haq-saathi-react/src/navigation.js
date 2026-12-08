export const currentPath = () => location.pathname.replace(/\/+$/, '') || '/'

export function navigate(path, replace = false) {
  if (currentPath() === path) return
  if (replace) history.replaceState(null, '', path)
  else history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
}
