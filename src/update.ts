/**
 * Recharge l'appli quand une nouvelle version a pris le relais, sauf en pleine série au compteur.
 * Vérifie aussi les mises à jour à chaque retour sur l'appli (sur iPhone elle reprend sans se recharger).
 */
export function reloadOnUpdate() {
  const sw = navigator.serviceWorker
  if (!sw) return
  let controlled = !!sw.controller
  let stale = false
  const apply = () => {
    if (stale && !document.querySelector('.counter')) location.reload()
  }
  sw.addEventListener('controllerchange', () => {
    // À la toute première visite, il n'y a rien à remplacer.
    stale = controlled
    controlled = true
    apply()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    sw.getRegistration().then((r) => r?.update()).catch(() => {})
    apply()
  })
}
