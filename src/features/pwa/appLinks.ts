/** The customer app's page on Google Play, until the server names another. */
export const PLAY_STORE = 'https://play.google.com/store/apps/details?id=org.listee.app'

/** No App Store app yet: iPhones are never sent to a store. */
export const isIos = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent)
